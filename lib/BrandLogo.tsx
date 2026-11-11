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
      ? { width: 150, height: 66 }
      : size === "lg"
      ? { width: 260, height: 114 }
      : { width: 200, height: 88 };

  const compactHeight = size === "sm" ? 30 : size === "lg" ? 44 : 36;
  const compactWidth = Math.round(compactHeight * 1.6);

  return (
    <View style={[styles.container, centered && styles.centered]}>
      {!compact ? (
        <Image
          source={require("../assets/autoestimator-logo.png")}
          style={[styles.logo, logoDimensions]}
          resizeMode="contain"
        />
      ) : (
        <Image
          source={require("../assets/autoestimator-logo.png")}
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
