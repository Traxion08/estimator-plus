import { Platform, StyleSheet } from "react-native";

export const colors = {
  ink: "#3b2024",
  muted: "#6f4b50",
  primary: "#b5121b",
  primaryDark: "#8f0d14",
  background: "#f6f6f4",
  surface: "#ffffff",
  border: "#e2e3e5",
  success: "#15803d",
  softBlue: "#fff1f1",
};

export const shadow = Platform.select({
  web: { boxShadow: "0 4px 16px rgba(23, 32, 51, 0.06)" },
  default: { elevation: 2 },
});

export const common = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: 22, paddingBottom: 48, maxWidth: 720, width: "100%", alignSelf: "center" },
  back: { color: colors.primary, fontSize: 16, fontWeight: "700", marginBottom: 22 },
  title: { color: colors.ink, fontSize: 30, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 6, marginBottom: 24 },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 16, ...shadow },
});
