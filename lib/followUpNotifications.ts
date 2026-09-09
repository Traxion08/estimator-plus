import { Platform } from "react-native";

export async function scheduleFollowUpNotification(customerName: string, followUpAt: string, notes: string): Promise<void> {
  const date = new Date(followUpAt);
  if (Number.isNaN(date.getTime())) throw new Error("Enter a valid follow-up date in YYYY-MM-DD format.");
  if (Platform.OS === "web") {
    if (typeof Notification === "undefined") return;
    if (Notification.permission === "default") await Notification.requestPermission();
    if (Notification.permission === "granted") {
      const delay = Math.max(0, date.getTime() - Date.now());
      window.setTimeout(() => new Notification(`Follow-up call: ${customerName}`, { body: notes || "Customer enquiry follow-up is due." }), delay);
    }
    return;
  }
  const Notifications = await import("expo-notifications");
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) {
    const requested = await Notifications.requestPermissionsAsync();
    if (!requested.granted) return;
  }
  await Notifications.scheduleNotificationAsync({
    content: { title: `Follow-up call: ${customerName}`, body: notes || "Customer enquiry follow-up is due." },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date }
  });
}
