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
      ? { width: 140, height: 68 }
      : size === "lg"
      ? { width: 240, height: 116 }
      : { width: 180, height: 88 };

  const compactHeight = size === "sm" ? 26 : size === "lg" ? 40 : 32;
  const compactWidth = Math.round(compactHeight * 2.16);

  return (
    <View style={[styles.container, centered && styles.centered]}>
      {!compact ? (
        <Image
          source={require("../assets/autoestimator-mark.png")}
          style={[styles.logo, logoDimensions]}
          resizeMode="contain"
        />
      ) : (
        <Image
          source={require("../assets/autoestimator-mark.png")}
          style={[
            styles.compact,
            { width: compactWidth, height: compactHeight }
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
