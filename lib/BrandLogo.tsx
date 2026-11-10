import { Image, View, StyleSheet } from "react-native";

type BrandLogoProps = {
  compact?: boolean;
  centered?: boolean;
  lightMode?: boolean;
  size?: "sm" | "md" | "lg";
};

export function BrandLogo({
  compact = false,
  centered = false,
  lightMode = false,
  size = "md"
}: BrandLogoProps) {
  const logoDimensions =
    size === "sm"
      ? { width: 160, height: 48 }
      : size === "lg"
      ? { width: 280, height: 80 }
      : { width: 220, height: 60 };

  const compactSize = size === "sm" ? 32 : size === "lg" ? 48 : 38;

  return (
    <View style={[styles.container, centered && styles.centered]}>
      {!compact ? (
        <Image
          source={
            lightMode
              ? require("../assets/autobahn-logo-light.png")
              : require("../assets/autobahn-logo.png")
          }
          style={[styles.logo, logoDimensions]}
          resizeMode="contain"
        />
      ) : (
        <Image
          source={require("../assets/autobahn-mark.png")}
          style={[
            styles.compact,
            { width: compactSize, height: compactSize, borderRadius: compactSize / 4 }
          ]}
          resizeMode="contain"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center"
  },
  centered: {
    justifyContent: "center"
  },
  logo: {
    maxWidth: "100%"
  },
  compact: {
    resizeMode: "contain"
  }
});
