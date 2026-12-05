/**
 * File: NotificationWrapper.ts
 *
 * Description:
 * Provides a reusable, application-independent wrapper
 * for Expo notification services.
 *
 * Compatibility:
 * Expo SDK 58
 * expo-notifications 58.1.11
 *
 * Features:
 * - Notification initialization
 * - Permission management
 * - Android notification channels
 * - Push token registration
 * - Remote and silent notifications
 * - Immediate local notifications
 * - Delayed and scheduled notifications
 * - Recurring notifications
 * - Daily and weekly notifications
 * - Scheduled notification management
 * - Presented notification management
 * - Application badge management
 * - Interactive notification categories
 * - Notification event listeners
 * - Notification response management
 */

import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";

export default class NotificationWrapper
{
    /**
     * initialize()
     *
     * Configures foreground notification behavior.
     *
     * @param playSound Enable notification sound.
     * @param setBadge Enable badge updates.
     * @param showBanner Display notification banners.
     * @param showList Display notifications in the list.
     *
     * @returns void
     */
    public static initialize(
        playSound: boolean = true,
        setBadge: boolean = true,
        showBanner: boolean = true,
        showList: boolean = true
    ): void
    {
        Notifications.setNotificationHandler({
            handleNotification: async () => ({
                shouldPlaySound: playSound,
                shouldSetBadge: setBadge,
                shouldShowBanner: showBanner,
                shouldShowList: showList,
            }),
        });
    }

    // =====================================================
    // PERMISSION MANAGEMENT
    // =====================================================

    /**
     * getPermissions()
     *
     * Retrieves the current notification permissions.
     *
     * @returns Current notification permission settings.
     */
    public static async getPermissions():
        Promise<Notifications.NotificationPermissionsStatus>
    {
        const permissions =
            await Notifications.getPermissionsAsync();

        return permissions;
    }

    /**
     * requestPermissions()
     *
     * Creates the default Android notification channel
     * and requests notification permissions when needed.
     *
     * @returns boolean indicating authorization.
     */
    public static async requestPermissions(): Promise<boolean>
    {
       // await this.createChannel();

        let permissions = await this.getPermissions();

        if (!this.isAuthorized(permissions) &&
            permissions.canAskAgain)
        {
            permissions =
                await Notifications.requestPermissionsAsync();
        }

        const authorized = this.isAuthorized(permissions);

        return authorized;
    }

    /**
     * isAuthorized()
     *
     * Determines whether notification permissions
     * have been granted, including provisional iOS
     * authorization.
     *
     * @param permissions Notification permission settings.
     *
     * @returns boolean indicating authorization.
     */
    private static isAuthorized(
        permissions: Notifications.NotificationPermissionsStatus
    ): boolean
    {
        let authorized = permissions.granted;

        if (Platform.OS === "ios")
        {
            if (permissions.ios?.status ===
                Notifications.IosAuthorizationStatus.PROVISIONAL ||
                permissions.ios?.status ===
                Notifications.IosAuthorizationStatus.EPHEMERAL)
            {
                authorized = true;
            }
        }

        return authorized;
    }

    // =====================================================
    // ANDROID NOTIFICATION CHANNELS
    // =====================================================

    /**
     * createChannel()
     *
     * Creates or configures an Android notification
     * channel. Has no effect on other platforms.
     *
     * @param channelId Unique channel identifier.
     * @param channelName Channel display name.
     * @param importance Notification importance.
     * @param vibrationPattern Notification vibration pattern.
     * @param lightColor Notification indicator color.
     *
     * @returns Promise<void>
     */
    public static async createChannel(
        channelId: string = "default",
        channelName: string = "Default",
        importance: Notifications.AndroidImportance =
            Notifications.AndroidImportance.MAX,
        vibrationPattern: number[] = [0, 250, 250, 250],
        lightColor: string = "#FFFFFF"
    ): Promise<void>
    {
        if (Platform.OS === "android")
        {
            await Notifications.setNotificationChannelAsync(
                channelId,
                {
                    name: channelName,
                    importance: importance,
                    vibrationPattern: vibrationPattern,
                    lightColor: lightColor,
                //    sound: "default",
                }
            );
        }
    }

    /**
     * getChannels()
     *
     * Retrieves all Android notification channels.
     *
     * @returns Array of notification channels.
     */
    public static async getChannels():
        Promise<Notifications.NotificationChannel[]>
    {
        let channels: Notifications.NotificationChannel[] = [];

        if (Platform.OS === "android")
        {
            channels =
                await Notifications.getNotificationChannelsAsync();
        }

        return channels;
    }

    /**
     * deleteChannel()
     *
     * Deletes an Android notification channel.
     *
     * @param channelId Notification channel identifier.
     *
     * @returns Promise<void>
     */
    public static async deleteChannel(
        channelId: string
    ): Promise<void>
    {
        if (Platform.OS === "android")
        {
            await Notifications.deleteNotificationChannelAsync(
                channelId
            );
        }
    }

    // =====================================================
    // PUSH NOTIFICATION REGISTRATION
    // =====================================================

    /**
     * register()
     *
     * Requests notification permissions and registers
     * the device with the Expo push notification service.
     *
     * @returns Expo push notification token.
     *
     * @throws Error if registration fails.
     */
    public static async register(): Promise<string>
    {
        const authorized = await this.requestPermissions();

        if (!authorized)
        {
            throw new Error(
                "Notification permission not granted."
            );
        }

        const projectId =
            Constants.expoConfig?.extra?.eas?.projectId ??
            Constants.easConfig?.projectId;

        if (!projectId)
        {
            throw new Error("Project ID not found.");
        }

        const pushToken =
            await Notifications.getExpoPushTokenAsync({
                projectId: projectId,
            });

        return pushToken.data;
    }

    // =====================================================
    // REMOTE PUSH NOTIFICATIONS
    // =====================================================

    /**
     * send()
     *
     * Submits a remote push notification to the Expo
     * push notification service.
     *
     * @param expoPushToken Recipient Expo push token.
     * @param title Notification title.
     * @param body Notification message.
     * @param data Supplemental notification data.
     * @param channelId Android notification channel.
     * @param categoryId Interactive notification category.
     * @param badge Optional badge count.
     *
     * @returns Expo push notification ticket identifier.
     */
    public static async send(
        expoPushToken: string,
        title: string,
        body: string,
        data: Record<string, unknown> = {},
        channelId: string = "default",
        categoryId?: string,
        badge?: number
    ): Promise<string>
    {
        const message = {
            to: expoPushToken,
            title: title,
            body: body,
            data: data,
            sound: "default",
            channelId: channelId,
            categoryId: categoryId,
            badge: badge,
        };

        const ticketId = await this.sendRequest(message);

        return ticketId;
    }

    /**
     * sendSilent()
     *
     * Submits a data-only remote notification intended
     * for background processing.
     *
     * Background processing requires additional
     * application configuration and task registration.
     *
     * @param expoPushToken Recipient Expo push token.
     * @param data Supplemental notification data.
     *
     * @returns Expo push notification ticket identifier.
     */
    public static async sendSilent(
        expoPushToken: string,
        data: Record<string, unknown> = {}
    ): Promise<string>
    {
        const message = {
            to: expoPushToken,
            data: data,
            _contentAvailable: true,
            priority: "normal",
        };

        const ticketId = await this.sendRequest(message);

        return ticketId;
    }

    /**
     * sendRequest()
     *
     * Submits a request to the Expo push notification
     * service and validates the response.
     *
     * @param message Notification request object.
     *
     * @returns Expo push notification ticket identifier.
     *
     * @throws Error if the request fails or is rejected.
     */
    private static async sendRequest(
        message: Record<string, unknown>
    ): Promise<string>
    {
        const response = await fetch(
            "https://exp.host/--/api/v2/push/send",
            {
                method: "POST",
                headers: {
                    Accept: "application/json",
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(message),
            }
        );

        if (!response.ok)
        {
            throw new Error(
                `Notification request failed: ${response.status}`
            );
        }

        const result = await response.json();

        if (result.data?.status !== "ok" ||
            !result.data?.id)
        {
            throw new Error(
                result.data?.message ??
                "Notification request rejected."
            );
        }

        return result.data.id;
    }

    // =====================================================
    // LOCAL NOTIFICATIONS
    // =====================================================

    /**
     * sendLocal()
     *
     * Generates an immediate local notification.
     * Does not require an internet connection or push token.
     *
     * @param title Notification title.
     * @param body Notification message.
     * @param data Supplemental notification data.
     * @param channelId Android notification channel.
     * @param categoryId Interactive notification category.
     *
     * @returns Local notification identifier.
     */
    public static async sendLocal(
        title: string,
        body: string,
        data: Record<string, unknown> = {},
        channelId: string = "default",
        categoryId?: string
    ): Promise<string>
    {
        let trigger: Notifications.NotificationTriggerInput = null;

        if (Platform.OS === "android")
        {
            trigger = {
                channelId: channelId,
            };
        }

        const notificationId = await this.schedule(
            title,
            body,
            trigger,
            data,
            categoryId
        );

        return notificationId;
    }

    /**
     * sendDelayed()
     *
     * Schedules a notification after a specified delay.
     *
     * @param title Notification title.
     * @param body Notification message.
     * @param seconds Delay in seconds.
     * @param data Supplemental notification data.
     * @param channelId Android notification channel.
     * @param categoryId Interactive notification category.
     *
     * @returns Scheduled notification identifier.
     */
    public static async sendDelayed(
        title: string,
        body: string,
        seconds: number,
        data: Record<string, unknown> = {},
        channelId: string = "default",
        categoryId?: string
    ): Promise<string>
    {
        if (!Number.isFinite(seconds) || seconds <= 0)
        {
            throw new Error(
                "Delay must be greater than zero."
            );
        }

        const notificationId = await this.schedule(
            title,
            body,
            {
                type: Notifications.SchedulableTriggerInputTypes
                    .TIME_INTERVAL,
                seconds: seconds,
                repeats: false,
                channelId: channelId,
            },
            data,
            categoryId
        );

        return notificationId;
    }

    /**
     * sendScheduled()
     *
     * Schedules a notification for a specific future
     * date and time.
     *
     * @param title Notification title.
     * @param body Notification message.
     * @param scheduledDate Scheduled delivery date.
     * @param data Supplemental notification data.
     * @param channelId Android notification channel.
     * @param categoryId Interactive notification category.
     *
     * @returns Scheduled notification identifier.
     */
    public static async sendScheduled(
        title: string,
        body: string,
        scheduledDate: Date,
        data: Record<string, unknown> = {},
        channelId: string = "default",
        categoryId?: string
    ): Promise<string>
    {
        if (!Number.isFinite(scheduledDate.getTime()) ||
            scheduledDate.getTime() <= Date.now())
        {
            throw new Error(
                "Scheduled date must be a valid future date."
            );
        }

        const notificationId = await this.schedule(
            title,
            body,
            {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: scheduledDate,
                channelId: channelId,
            },
            data,
            categoryId
        );

        return notificationId;
    }

    /**
     * sendRecurring()
     *
     * Schedules a recurring notification using an
     * interval of at least 60 seconds.
     *
     * @param title Notification title.
     * @param body Notification message.
     * @param seconds Recurring interval in seconds.
     * @param data Supplemental notification data.
     * @param channelId Android notification channel.
     * @param categoryId Interactive notification category.
     *
     * @returns Scheduled notification identifier.
     */
    public static async sendRecurring(
        title: string,
        body: string,
        seconds: number,
        data: Record<string, unknown> = {},
        channelId: string = "default",
        categoryId?: string
    ): Promise<string>
    {
        if (!Number.isFinite(seconds) || seconds < 60)
        {
            throw new Error(
                "Recurring interval must be at least 60 seconds."
            );
        }

        const notificationId = await this.schedule(
            title,
            body,
            {
                type: Notifications.SchedulableTriggerInputTypes
                    .TIME_INTERVAL,
                seconds: seconds,
                repeats: true,
                channelId: channelId,
            },
            data,
            categoryId
        );

        return notificationId;
    }

    /**
     * sendDaily()
     *
     * Schedules a recurring daily notification.
     *
     * @param title Notification title.
     * @param body Notification message.
     * @param hour Hour of the day (0-23).
     * @param minute Minute of the hour (0-59).
     * @param data Supplemental notification data.
     * @param channelId Android notification channel.
     * @param categoryId Interactive notification category.
     *
     * @returns Scheduled notification identifier.
     */
    public static async sendDaily(
        title: string,
        body: string,
        hour: number,
        minute: number,
        data: Record<string, unknown> = {},
        channelId: string = "default",
        categoryId?: string
    ): Promise<string>
    {
        this.validateTime(hour, minute);

        const notificationId = await this.schedule(
            title,
            body,
            {
                type: Notifications.SchedulableTriggerInputTypes.DAILY,
                hour: hour,
                minute: minute,
                channelId: channelId,
            },
            data,
            categoryId
        );

        return notificationId;
    }

    /**
     * sendWeekly()
     *
     * Schedules a recurring weekly notification.
     *
     * @param title Notification title.
     * @param body Notification message.
     * @param weekday Day of week (1=Sunday, 7=Saturday).
     * @param hour Hour of the day (0-23).
     * @param minute Minute of the hour (0-59).
     * @param data Supplemental notification data.
     * @param channelId Android notification channel.
     * @param categoryId Interactive notification category.
     *
     * @returns Scheduled notification identifier.
     */
    public static async sendWeekly(
        title: string,
        body: string,
        weekday: number,
        hour: number,
        minute: number,
        data: Record<string, unknown> = {},
        channelId: string = "default",
        categoryId?: string
    ): Promise<string>
    {
        this.validateTime(hour, minute);

        if (!Number.isInteger(weekday) ||
            weekday < 1 || weekday > 7)
        {
            throw new Error(
                "Weekday must be between 1 and 7."
            );
        }

        const notificationId = await this.schedule(
            title,
            body,
            {
                type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
                weekday: weekday,
                hour: hour,
                minute: minute,
                channelId: channelId,
            },
            data,
            categoryId
        );

        return notificationId;
    }

    /**
     * schedule()
     *
     * Centralized notification scheduling method.
     * Supports standard and custom Expo triggers.
     *
     * @param title Notification title.
     * @param body Notification message.
     * @param trigger Notification delivery trigger.
     * @param data Supplemental notification data.
     * @param categoryId Interactive notification category.
     * @param sound Notification sound configuration.
     * @param badge Optional application badge count.
     *
     * @returns Scheduled notification identifier.
     */
    public static async schedule(
        title: string,
        body: string,
        trigger: Notifications.NotificationTriggerInput,
        data: Record<string, unknown> = {},
        categoryId?: string,
        sound: boolean | string = "default",
        badge?: number
    ): Promise<string>
    {
        const notificationId =
            await Notifications.scheduleNotificationAsync({
                content: {
                    title: title,
                    body: body,
                    data: data,
                    sound: sound,
                    categoryIdentifier: categoryId,
                    badge: badge,
                },
                trigger: trigger,
            });

        return notificationId;
    }

    /**
     * validateTime()
     *
     * Validates hour and minute values used by
     * calendar-based notifications.
     *
     * @param hour Hour of the day (0-23).
     * @param minute Minute of the hour (0-59).
     *
     * @returns void
     *
     * @throws Error if either value is invalid.
     */
    private static validateTime(
        hour: number,
        minute: number
    ): void
    {
        if (!Number.isInteger(hour) ||
            hour < 0 || hour > 23)
        {
            throw new Error(
                "Hour must be between 0 and 23."
            );
        }

        if (!Number.isInteger(minute) ||
            minute < 0 || minute > 59)
        {
            throw new Error(
                "Minute must be between 0 and 59."
            );
        }
    }

    // =====================================================
    // SCHEDULED NOTIFICATION MANAGEMENT
    // =====================================================

    /**
     * getScheduled()
     *
     * Retrieves all pending scheduled notifications.
     *
     * @returns Array of scheduled notification requests.
     */
    public static async getScheduled():
        Promise<Notifications.NotificationRequest[]>
    {
        const notifications =
            await Notifications.getAllScheduledNotificationsAsync();

        return notifications;
    }

    /**
     * cancelScheduled()
     *
     * Cancels a specific scheduled notification.
     *
     * @param notificationId Scheduled notification identifier.
     *
     * @returns Promise<void>
     */
    public static async cancelScheduled(
        notificationId: string
    ): Promise<void>
    {
        await Notifications.cancelScheduledNotificationAsync(
            notificationId
        );
    }

    /**
     * cancelAllScheduled()
     *
     * Cancels all pending scheduled notifications.
     *
     * @returns Promise<void>
     */
    public static async cancelAllScheduled(): Promise<void>
    {
        await Notifications.cancelAllScheduledNotificationsAsync();
    }

    /**
     * getNextTriggerDate()
     *
     * Determines the next scheduled delivery time
     * for a notification trigger.
     *
     * @param trigger Schedulable notification trigger.
     *
     * @returns Unix timestamp in milliseconds or null.
     */
    public static async getNextTriggerDate(
        trigger: Notifications.SchedulableNotificationTriggerInput
    ): Promise<number | null>
    {
        const nextTrigger =
            await Notifications.getNextTriggerDateAsync(trigger);

        return nextTrigger;
    }

    // =====================================================
    // PRESENTED NOTIFICATION MANAGEMENT
    // =====================================================

    /**
     * getPresented()
     *
     * Retrieves notifications currently displayed
     * in the device notification center.
     *
     * @returns Array of presented notifications.
     */
    public static async getPresented():
        Promise<Notifications.Notification[]>
    {
        const notifications =
            await Notifications.getPresentedNotificationsAsync();

        return notifications;
    }

    /**
     * dismiss()
     *
     * Removes a specific presented notification.
     *
     * @param notificationId Notification identifier.
     *
     * @returns Promise<void>
     */
    public static async dismiss(
        notificationId: string
    ): Promise<void>
    {
        await Notifications.dismissNotificationAsync(
            notificationId
        );
    }

    /**
     * dismissAll()
     *
     * Removes all presented notifications.
     *
     * @returns Promise<void>
     */
    public static async dismissAll(): Promise<void>
    {
        await Notifications.dismissAllNotificationsAsync();
    }

    // =====================================================
    // APPLICATION BADGE MANAGEMENT
    // =====================================================

    /**
     * getBadgeCount()
     *
     * Retrieves the application icon badge count.
     *
     * @returns Current badge count.
     */
    public static async getBadgeCount(): Promise<number>
    {
        const badgeCount =
            await Notifications.getBadgeCountAsync();

        return badgeCount;
    }

    /**
     * setBadgeCount()
     *
     * Updates the application icon badge count.
     *
     * @param badgeCount Nonnegative integer badge count.
     *
     * @returns boolean indicating success.
     */
    public static async setBadgeCount(
        badgeCount: number
    ): Promise<boolean>
    {
        if (!Number.isInteger(badgeCount) || badgeCount < 0)
        {
            throw new Error(
                "Badge count must be a nonnegative integer."
            );
        }

        const success =
            await Notifications.setBadgeCountAsync(badgeCount);

        return success;
    }

    /**
     * clearBadgeCount()
     *
     * Resets the application icon badge count.
     *
     * @returns boolean indicating success.
     */
    public static async clearBadgeCount(): Promise<boolean>
    {
        const success = await this.setBadgeCount(0);

        return success;
    }

    // =====================================================
    // INTERACTIVE NOTIFICATIONS
    // =====================================================

    /**
     * registerCategory()
     *
     * Registers a notification category containing
     * user-selectable actions.
     *
     * @param categoryId Unique category identifier.
     * @param actions Array of notification actions.
     * @param options Optional category configuration.
     *
     * @returns Registered notification category.
     */
    public static async registerCategory(
        categoryId: string,
        actions: Notifications.NotificationAction[],
        options?: Notifications.NotificationCategoryOptions
    ): Promise<Notifications.NotificationCategory>
    {
        const category =
            await Notifications.setNotificationCategoryAsync(
                categoryId,
                actions,
                options
            );

        return category;
    }

    /**
     * getCategories()
     *
     * Retrieves all registered notification categories.
     *
     * @returns Array of notification categories.
     */
    public static async getCategories():
        Promise<Notifications.NotificationCategory[]>
    {
        const categories =
            await Notifications.getNotificationCategoriesAsync();

        return categories;
    }

    /**
     * deleteCategory()
     *
     * Removes a registered notification category.
     *
     * @param categoryId Notification category identifier.
     *
     * @returns boolean indicating success.
     */
    public static async deleteCategory(
        categoryId: string
    ): Promise<boolean>
    {
        const success =
            await Notifications.deleteNotificationCategoryAsync(
                categoryId
            );

        return success;
    }

    // =====================================================
    // NOTIFICATION EVENT LISTENERS
    // =====================================================

    /**
     * addNotificationListener()
     *
     * Registers a callback executed when a notification
     * is received by the application.
     *
     * @param callback Notification event callback.
     *
     * @returns EventSubscription listener.
     */
    public static addNotificationListener(
        callback: (notification: Notifications.Notification) => void
    ): Notifications.EventSubscription
    {
        const listener =
            Notifications.addNotificationReceivedListener(
                callback
            );

        return listener;
    }

    /**
     * addResponseListener()
     *
     * Registers a callback executed when a user
     * interacts with a notification.
     *
     * @param callback Notification response callback.
     *
     * @returns EventSubscription listener.
     */
    public static addResponseListener(
        callback: (response: Notifications.NotificationResponse) => void
    ): Notifications.EventSubscription
    {
        const listener =
            Notifications.addNotificationResponseReceivedListener(
                callback
            );

        return listener;
    }

    /**
     * addTokenListener()
     *
     * Registers a callback executed when the native
     * device push token changes.
     *
     * The returned token is a native device token,
     * not an Expo push token.
     *
     * @param callback Device push token callback.
     *
     * @returns EventSubscription listener.
     */
    public static addTokenListener(
        callback: (token: Notifications.DevicePushToken) => void
    ): Notifications.EventSubscription
    {
        const listener =
            Notifications.addPushTokenListener(callback);

        return listener;
    }

    /**
     * addDroppedListener()
     *
     * Registers a callback executed when the
     * notification service reports dropped notifications.
     *
     * @param callback Dropped notification callback.
     *
     * @returns EventSubscription listener.
     */
    public static addDroppedListener(
        callback: () => void
    ): Notifications.EventSubscription
    {
        const listener =
            Notifications.addNotificationsDroppedListener(
                callback
            );

        return listener;
    }

    /**
     * removeListener()
     *
     * Removes a previously registered notification
     * listener subscription.
     *
     * @param listener Notification event subscription.
     *
     * @returns void
     */
    public static removeListener(
        listener: Notifications.EventSubscription
    ): void
    {
        listener.remove();
    }

    // =====================================================
    // NOTIFICATION RESPONSE MANAGEMENT
    // =====================================================

    /**
     * getLastResponse()
     *
     * Retrieves the most recent notification response.
     *
     * Uses the synchronous notification response API
     * instead of the deprecated asynchronous method.
     *
     * @returns Most recent notification response or null.
     */
    public static getLastResponse():
        Notifications.NotificationResponse | null
    {
        const response =
            Notifications.getLastNotificationResponse();

        return response;
    }

    /**
     * clearLastResponse()
     *
     * Clears the most recent notification response
     * to prevent repeated processing.
     *
     * Uses the synchronous notification response API
     * instead of the deprecated asynchronous method.
     *
     * @returns void
     */
    public static clearLastResponse(): void
    {
        Notifications.clearLastNotificationResponse();
    }
}