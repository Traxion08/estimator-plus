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
import { Ionicons } from "@expo/vector-icons";
import { customAlert } from "../lib/CustomAlert";
import { authenticate } from "../data/store";
import { BrandLogo } from "../lib/BrandLogo";
import { PasswordEye } from "../lib/PasswordEye";
import { useTheme } from "../lib/Theme";

type StaffRole = "super_admin" | "sales_rep" | "manager";

export default function Login() {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 920;
  const isTablet = width >= 640;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [activeRole, setActiveRole] = useState<StaffRole | null>("super_admin");
  const [focusedInput, setFocusedInput] = useState<"email" | "password" | null>(null);

  // Animations
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const enterFade = useRef(new Animated.Value(0)).current;
  const enterSlide = useRef(new Animated.Value(24)).current;
  const isNative = Platform.OS !== "web";

  useEffect(() => {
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

    // Ambient background neon breathing loop
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 3200,
          useNativeDriver: isNative
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 3200,
          useNativeDriver: isNative
        })
      ])
    ).start();

    // Default fill super admin for effortless quick access
    setEmail("admin@autobahn.local");
    setPassword("admin@123");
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
    try {
      const user = await authenticate(email, password);
      setBusy(false);
      if (!user) {
        customAlert(
          "Authentication Failed",
          "Invalid email or password. Please verify your credentials or select a quick staff demo profile below.",
          undefined,
          "error"
        );
        return;
      }
      router.replace("/");
    } catch {
      setBusy(false);
      customAlert(
        "Connection Error",
        "Unable to sign in. Please verify your internet connection and try again.",
        undefined,
        "error"
      );
    }
  };

  const handleRoleSelect = (role: StaffRole) => {
    setActiveRole(role);
    if (role === "super_admin") {
      setEmail("admin@autobahn.local");
      setPassword("admin@123");
    } else if (role === "manager") {
      setEmail("manager@accessory.local");
      setPassword("manager123");
    } else {
      setEmail("rahul.sharma@autobahn.local");
      setPassword("sales123");
    }
  };

  // Interpolated neon orb opacities
  const neonGlow1 = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0.75]
  });

  const neonGlow2 = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.4, 0.8]
  });

  return (
    <View style={styles.page}>
      <StatusBar style="light" />

      {/* 1. TOP NEON GRADIENT RIBBON (Crimson -> Electric Violet -> Cyber Cyan) */}
      <View style={styles.topNeonRibbonContainer}>
        <View style={styles.topNeonGrad1} />
        <View style={styles.topNeonGrad2} />
        <View style={styles.topNeonGrad3} />
        <View style={styles.topNeonGrad4} />
      </View>

      {/* 2. BACKGROUND AMBIENT NEON GLOW ORBS */}
      <Animated.View style={[styles.ambientOrbTopLeft, { opacity: neonGlow1 }]} pointerEvents="none" />
      <Animated.View style={[styles.ambientOrbBottomRight, { opacity: neonGlow2 }]} pointerEvents="none" />
      <View style={styles.ambientGridOverlay} pointerEvents="none" />

      {/* 3. SLEEK TOP BAR */}
      <View style={styles.topBar}>
        <Pressable onPress={() => router.replace("/")} style={styles.topBrandRow}>
          <BrandLogo compact lightMode={false} />
          <View style={styles.topBrandTextCol}>
            <Text style={styles.topBrandTitle}>AUTOESTIMATOR</Text>
            <Text style={styles.topBrandSub}>MAHINDRA</Text>
          </View>
        </Pressable>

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

          <Pressable
            onPress={() => router.replace("/estimate")}
            style={({ pressed }) => [
              styles.guestLink,
              pressed && { opacity: 0.8 }
            ]}
          >
            <Text style={styles.guestLinkText}>Open Estimator</Text>
            <Ionicons name="arrow-forward" size={13} color="#00F0FF" />
          </Pressable>
        </View>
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
            isDesktop && styles.mainLayoutDesktop,
            { opacity: enterFade, transform: [{ translateY: enterSlide }] }
          ]}
        >
          {/* LEFT COLUMN: Visual Showcase & Dealership Power Pillars */}
          <View style={[styles.leftCol, isDesktop && styles.leftColDesktop]}>
            {/* Live Operational Status Capsule */}
            <View style={styles.statusCapsuleRow}>
              <View style={styles.statusCapsule}>
                <View style={styles.pulseDotWrapper}>
                  <View style={styles.pulseDotPing} />
                  <View style={styles.pulseDotCenter} />
                </View>
                <Text style={styles.statusCapsuleText}>MAHINDRA HQ CLOUD CONNECTED</Text>
              </View>
              <View style={styles.fleetBadge}>
                <Ionicons name="car-sport" size={12} color="#00F0FF" />
                <Text style={styles.fleetBadgeText}>2026 FLEET</Text>
              </View>
            </View>

            {/* Hero Brand Title */}
            <View style={styles.brandHeroWrap}>
              <Text style={styles.heroPreTitle}>ENTERPRISE SHOWROOM SUITE</Text>
              <Text style={styles.heroTitle}>
                Precision Estimator &{"\n"}
                <Text style={styles.heroTitleGradient}>Accessories Portal</Text>
              </Text>
              <Text style={styles.heroSubtitle}>
                Official dealer workstation for Autobahn Mahindra consultants. Instant quotations, multi-branch location tracking, and real-time inventory synchronization.
              </Text>
            </View>

            {/* High-Tech Interactive Key Pillars (Cards with Neon Badges) */}
            <View style={styles.pillarsGrid}>
              <View style={styles.pillarCard}>
                <View style={[styles.pillarIconBox, { borderColor: "rgba(0, 240, 255, 0.4)", backgroundColor: "rgba(0, 240, 255, 0.12)" }]}>
                  <Ionicons name="flash-outline" size={20} color="#00F0FF" />
                </View>
                <View style={styles.pillarTextCol}>
                  <Text style={styles.pillarHeading}>Instant Quotations</Text>
                  <Text style={styles.pillarDesc}>Generate branded PDF estimates with GST in seconds.</Text>
                </View>
              </View>

              <View style={styles.pillarCard}>
                <View style={[styles.pillarIconBox, { borderColor: "rgba(239, 68, 68, 0.4)", backgroundColor: "rgba(239, 68, 68, 0.12)" }]}>
                  <Ionicons name="shield-checkmark-outline" size={20} color="#EF4444" />
                </View>
                <View style={styles.pillarTextCol}>
                  <Text style={styles.pillarHeading}>100% Genuine Mahindra</Text>
                  <Text style={styles.pillarDesc}>Factory-backed warranty & authentic catalog pricing.</Text>
                </View>
              </View>

              <View style={styles.pillarCard}>
                <View style={[styles.pillarIconBox, { borderColor: "rgba(139, 92, 246, 0.4)", backgroundColor: "rgba(139, 92, 246, 0.12)" }]}>
                  <Ionicons name="location-outline" size={20} color="#A78BFA" />
                </View>
                <View style={styles.pillarTextCol}>
                  <Text style={styles.pillarHeading}>Multi-Branch Tracking</Text>
                  <Text style={styles.pillarDesc}>Central Flagship & West Premium Hub pipeline sync.</Text>
                </View>
              </View>
            </View>

            {/* Quick Metrics Bar */}
            <View style={styles.metricsBar}>
              <View style={styles.metricItem}>
                <Text style={[styles.metricValue, { color: "#EF4444" }]}>12+</Text>
                <Text style={styles.metricLabel}>Vehicle Models</Text>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metricItem}>
                <Text style={[styles.metricValue, { color: "#00F0FF" }]}>100%</Text>
                <Text style={styles.metricLabel}>Verified Fitment</Text>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metricItem}>
                <Text style={[styles.metricValue, { color: "#10B981" }]}>Live</Text>
                <Text style={styles.metricLabel}>Cloud Sync</Text>
              </View>
            </View>
          </View>

          {/* RIGHT COLUMN: Futuristic Neon Glass Login Card */}
          <View style={[styles.rightCol, isDesktop && styles.rightColDesktop]}>
            <View style={styles.glassCard}>
              {/* Card Top Neon Ambient Line */}
              <View style={styles.cardNeonHeaderLine} />

              <View style={styles.cardHeader}>
                <View style={styles.cardHeaderRow}>
                  <View>
                    <Text style={styles.cardTitle}>Staff Sign In</Text>
                    <Text style={styles.cardSub}>Dealership authentication required</Text>
                  </View>
                  <View style={styles.sslBadge}>
                    <Ionicons name="lock-closed" size={13} color="#10B981" />
                    <Text style={styles.sslBadgeText}>TLS 1.3</Text>
                  </View>
                </View>
              </View>

              {/* Role Selection Tabs */}
              <View style={styles.roleTabsWrap}>
                <Text style={styles.roleTabsLabel}>SELECT PROFILE TO QUICK-FILL:</Text>
                <View style={styles.roleTabsRow}>
                  <Pressable
                    style={[
                      styles.roleTab,
                      activeRole === "super_admin" && styles.roleTabActiveAdmin
                    ]}
                    onPress={() => handleRoleSelect("super_admin")}
                  >
                    <Ionicons
                      name="shield-checkmark"
                      size={13}
                      color={activeRole === "super_admin" ? "#EF4444" : "#94A3B8"}
                    />
                    <Text
                      style={[
                        styles.roleTabText,
                        activeRole === "super_admin" && styles.roleTabTextActiveAdmin
                      ]}
                    >
                      Super Admin
                    </Text>
                  </Pressable>

                  <Pressable
                    style={[
                      styles.roleTab,
                      activeRole === "manager" && styles.roleTabActiveManager
                    ]}
                    onPress={() => handleRoleSelect("manager")}
                  >
                    <Ionicons
                      name="business"
                      size={13}
                      color={activeRole === "manager" ? "#00F0FF" : "#94A3B8"}
                    />
                    <Text
                      style={[
                        styles.roleTabText,
                        activeRole === "manager" && styles.roleTabTextActiveManager
                      ]}
                    >
                      Manager
                    </Text>
                  </Pressable>

                  <Pressable
                    style={[
                      styles.roleTab,
                      activeRole === "sales_rep" && styles.roleTabActiveSales
                    ]}
                    onPress={() => handleRoleSelect("sales_rep")}
                  >
                    <Ionicons
                      name="calculator"
                      size={13}
                      color={activeRole === "sales_rep" ? "#F59E0B" : "#94A3B8"}
                    />
                    <Text
                      style={[
                        styles.roleTabText,
                        activeRole === "sales_rep" && styles.roleTabTextActiveSales
                      ]}
                    >
                      Consultant
                    </Text>
                  </Pressable>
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
                      placeholder="e.g. admin@autobahn.local"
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

              {/* Dealership Security Badge */}
              <View style={styles.securitySeal}>
                <Ionicons name="shield-checkmark" size={14} color="#10B981" />
                <Text style={styles.securitySealText}>
                  Authorised Autobahn Mahindra Gateway • 256-Bit Encrypted
                </Text>
              </View>
            </View>
          </View>
        </Animated.View>

        {/* Footer */}
        <Text style={styles.footerText}>
          Autoestimator Mahindra Accessories Suite • Production Enterprise Build
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: "#070B14",
    position: "relative"
  },
  // 1. Top Neon Gradient Ribbon
  topNeonRibbonContainer: {
    height: 4,
    width: "100%",
    flexDirection: "row",
    zIndex: 30
  },
  topNeonGrad1: {
    flex: 2,
    backgroundColor: "#EF4444",
    ...Platform.select({
      web: { boxShadow: "0 0 12px #EF4444" }
    })
  },
  topNeonGrad2: {
    flex: 1.5,
    backgroundColor: "#F43F5E"
  },
  topNeonGrad3: {
    flex: 2,
    backgroundColor: "#8B5CF6",
    ...Platform.select({
      web: { boxShadow: "0 0 12px #8B5CF6" }
    })
  },
  topNeonGrad4: {
    flex: 2.5,
    backgroundColor: "#00F0FF",
    ...Platform.select({
      web: { boxShadow: "0 0 14px #00F0FF" }
    })
  },
  // 2. Ambient Glow Orbs
  ambientOrbTopLeft: {
    position: "absolute",
    top: -120,
    left: -120,
    width: 380,
    height: 380,
    borderRadius: 190,
    backgroundColor: "rgba(220, 38, 38, 0.28)",
    ...Platform.select({
      web: { filter: "blur(90px)" }
    })
  },
  ambientOrbBottomRight: {
    position: "absolute",
    bottom: -100,
    right: -100,
    width: 420,
    height: 420,
    borderRadius: 210,
    backgroundColor: "rgba(0, 240, 255, 0.18)",
    ...Platform.select({
      web: { filter: "blur(110px)" }
    })
  },
  ambientGridOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.03,
    backgroundColor: "transparent"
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
    maxWidth: 1120,
    alignSelf: "center",
    flexDirection: "column",
    gap: 36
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
    gap: 10,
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
  // Role Tabs
  roleTabsWrap: {
    marginBottom: 20
  },
  roleTabsLabel: {
    color: "#64748B",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 8
  },
  roleTabsRow: {
    flexDirection: "row",
    gap: 8
  },
  roleTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: "rgba(24, 34, 56, 0.6)",
    borderColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1
  },
  roleTabActiveAdmin: {
    backgroundColor: "rgba(239, 68, 68, 0.18)",
    borderColor: "#EF4444",
    ...Platform.select({
      web: { boxShadow: "0 0 10px rgba(239, 68, 68, 0.35)" }
    })
  },
  roleTabActiveManager: {
    backgroundColor: "rgba(0, 240, 255, 0.16)",
    borderColor: "#00F0FF",
    ...Platform.select({
      web: { boxShadow: "0 0 10px rgba(0, 240, 255, 0.3)" }
    })
  },
  roleTabActiveSales: {
    backgroundColor: "rgba(245, 158, 11, 0.16)",
    borderColor: "#F59E0B",
    ...Platform.select({
      web: { boxShadow: "0 0 10px rgba(245, 158, 11, 0.3)" }
    })
  },
  roleTabText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#94A3B8"
  },
  roleTabTextActiveAdmin: {
    color: "#FFFFFF",
    fontWeight: "800"
  },
  roleTabTextActiveManager: {
    color: "#FFFFFF",
    fontWeight: "800"
  },
  roleTabTextActiveSales: {
    color: "#FFFFFF",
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
    backgroundColor: "rgba(9, 14, 25, 0.8)",
    borderColor: "rgba(255, 255, 255, 0.12)",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48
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
    height: "100%"
  },
  submitButton: {
    height: 50,
    borderRadius: 12,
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
  }
});
