
/**
 * File: LoginScreen.tsx
 * Project: EtrackDB
 *
 * Description:
 * Authenticates users through DBWrapper.
 */

import React, { useState } from "react";
import {
    View,
    Text,
    TextInput,
    Pressable,
    StyleSheet
} from "react-native";

import DBWrapper from "@/components/lib/DBWrapper";

type LoginScreenProps = {
    onLogin: () => void;
};

const LoginScreen = ({ onLogin }: LoginScreenProps) => {

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const [loading, setLoading] = useState(false);

    const handleLogin = async () => {
        setErrorMessage("");
        setLoading(true);

        try {
            await DBWrapper.login(email.trim(), password);

            setPassword("");
            onLogin();
        } catch (error) {
            setErrorMessage("Invalid email or password.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>ETrackDB Login</Text>

            <TextInput
                style={styles.input}
                placeholder="Email"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
            />

            <TextInput
                style={styles.input}
                placeholder="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={true}
                autoComplete="current-password"
            />

            {errorMessage !== "" && (
                <Text style={styles.error}>
                    {errorMessage}
                </Text>
            )}

            <Pressable
                style={styles.button}
                onPress={handleLogin}
                disabled={loading}
            >
                <Text style={styles.buttonText}>
                    {loading ? "Logging in..." : "Login"}
                </Text>
            </Pressable>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: "center",
        padding: 20,
        backgroundColor: "#FFFFFF"
    },
    title: {
        fontSize: 24,
        fontWeight: "bold",
        textAlign: "center",
        marginBottom: 25
    },
    input: {
        borderWidth: 1,
        borderColor: "#999999",
        borderRadius: 5,
        padding: 12,
        marginBottom: 15,
        fontSize: 16
    },
    error: {
        color: "#DC143C",
        marginBottom: 15,
        textAlign: "center"
    },
    button: {
        backgroundColor: "#333333",
        padding: 15,
        borderRadius: 5,
        alignItems: "center"
    },
    buttonText: {
        color: "#FFFFFF",
        fontSize: 16,
        fontWeight: "bold"
    }
});

export default LoginScreen;
