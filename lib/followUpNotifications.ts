import { Platform } from "react-native";

export async function scheduleFollowUpNotification(
  customerName: string,
  followUpAt: string,
  notes: string
): Promise<void> {
  try {
    const date = new Date(followUpAt);
    if (Number.isNaN(date.getTime())) return;

    if (Platform.OS === "web") {
      if (typeof window === "undefined" || typeof Notification === "undefined") return;
      if (Notification.permission === "default") {
        await Notification.requestPermission().catch(() => null);
      }
      if (Notification.permission === "granted") {
        // Clamp delay to max 32-bit int to prevent overflow
        const delay = Math.max(0, Math.min(date.getTime() - Date.now(), 2147483647));
        window.setTimeout(() => {
          try {
            new Notification(`Follow-up call: ${customerName}`, {
              body: notes || "Customer enquiry follow-up is due."
            });
          } catch (e) {
            // Browser notification display error handled gracefully
          }
        }, delay);
      }
      return;
    }

    // Native environment (iOS / Android)
    try {
      const Notifications = await import("expo-notifications");
      if (!Notifications || !Notifications.getPermissionsAsync) return;

      const permission = await Notifications.getPermissionsAsync();
      if (!permission.granted) {
        const requested = await Notifications.requestPermissionsAsync();
        if (!requested.granted) return;
      }

      const triggerType = Notifications.SchedulableTriggerInputTypes?.DATE;
      const trigger = triggerType ? { type: triggerType, date } : date;

      await Notifications.scheduleNotificationAsync({
        content: {
          title: `Follow-up call: ${customerName}`,
          body: notes || "Customer enquiry follow-up is due."
        },
        trigger: trigger as any
      });
    } catch (nativeErr) {
      console.warn("Notifications not available in this environment:", nativeErr);
    }
  } catch (err) {
    console.warn("Follow-up notification scheduling error handled:", err);
  }
}
