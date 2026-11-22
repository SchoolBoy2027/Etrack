/**
 * File: DBWrapper.ts
 * Project: EtrackDB
 *
 * Description:
 * Provides reusable authenticated CRUD operations through Axios
 * and the Cloud Firestore REST API.
 */

import axios from "axios";
import { getApp, getApps, initializeApp } from "firebase/app";
import {
    createUserWithEmailAndPassword,
    getAuth,
//    initializeAuth,
 //   getReactNativePersistence,
    signInWithEmailAndPassword,
    signOut,
    type Auth
} from "firebase/auth";

import {
    initializeAuth,
    // @ts-expect-error Firebase React Native export missing from TypeScript declarations
    getReactNativePersistence
} from "firebase/auth";

import AsyncStorage from "@react-native-async-storage/async-storage";

type DBRecord = Record<string, unknown>;
type FirestoreValue = Record<string, unknown>;
type FirestoreDocument = {
    name: string;
    fields?: Record<string, FirestoreValue>;
};
type FirestoreQueryResponse = {
    document?: FirestoreDocument;
};

const firebaseConfig = {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID
};

console.log("Firebase Project:", firebaseConfig.projectId);
console.log("Firebase API Key:", firebaseConfig.apiKey?.slice(0, 8));

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

let auth: Auth;
try {
    auth = initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage)
    });
} catch (error) {
    // Expo Fast Refresh can evaluate this module after Auth is initialized.
    auth = getAuth(app);
}

const PROJECT_ID = firebaseConfig.projectId;
const BASE_URL = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

class DBWrapper {

    static async login(email: string, password: string): Promise<void> {
        await signInWithEmailAndPassword(auth, email, password);
    }

    static async register(email: string, password: string): Promise<void> {
        await createUserWithEmailAndPassword(auth, email, password);
    }

    static async logout(): Promise<void> {
        await signOut(auth);
    }

    static async isAuthenticated(): Promise<boolean> {
        await auth.authStateReady();
        const authenticated = auth.currentUser !== null;
        return authenticated;
    }

    private static async headers(): Promise<{ Authorization: string }> {
        await auth.authStateReady();
        const user = auth.currentUser;
        if (!user) {
            throw new Error("User is not authenticated.");
        }
        const token = await user.getIdToken();
        return { Authorization: `Bearer ${token}` };
    }

    private static collectionPath(table: string): string {
        if (!/^[A-Za-z0-9_-]+$/.test(table)) {
            throw new Error("Invalid collection name.");
        }
        return `${BASE_URL}/${table}`;
    }

    private static encode(value: unknown): FirestoreValue {
        let encoded: FirestoreValue;
        if (value === null || value === undefined) {
            encoded = { nullValue: null };
        } else if (typeof value === "string") {
            encoded = { stringValue: value };
        } else if (typeof value === "boolean") {
            encoded = { booleanValue: value };
        } else if (typeof value === "number") {
            if (!Number.isFinite(value)) {
                throw new Error("Firestore does not support non-finite numbers.");
            }
            if (Number.isInteger(value)) {
                encoded = { integerValue: String(value) };
            } else {
                encoded = { doubleValue: value };
            }
        } else if (value instanceof Date) {
            encoded = { timestampValue: value.toISOString() };
        } else if (Array.isArray(value)) {
            encoded = { arrayValue: { values: value.map((item) => DBWrapper.encode(item)) } };
        } else if (typeof value === "object") {
            const fields: Record<string, FirestoreValue> = {};
            for (const [field, item] of Object.entries(value)) {
                fields[field] = DBWrapper.encode(item);
            }
            encoded = { mapValue: { fields: fields } };
        } else {
            throw new Error("Unsupported Firestore value type.");
        }
        return encoded;
    }

    private static decode(value: FirestoreValue): unknown {
        let decoded: unknown = null;
        if ("stringValue" in value) {
            decoded = value.stringValue;
        } else if ("integerValue" in value) {
            decoded = Number(value.integerValue);
        } else if ("doubleValue" in value) {
            decoded = Number(value.doubleValue);
        } else if ("booleanValue" in value) {
            decoded = value.booleanValue;
        } else if ("timestampValue" in value) {
            // Preserve the date-only representation used by the existing form.
            decoded = String(value.timestampValue).slice(0, 10);
        } else if ("arrayValue" in value) {
            const arrayValue = value.arrayValue as { values?: FirestoreValue[] };
            decoded = (arrayValue.values || []).map((item) => DBWrapper.decode(item));
        } else if ("mapValue" in value) {
            const mapValue = value.mapValue as { fields?: Record<string, FirestoreValue> };
            decoded = DBWrapper.decodeFields(mapValue.fields || {});
        } else if ("referenceValue" in value) {
            decoded = value.referenceValue;
        } else if ("bytesValue" in value) {
            decoded = value.bytesValue;
        } else if ("geoPointValue" in value) {
            decoded = value.geoPointValue;
        }
        return decoded;
    }

    private static encodeFields(values: DBRecord): Record<string, FirestoreValue> {
        const fields: Record<string, FirestoreValue> = {};
        for (const [field, value] of Object.entries(values)) {
            if (field !== "id") {
                fields[field] = DBWrapper.encode(value);
            }
        }
        return fields;
    }

    private static decodeFields(fields: Record<string, FirestoreValue>): DBRecord {
        const record: DBRecord = {};
        for (const [field, value] of Object.entries(fields)) {
            record[field] = DBWrapper.decode(value);
        }
        return record;
    }

    private static decodeDocument(document: FirestoreDocument): DBRecord {
        const record = DBWrapper.decodeFields(document.fields || {});
        record.id = document.name.split("/").pop() || "";
        return record;
    }

    /** Insert a record; Firestore generates its document ID. */
    static async insert(table: string, values: DBRecord): Promise<DBRecord[]> {
        const headers = await DBWrapper.headers();
        const response = await axios.post<FirestoreDocument>(
            DBWrapper.collectionPath(table),
            { fields: DBWrapper.encodeFields(values) },
            { headers: headers }
        );
        const data = [DBWrapper.decodeDocument(response.data)];
        return data;
    }

    /** Select records matching field values. */
    static async select(
        table: string,
        filters: DBRecord = {},
        orderByField: string = "",
        ascending: boolean = true
    ): Promise<DBRecord[]> {
        const headers = await DBWrapper.headers();
        const data: DBRecord[] = [];
        const path = DBWrapper.collectionPath(table);

        // A document-ID lookup needs no collection query.
        if (Object.keys(filters).length === 1 && typeof filters.id === "string") {
            const response = await axios.get<FirestoreDocument>(
                `${path}/${encodeURIComponent(filters.id)}`,
                { headers: headers }
            );
            data.push(DBWrapper.decodeDocument(response.data));
        } else {
            const whereFilters: DBRecord[] = [];
            for (const [field, value] of Object.entries(filters)) {
                const fieldPath = field === "id" ? "__name__" : field;
                let filterValue = value;
                if (field === "id") {
                    filterValue = `${path}/${String(value)}`;
                }
                whereFilters.push({
                    fieldFilter: {
                        field: { fieldPath: fieldPath },
                        op: "EQUAL",
                        value: DBWrapper.encode(filterValue)
                    }
                });
            }

            const structuredQuery: DBRecord = {
                from: [{ collectionId: table }]
            };
            if (whereFilters.length === 1) {
                structuredQuery.where = whereFilters[0];
            } else if (whereFilters.length > 1) {
                structuredQuery.where = {
                    compositeFilter: { op: "AND", filters: whereFilters }
                };
            }
            if (orderByField !== "") {
                structuredQuery.orderBy = [{
                    field: { fieldPath: orderByField === "id" ? "__name__" : orderByField },
                    direction: ascending ? "ASCENDING" : "DESCENDING"
                }];
            }

            const response = await axios.post<FirestoreQueryResponse[]>(
                `${BASE_URL}:runQuery`,
                { structuredQuery: structuredQuery },
                { headers: headers }
            );
            for (const item of response.data) {
                if (item.document) {
                    data.push(DBWrapper.decodeDocument(item.document));
                }
            }
        }
        return data;
    }

    /** Update records matching field values. */
    static async update(
        table: string,
        values: DBRecord,
        filters: DBRecord
    ): Promise<DBRecord[]> {
        if (Object.keys(filters).length === 0) {
            throw new Error("Update requires at least one filter.");
        }
        const records = await DBWrapper.select(table, filters);
        const headers = await DBWrapper.headers();
        const updatedRecords: DBRecord[] = [];
        const fields = DBWrapper.encodeFields(values);
        const fieldNames = Object.keys(fields);
        if (fieldNames.length === 0) {
            throw new Error("Update requires at least one field.");
        }
        for (const record of records) {
            const params = new URLSearchParams();
            for (const field of fieldNames) {
                params.append("updateMask.fieldPaths", field);
            }
            const response = await axios.patch<FirestoreDocument>(
                `${DBWrapper.collectionPath(table)}/${encodeURIComponent(String(record.id))}?${params.toString()}`,
                { fields: fields },
                { headers: headers }
            );
            updatedRecords.push(DBWrapper.decodeDocument(response.data));
        }
        return updatedRecords;
    }

    /** Delete records matching field values. */
    static async delete(table: string, filters: DBRecord): Promise<DBRecord[]> {
        if (Object.keys(filters).length === 0) {
            throw new Error("Delete requires at least one filter.");
        }
        const records = await DBWrapper.select(table, filters);
        const headers = await DBWrapper.headers();
        for (const record of records) {
            await axios.delete(
                `${DBWrapper.collectionPath(table)}/${encodeURIComponent(String(record.id))}`,
                { headers: headers }
            );
        }
        return records;
    }
}

export default DBWrapper;
