import { Image, View, StyleSheet } from "react-native";

type BrandLogoProps = { compact?: boolean; centered?: boolean; lightMode?: boolean };

export function BrandLogo({ compact = false, centered = false, lightMode = false }: BrandLogoProps) {
  return <View style={s.row}>
    {!compact && <Image source={lightMode ? require("../assets/autobahn-logo-light.png") : require("../assets/autobahn-logo.png")} style={s.logo} resizeMode="contain" />}
    {compact && <Image source={require("../assets/autobahn-mark.png")} style={s.compact} resizeMode="contain" />}
  </View>;
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 16 },
  centerText: { alignItems: "center" },
  wordmarkRow: { flexDirection: "column", alignItems: "center", gap: 2 },
  logo: { width: 260, height: 150 },
  compact: { width: 34, height: 34, borderRadius: 10 },
});
