import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { pushHref } from "@trazim/shared";
import { supabase } from "@/supabase";

const APP = "biz" as const;
const TOKEN_KEY = "trazimbiz.push.token";
const LATER_KEY = "trazimbiz.push.later";

type Notifications = typeof import("expo-notifications");

/** Expo Go has no remote push. Missing the module must not take the app down. */
export function remotePushSupported() {
  if (Platform.OS === "web") return false;
  return (
    Constants.executionEnvironment !== "storeClient" &&
    Constants.appOwnership !== "expo"
  );
}

export async function loadNotifications(): Promise<Notifications | null> {
  if (!remotePushSupported()) return null;
  try {
    return await import("expo-notifications");
  } catch (error) {
    console.warn(
      "push unavailable",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

export async function pushWasDeferred() {
  return (await AsyncStorage.getItem(LATER_KEY)) === "1";
}

export async function deferPushAsk() {
  await AsyncStorage.setItem(LATER_KEY, "1");
}

function projectId() {
  const extra = Constants.expoConfig?.extra as
    { eas?: { projectId?: string } } | undefined;
  return Constants.easConfig?.projectId ?? extra?.eas?.projectId;
}

export async function readExpoToken(
  notifications: Notifications,
  channelName: string,
) {
  if (Platform.OS === "android") {
    await notifications.setNotificationChannelAsync("default", {
      name: channelName,
      importance: notifications.AndroidImportance.DEFAULT,
    });
  }
  const id = projectId();
  const result = id
    ? await notifications.getExpoPushTokenAsync({ projectId: id })
    : await notifications.getExpoPushTokenAsync();
  return result.data;
}

export function listenForPushTaps(
  notifications: Notifications,
  onData: (data: Record<string, unknown>, id: string) => void,
) {
  notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldShowAlert: true,
    }),
  });
  return notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data;
    onData(
      data && typeof data === "object" ? (data as Record<string, unknown>) : {},
      response.notification.request.identifier,
    );
  });
}

export async function registerPushToken(token: string) {
  if (!supabase || (Platform.OS !== "ios" && Platform.OS !== "android")) {
    return false;
  }
  const { error } = await supabase.rpc("register_device_push_token", {
    p_token: token,
    p_app: APP,
    p_platform: Platform.OS,
  });
  if (error) return false;
  await AsyncStorage.setItem(TOKEN_KEY, token);
  return true;
}

/** Call while the session is still valid, before sign-out. */
export async function forgetPushToken() {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (token && supabase) {
    await supabase
      .rpc("unregister_device_push_token", { p_token: token })
      .then(({ error }) => {
        if (error) console.warn("push unregister", error.message);
      });
  }
  await AsyncStorage.removeItem(TOKEN_KEY);
}

export function hrefForPush(data: Record<string, unknown> | undefined) {
  return pushHref(APP, data);
}
