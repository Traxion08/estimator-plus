import { Switch, Text, View, StyleSheet } from "react-native";
import { useTheme } from "./Theme";

export function ThemeSwitch() {
  const { mode, colors, toggle } = useTheme();
  return <View style={s.row}>
    <Text style={[s.label, { color: colors.muted }]}>{mode === "dark" ? "Dark" : "Light"}</Text>
    <Switch
      value={mode === "dark"}
      onValueChange={toggle}
      trackColor={{ false: "#c8cdd4", true: colors.primary }}
      thumbColor="#fff"
      accessibilityLabel="Toggle dark mode"
    />
  </View>;
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 7 },
  label: { fontSize: 13, fontWeight: "800" },
});
