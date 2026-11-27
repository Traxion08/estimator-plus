import React, { useEffect, useRef } from "react";
import { View, Text, Image, StyleSheet, Animated, ActivityIndicator } from "react-native";
import { StatusBar } from "expo-status-bar";

interface LoadingScreenProps {
  message?: string;
}

export function LoadingScreen({ message = "Initializing workspace..." }: LoadingScreenProps) {
  const pulseAnim = useRef(new Animated.Value(0.92)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true
      }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.03,
            duration: 1000,
            useNativeDriver: true
          }),
          Animated.timing(pulseAnim, {
            toValue: 0.95,
            duration: 1000,
            useNativeDriver: true
          })
        ])
      )
    ]).start();
  }, [fadeAnim, pulseAnim]);

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ scale: pulseAnim }]
          }
        ]}
      >
        <Image
          source={require("../assets/autoestimator-mark.png")}
          style={styles.logo}
          resizeMode="contain"
        />

        <View style={styles.brandTitleBox}>
          <Text style={styles.brandTitle}>AUTOESTIMATOR</Text>
          <Text style={styles.brandSubtitle}>MAHINDRA ACCESSORIES SUITE</Text>
        </View>
      </Animated.View>

      <View style={styles.loadingBox}>
        <ActivityIndicator size="small" color="#DC2626" />
        <Text style={styles.messageText}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0A0F1D",
    alignItems: "center",
    justifyContent: "center",
    padding: 24
  },
  content: {
    alignItems: "center",
    justifyContent: "center"
  },
  logo: {
    width: 240,
    height: 106,
    marginBottom: 16
  },
  brandTitleBox: {
    alignItems: "center"
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 3.5,
    color: "#FFFFFF",
    lineHeight: 26
  },
  brandSubtitle: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 3,
    color: "#DC2626",
    textTransform: "uppercase",
    marginTop: 4
  },
  loadingBox: {
    position: "absolute",
    bottom: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  messageText: {
    fontSize: 13,
    color: "#94A3B8",
    fontWeight: "600",
    letterSpacing: 0.3
  }
});
