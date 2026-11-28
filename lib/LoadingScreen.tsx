import React, { useEffect, useRef } from "react";
import { View, Text, Image, StyleSheet, Animated, ActivityIndicator, Platform } from "react-native";
import { StatusBar } from "expo-status-bar";

interface LoadingScreenProps {
  message?: string;
}

export function LoadingScreen({ message = "Initializing workspace..." }: LoadingScreenProps) {
  const pulseAnim = useRef(new Animated.Value(0.95)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0.35)).current;
  const isNative = Platform.OS !== "web";

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 420,
        useNativeDriver: isNative
      }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.03,
            duration: 1300,
            useNativeDriver: isNative
          }),
          Animated.timing(pulseAnim, {
            toValue: 0.96,
            duration: 1300,
            useNativeDriver: isNative
          })
        ])
      ),
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, {
            toValue: 0.85,
            duration: 1500,
            useNativeDriver: isNative
          }),
          Animated.timing(glowAnim, {
            toValue: 0.35,
            duration: 1500,
            useNativeDriver: isNative
          })
        ])
      )
    ]).start();
  }, [fadeAnim, pulseAnim, glowAnim, isNative]);

  return (
    <View style={styles.container}>
      <StatusBar style="light" translucent backgroundColor="transparent" />

      {/* Full-bleed Upgraded Showroom Splash Artwork */}
      <Image
        source={require("../assets/splash.png")}
        style={styles.backdropImage}
        resizeMode="cover"
      />

      {/* Ambient Showroom Vignette Overlay */}
      <View style={styles.vignetteOverlay} />

      {/* Top Crimson-Cyan Showroom Horizon */}
      <Animated.View style={[styles.topBrandBadge, { opacity: fadeAnim }]}>
        <View style={styles.dealerChip}>
          <View style={styles.chipDot} />
          <Text style={styles.dealerChipText}>AUTOBAHN MAHINDRA • 2026 SUITE</Text>
        </View>
      </Animated.View>

      {/* Center Illuminated Emblem + Title */}
      <Animated.View
        style={[
          styles.centerHero,
          {
            opacity: fadeAnim,
            transform: [{ scale: pulseAnim }]
          }
        ]}
      >
        <Animated.View style={[styles.haloRing, { opacity: glowAnim }]} />
        <Image
          source={require("../assets/splash-icon.png")}
          style={styles.emblemIcon}
          resizeMode="contain"
        />

        <View style={styles.brandTitleBox}>
          <Text style={styles.brandTitle}>AUTOESTIMATOR</Text>
          <View style={styles.horizonLineRow}>
            <View style={styles.horizonCrimson} />
            <View style={styles.horizonCyan} />
          </View>
          <Text style={styles.brandSubtitle}>PRECISION ACCESSORIES &amp; STOCK PORTAL</Text>
        </View>
      </Animated.View>

      {/* Bottom Glass Status Pill */}
      <Animated.View style={[styles.loadingPill, { opacity: fadeAnim }]}>
        <ActivityIndicator size="small" color="#EF4444" />
        <Text style={styles.messageText}>{message}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#010818",
    alignItems: "center",
    justifyContent: "center",
    position: "relative"
  },
  backdropImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
    opacity: 0.42
  },
  vignetteOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(1, 8, 24, 0.56)"
  },
  topBrandBadge: {
    position: "absolute",
    top: 64,
    alignItems: "center"
  },
  dealerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(15, 23, 42, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.35)"
  },
  chipDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#EF4444"
  },
  dealerChipText: {
    color: "#E2E8F0",
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 1.6
  },
  centerHero: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24
  },
  haloRing: {
    position: "absolute",
    width: 196,
    height: 196,
    borderRadius: 98,
    backgroundColor: "rgba(220, 38, 38, 0.16)",
    top: -16
  },
  emblemIcon: {
    width: 152,
    height: 152,
    borderRadius: 76,
    marginBottom: 18
  },
  brandTitleBox: {
    alignItems: "center"
  },
  brandTitle: {
    fontSize: 25,
    fontWeight: "900",
    letterSpacing: 4,
    color: "#FFFFFF",
    textAlign: "center"
  },
  horizonLineRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 10,
    marginBottom: 10
  },
  horizonCrimson: {
    width: 56,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: "#EF4444"
  },
  horizonCyan: {
    width: 24,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: "#00F0FF"
  },
  brandSubtitle: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 2.6,
    color: "#94A3B8",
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
    backgroundColor: "rgba(15, 23, 42, 0.86)",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.2)"
  },
  messageText: {
    fontSize: 13,
    color: "#E2E8F0",
    fontWeight: "600",
    letterSpacing: 0.3
  }
});
