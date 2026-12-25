import { useState } from "react";
import { Image, View, Text, StyleSheet } from "react-native";

type BrandLogoProps = {
  compact?: boolean;
  centered?: boolean;
  lightMode?: boolean;
  size?: "sm" | "md" | "lg";
  variant?: "autobahn" | "car";
};

export function BrandLogo({
  compact = false,
  centered = false,
  lightMode = false,
  size = "md",
  variant = "autobahn"
}: BrandLogoProps) {
  const [failed, setFailed] = useState(false);

  const logoDimensions =
    size === "sm"
      ? { width: 130, height: 38 }
      : size === "lg"
      ? { width: 260, height: 80 }
      : { width: 210, height: 62 };

  const compactSize = size === "sm" ? 32 : size === "lg" ? 48 : 38;
  const carCompactHeight = size === "sm" ? 26 : size === "lg" ? 40 : 32;
  const carCompactWidth = Math.round(carCompactHeight * 2.16);

  if (failed) {
    return (
      <View style={[styles.container, centered && styles.centered]}>
        <Text
          style={{
            color: lightMode ? "#0F172A" : "#FAFAFA",
            fontWeight: "900",
            fontSize: compact ? 13 : size === "lg" ? 22 : 17,
            letterSpacing: compact ? 0.6 : 1.6
          }}
        >
          {compact ? "AE" : "AUTOBAHN"}
        </Text>
      </View>
    );
  }

  if (variant === "car") {
    return (
      <View style={[styles.container, centered && styles.centered]}>
        {!compact ? (
          <Image
            source={require("../assets/autoestimator-mark.png")}
            style={[styles.logo, { width: 220, height: 102 }]}
            resizeMode="contain"
            onError={() => setFailed(true)}
          />
        ) : (
          <Image
            source={require("../assets/autoestimator-mark.png")}
            style={[
              styles.compact,
              { width: carCompactWidth, height: carCompactHeight }
            ]}
            resizeMode="contain"
            onError={() => setFailed(true)}
          />
        )}
      </View>
    );
  }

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
          onError={() => setFailed(true)}
        />
      ) : (
        <Image
          source={require("../assets/autobahn-mark.png")}
          style={[
            styles.compact,
            { width: compactSize, height: compactSize, borderRadius: compactSize / 4 }
          ]}
          resizeMode="contain"
          onError={() => setFailed(true)}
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
