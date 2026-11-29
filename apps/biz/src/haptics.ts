import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

/** Light feedback on iOS and Android. Web and missing hardware no-op. */
export function haptic(kind: "select" | "tap" | "success" = "tap") {
  if (Platform.OS === "web") return;
  const run =
    kind === "select"
      ? Haptics.selectionAsync()
      : kind === "success"
        ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  run.catch(() => {});
}
