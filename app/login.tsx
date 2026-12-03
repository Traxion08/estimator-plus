import React, { useState, useEffect, useRef } from "react";
import { router } from "expo-router";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  useWindowDimensions,
  ActivityIndicator,
  Platform,
  Animated
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { customAlert } from "../lib/CustomAlert";
import { authenticate } from "../data/store";
import { BrandLogo } from "../lib/BrandLogo";
import { PasswordEye } from "../lib/PasswordEye";
import { LoadingScreen } from "../lib/LoadingScreen";
import { useTheme } from "../lib/Theme";

export default function Login() {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDesktop = width >= 920;
  const isTablet = width >= 640;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [authenticatingSplash, setAuthenticatingSplash] = useState(false);
  const [focusedInput, setFocusedInput] = useState<"email" | "password" | null>(null);

  // Animations
  const lavaAnim1 = useRef(new Animated.Value(0)).current;
  const lavaAnim2 = useRef(new Animated.Value(0)).current;
  const lavaAnim3 = useRef(new Animated.Value(0)).current;
  const lavaAnim4 = useRef(new Animated.Value(0)).current;
  const enterFade = useRef(new Animated.Value(0)).current;
  const enterSlide = useRef(new Animated.Value(24)).current;
  const isNative = Platform.OS !== "web";

  useEffect(() => {
    // Fix Chrome/WebView autofill bright white background inside dark pill inputs
    if (Platform.OS === "web" && typeof document !== "undefined") {
      if (!document.getElementById("autobahn-autofill-fix")) {
        const styleEl = document.createElement("style");
        styleEl.id = "autobahn-autofill-fix";
        styleEl.textContent = `
          input:-webkit-autofill,
          input:-webkit-autofill:hover,
          input:-webkit-autofill:focus {
            -webkit-box-shadow: 0 0 0 1000px #0B1120 inset !important;
            -webkit-text-fill-color: #FFFFFF !important;
            caret-color: #FFFFFF !important;
            transition: background-color 5000s ease-in-out 0s;
          }
        `;
        document.head.appendChild(styleEl);
      }
    }

    // Smooth entrance
    Animated.parallel([
      Animated.timing(enterFade, {
        toValue: 1,
        duration: 500,
        useNativeDriver: isNative
      }),
      Animated.spring(enterSlide, {
        toValue: 0,
        friction: 8,
        tension: 60,
        useNativeDriver: isNative
      })
    ]).start();

    // Organic lava-lamp fluid motion loops (staggered durations for non-repeating feel)
    const startLoop = (anim: Animated.Value, duration: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(anim, { toValue: 1, duration, useNativeDriver: isNative }),
          Animated.timing(anim, { toValue: 0, duration, useNativeDriver: isNative })
        ])
      ).start();

    startLoop(lavaAnim1, 9000);
    startLoop(lavaAnim2, 12500);
    startLoop(lavaAnim3, 15000);
    startLoop(lavaAnim4, 10500);
  }, []);

  const submit = async () => {
    if (!email.trim() || !password) {
      customAlert(
        "Credentials Required",
        "Please enter both your dealership email and password.",
        undefined,
        "warning"
      );
      return;
    }
    setBusy(true);
    setAuthenticatingSplash(true);
    try {
      const user = await authenticate(email, password);
      if (!user) {
        setBusy(false);
        setAuthenticatingSplash(false);
        customAlert(
          "Authentication Failed",
          "Invalid email or password. Please verify your credentials or contact your administrator.",
          undefined,
          "error"
        );
        return;
      }
      router.replace("/");
    } catch {
      setBusy(false);
      setAuthenticatingSplash(false);
      customAlert(
        "Connection Error",
        "Unable to sign in. Please verify your internet connection and try again.",
        undefined,
        "error"
      );
    }
  };

  // Lava-lamp organic fluid transforms
  const lava1Style = {
    transform: [
      { translateX: lavaAnim1.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-40, 120, 40] }) },
      { translateY: lavaAnim1.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-30, 140, 260] }) },
      { scale: lavaAnim1.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.95, 1.28, 1.05] }) }
    ]
  };

  const lava2Style = {
    transform: [
      { translateX: lavaAnim2.interpolate({ inputRange: [0, 0.5, 1], outputRange: [50, -140, -60] }) },
      { translateY: lavaAnim2.interpolate({ inputRange: [0, 0.5, 1], outputRange: [40, -160, -240] }) },
      { scale: lavaAnim2.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1.05, 0.85, 1.25] }) }
    ]
  };

  const lava3Style = {
    transform: [
      { translateX: lavaAnim3.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-90, 90, -20] }) },
      { translateY: lavaAnim3.interpolate({ inputRange: [0, 0.5, 1], outputRange: [120, -90, 60] }) },
      { scale: lavaAnim3.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1.15, 0.9, 1.2] }) }
    ]
  };

  const lava4Style = {
    transform: [
      { translateX: lavaAnim4.interpolate({ inputRange: [0, 0.5, 1], outputRange: [80, -80, 110] }) },
      { translateY: lavaAnim4.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-110, 80, -40] }) },
      { scale: lavaAnim4.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.9, 1.22, 0.96] }) }
    ]
  };

  return (
    <View style={styles.page}>
      <StatusBar style="light" />

      {/* 1. TOP CRIMSON / EMBER / TEAL ACCENT RIBBON */}
      <View style={styles.topNeonRibbonContainer}>
        <View style={styles.topNeonGrad1} />
        <View style={styles.topNeonGrad2} />
        <View style={styles.topNeonGrad3} />
        <View style={styles.topNeonGrad4} />
      </View>

      {/* 2. DYNAMIC LAVA-LAMP FLUID BLOB BACKGROUND */}
      <View style={styles.lavaCanvas} pointerEvents="none">
        <Animated.View style={[styles.lavaBlobCrimson, lava1Style]} />
        <Animated.View style={[styles.lavaBlobEmber, lava2Style]} />
        <Animated.View style={[styles.lavaBlobTeal, lava3Style]} />
        <Animated.View style={[styles.lavaBlobCore, lava4Style]} />
      </View>

      {/* 3. SLEEK TOP BAR */}
      <View
        style={[
          styles.topBar,
          { paddingTop: Math.max(insets.top + 8, Platform.OS === "android" ? 28 : 14) }
        ]}
      >
        <View style={styles.topBrandRow}>
          <BrandLogo variant="car" compact lightMode={false} />
          <View style={styles.topBrandTextCol}>
            <Text style={styles.topBrandTitle} numberOfLines={1}>AUTOESTIMATOR</Text>
            <Text style={styles.topBrandSub} numberOfLines={1}>MAHINDRA</Text>
          </View>
        </View>

        {Platform.OS === "web" && (
          <View style={styles.topActions}>
            <Pressable
              onPress={() => router.push("/download")}
              style={({ pressed }) => [
                styles.topDownloadBtn,
                pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }
              ]}
              accessibilityLabel="Download Android App APK"
            >
              <Ionicons name="download-outline" size={15} color="#FFFFFF" />
              <Text style={styles.topDownloadText}>Android APK</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* 4. MAIN SCROLL VIEW */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={[
            styles.mainLayout,
            { opacity: enterFade, transform: [{ translateY: enterSlide }] }
          ]}
        >
          {/* Centered Login Card */}
          <View style={styles.rightCol}>
            <View style={styles.glassCard}>
              {/* Card Top Neon Ambient Line */}
              <View style={styles.cardNeonHeaderLine} />

              <View style={styles.cardHeader}>
                <View style={styles.cardHeaderRow}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <BrandLogo variant="car" compact size="sm" />
                    <View>
                      <Text style={styles.cardTitle}>Staff Sign In</Text>
                      <Text style={styles.cardSub}>Autobahn Mahindra Dealership</Text>
                    </View>
                  </View>
                </View>
              </View>

              {/* Form Inputs */}
              <View style={styles.formContainer}>
                {/* Email Input */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>DEALERSHIP EMAIL</Text>
                  <View
                    style={[
                      styles.inputBox,
                      focusedInput === "email" && styles.inputBoxFocused
                    ]}
                  >
                    <Ionicons
                      name="mail-outline"
                      size={18}
                      color={focusedInput === "email" ? "#EF4444" : "#64748B"}
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={styles.textInput}
                      placeholder="Enter registered staff email"
                      placeholderTextColor="#475569"
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      onFocus={() => setFocusedInput("email")}
                      onBlur={() => setFocusedInput(null)}
                    />
                  </View>
                </View>

                {/* Password Input */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>PASSWORD</Text>
                  <View
                    style={[
                      styles.inputBox,
                      focusedInput === "password" && styles.inputBoxFocused
                    ]}
                  >
                    <Ionicons
                      name="lock-closed-outline"
                      size={18}
                      color={focusedInput === "password" ? "#EF4444" : "#64748B"}
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={[styles.textInput, { paddingRight: 44 }]}
                      placeholder="Enter security key"
                      placeholderTextColor="#475569"
                      secureTextEntry={!showPassword}
                      value={password}
                      onChangeText={setPassword}
                      onFocus={() => setFocusedInput("password")}
                      onBlur={() => setFocusedInput(null)}
                    />
                    <PasswordEye
                      enabled={password.length > 0}
                      visible={showPassword}
                      onPress={() => setShowPassword(v => !v)}
                      color="#94A3B8"
                    />
                  </View>
                </View>

                {/* Glowing Submit Button */}
                <Pressable
                  style={({ pressed }) => [
                    styles.submitButton,
                    busy && styles.submitButtonDisabled,
                    pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] }
                  ]}
                  disabled={busy}
                  onPress={submit}
                >
                  {busy ? (
                    <View style={styles.submitLoadingRow}>
                      <ActivityIndicator color="#FFFFFF" size="small" />
                      <Text style={styles.submitButtonText}>Authenticating Staff...</Text>
                    </View>
                  ) : (
                    <View style={styles.submitContentRow}>
                      <Text style={styles.submitButtonText}>Sign In to Workspace</Text>
                      <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
                    </View>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </Animated.View>

        {/* Footer */}
        <Text style={styles.footerText}>
          Autoestimator • Autobahn Mahindra
        </Text>
      </ScrollView>

      {/* Full-screen Branded Splash Overlay while signing in */}
      {authenticatingSplash && (
        <View style={styles.splashOverlay}>
          <LoadingScreen message="Authenticating & syncing workspace..." />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: "#070B14",
    position: "relative",
    overflow: "hidden"
  },
  // 1. Top Accent Ribbon
  topNeonRibbonContainer: {
    height: 4,
    width: "100%",
    flexDirection: "row",
    zIndex: 30
  },
  topNeonGrad1: {
    flex: 2.5,
    backgroundColor: "#DC2626",
    ...Platform.select({
      web: { boxShadow: "0 0 12px #DC2626" }
    })
  },
  topNeonGrad2: {
    flex: 1.5,
    backgroundColor: "#EF4444"
  },
  topNeonGrad3: {
    flex: 2,
    backgroundColor: "#EA580C",
    ...Platform.select({
      web: { boxShadow: "0 0 12px #EA580C" }
    })
  },
  topNeonGrad4: {
    flex: 2,
    backgroundColor: "#0F766E",
    ...Platform.select({
      web: { boxShadow: "0 0 12px #0F766E" }
    })
  },
  // 2. Dynamic Lava-Lamp Fluid Blobs
  lavaCanvas: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: "hidden",
    zIndex: 1
  },
  lavaBlobCrimson: {
    position: "absolute",
    top: "6%",
    left: "8%",
    width: 380,
    height: 380,
    borderRadius: 190,
    backgroundColor: "rgba(220, 38, 38, 0.45)",
    ...Platform.select({
      web: { filter: "blur(75px)", willChange: "transform" } as any
    })
  },
  lavaBlobEmber: {
    position: "absolute",
    bottom: "8%",
    right: "10%",
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: "rgba(234, 88, 12, 0.36)",
    ...Platform.select({
      web: { filter: "blur(80px)", willChange: "transform" } as any
    })
  },
  lavaBlobTeal: {
    position: "absolute",
    top: "35%",
    right: "18%",
    width: 390,
    height: 390,
    borderRadius: 195,
    backgroundColor: "rgba(15, 118, 110, 0.38)",
    ...Platform.select({
      web: { filter: "blur(85px)", willChange: "transform" } as any
    })
  },
  lavaBlobCore: {
    position: "absolute",
    top: "30%",
    left: "28%",
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: "rgba(185, 28, 28, 0.32)",
    ...Platform.select({
      web: { filter: "blur(70px)", willChange: "transform" } as any
    })
  },
  // 3. Top Bar
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.07)",
    backgroundColor: "rgba(7, 11, 20, 0.85)",
    ...Platform.select({
      web: { backdropFilter: "blur(12px)" }
    }),
    zIndex: 20
  },
  topBrandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  topBrandTextCol: {
    flexDirection: "column"
  },
  topBrandTitle: {
    color: "#F8FAFC",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1.2
  },
  topBrandSub: {
    color: "#EF4444",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginTop: -2
  },
  topActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  topDownloadBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "rgba(239, 68, 68, 0.16)",
    borderColor: "rgba(239, 68, 68, 0.5)",
    borderWidth: 1,
    ...Platform.select({
      web: { boxShadow: "0 0 10px rgba(239, 68, 68, 0.3)" }
    })
  },
  topDownloadText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  guestLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10
  },
  guestLinkText: {
    color: "#00F0FF",
    fontSize: 12.5,
    fontWeight: "700"
  },
  // 4. Scroll & Layout
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    paddingVertical: 32,
    zIndex: 10
  },
  mainLayout: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
    flexDirection: "column"
  },
  mainLayoutDesktop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 52
  },
  // Left Column
  leftCol: {
    width: "100%"
  },
  leftColDesktop: {
    flex: 1.1,
    maxWidth: 560
  },
  statusCapsuleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 20
  },
  statusCapsule: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderColor: "rgba(16, 185, 129, 0.35)",
    borderWidth: 1
  },
  pulseDotWrapper: {
    width: 8,
    height: 8,
    position: "relative",
    justifyContent: "center",
    alignItems: "center"
  },
  pulseDotPing: {
    position: "absolute",
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#10B981",
    opacity: 0.4
  },
  pulseDotCenter: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#10B981"
  },
  statusCapsuleText: {
    color: "#10B981",
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  fleetBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 20,
    backgroundColor: "rgba(0, 240, 255, 0.1)",
    borderColor: "rgba(0, 240, 255, 0.3)",
    borderWidth: 1
  },
  fleetBadgeText: {
    color: "#00F0FF",
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  brandHeroWrap: {
    marginBottom: 24
  },
  heroPreTitle: {
    color: "#EF4444",
    fontSize: 11.5,
    fontWeight: "900",
    letterSpacing: 1.6,
    marginBottom: 6
  },
  heroTitle: {
    fontSize: 34,
    fontWeight: "900",
    color: "#FFFFFF",
    lineHeight: 42,
    letterSpacing: -0.6
  },
  heroTitleGradient: {
    color: "#00F0FF"
  },
  heroSubtitle: {
    fontSize: 14,
    color: "#94A3B8",
    lineHeight: 22,
    marginTop: 12
  },
  pillarsGrid: {
    flexDirection: "column",
    gap: 12,
    marginBottom: 24
  },
  pillarCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: 14,
    backgroundColor: "rgba(18, 25, 41, 0.65)",
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1
  },
  pillarIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  pillarTextCol: {
    flex: 1
  },
  pillarHeading: {
    color: "#F8FAFC",
    fontSize: 13.5,
    fontWeight: "800"
  },
  pillarDesc: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 2
  },
  metricsBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 14,
    backgroundColor: "rgba(14, 20, 34, 0.8)",
    borderColor: "rgba(255, 255, 255, 0.07)",
    borderWidth: 1
  },
  metricItem: {
    alignItems: "center"
  },
  metricValue: {
    fontSize: 19,
    fontWeight: "900"
  },
  metricLabel: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "600",
    marginTop: 2
  },
  metricDivider: {
    width: 1,
    height: 24,
    backgroundColor: "rgba(255, 255, 255, 0.1)"
  },
  // Right Column: Neon Glass Login Card
  rightCol: {
    width: "100%"
  },
  rightColDesktop: {
    flex: 0.9,
    maxWidth: 460
  },
  glassCard: {
    borderRadius: 24,
    backgroundColor: "rgba(15, 22, 38, 0.88)",
    borderColor: "rgba(255, 255, 255, 0.12)",
    borderWidth: 1,
    padding: 26,
    position: "relative",
    overflow: "hidden",
    ...Platform.select({
      web: {
        boxShadow: "0 24px 60px rgba(0, 0, 0, 0.6), 0 0 30px rgba(239, 68, 68, 0.15)",
        backdropFilter: "blur(20px)"
      },
      default: {
        elevation: 8
      }
    })
  },
  cardNeonHeaderLine: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: "#EF4444",
    ...Platform.select({
      web: { boxShadow: "0 0 10px #EF4444" }
    })
  },
  cardHeader: {
    marginBottom: 20,
    marginTop: 4
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  cardTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.3
  },
  cardSub: {
    color: "#64748B",
    fontSize: 12.5,
    marginTop: 3
  },
  sslBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderColor: "rgba(16, 185, 129, 0.3)",
    borderWidth: 1
  },
  sslBadgeText: {
    color: "#10B981",
    fontSize: 10,
    fontWeight: "800"
  },
  // Form
  formContainer: {
    gap: 16
  },
  inputGroup: {
    gap: 6
  },
  inputLabel: {
    color: "#94A3B8",
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0B1120",
    borderColor: "rgba(255, 255, 255, 0.12)",
    borderWidth: 1,
    borderRadius: 25,
    paddingHorizontal: 18,
    height: 50,
    overflow: "hidden"
  },
  inputBoxFocused: {
    borderColor: "#EF4444",
    backgroundColor: "rgba(18, 25, 42, 0.95)",
    ...Platform.select({
      web: { boxShadow: "0 0 14px rgba(239, 68, 68, 0.35)" }
    })
  },
  inputIcon: {
    marginRight: 10
  },
  textInput: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 14,
    height: "100%",
    ...Platform.select({
      web: { outlineStyle: "none" as any }
    })
  },
  submitButton: {
    height: 52,
    borderRadius: 26,
    backgroundColor: "#DC2626",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
    ...Platform.select({
      web: {
        backgroundImage: "linear-gradient(135deg, #EF4444 0%, #DC2626 100%)",
        boxShadow: "0 6px 20px rgba(239, 68, 68, 0.45)"
      },
      default: {
        elevation: 4
      }
    })
  },
  submitButtonDisabled: {
    opacity: 0.7
  },
  submitContentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  submitLoadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 14.5,
    fontWeight: "800",
    letterSpacing: 0.2
  },
  securitySeal: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.08)"
  },
  securitySealText: {
    color: "#64748B",
    fontSize: 11,
    fontWeight: "600"
  },
  footerText: {
    textAlign: "center",
    color: "#475569",
    fontSize: 11,
    marginTop: 28,
    fontWeight: "600"
  },
  splashOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999
  }
});
