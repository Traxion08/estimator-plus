import React, { useEffect, useRef } from "react";
import { View, Text, StyleSheet, Animated, ActivityIndicator, Platform } from "react-native";
import { StatusBar } from "expo-status-bar";
import { IntroBackdrop } from "./IntroBackdrop";
import { BrandLogo } from "./BrandLogo";

interface LoadingScreenProps {
  message?: string;
}

export function LoadingScreen({ message = "Initializing workspace..." }: LoadingScreenProps) {
  const pulseAnim = useRef(new Animated.Value(0.96)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const isNative = Platform.OS !== "web";

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 520,
        delay: 220,
        useNativeDriver: isNative
      }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.03,
            duration: 1400,
            useNativeDriver: isNative
          }),
          Animated.timing(pulseAnim, {
            toValue: 0.96,
            duration: 1400,
            useNativeDriver: isNative
          })
        ])
      )
    ]).start();
  }, [fadeAnim, pulseAnim, isNative]);

  return (
    <View style={styles.container}>
      <StatusBar style="light" translucent backgroundColor="transparent" />

      {/* Full-page expanding crimson & charcoal intro animation */}
      <IntroBackdrop />

      {/* Centered Autobahn Mahindra Logo */}
      <Animated.View
        style={[
          styles.centerHero,
          {
            opacity: fadeAnim,
            transform: [{ scale: pulseAnim }]
          }
        ]}
      >
        <BrandLogo size="lg" lightMode={false} centered />
        <Text style={styles.brandSubtitle}>ACCESSORY ESTIMATOR &amp; CRM PORTAL</Text>
      </Animated.View>

      {/* Subtle Bottom Status Pill */}
      <Animated.View style={[styles.loadingPill, { opacity: fadeAnim }]}>
        <ActivityIndicator size="small" color="#DC2626" />
        <Text style={styles.messageText}>{message}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#121215",
    alignItems: "center",
    justifyContent: "center",
    position: "relative"
  },
  centerHero: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    zIndex: 2
  },
  brandSubtitle: {
    marginTop: 14,
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 2.4,
    color: "#A1A1AA",
    textTransform: "uppercase",
    textAlign: "center"
  },
  loadingPill: {
    position: "absolute",
    bottom: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    zIndex: 2
  },
  messageText: {
    fontSize: 13,
    color: "#E4E4E7",
    fontWeight: "600",
    letterSpacing: 0.2
  }
});
