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
import { IntroBackdrop } from "../lib/IntroBackdrop";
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
  const enterFade = useRef(new Animated.Value(0)).current;
  const enterSlide = useRef(new Animated.Value(20)).current;
  const enterScale = useRef(new Animated.Value(0.94)).current;
  const isNative = Platform.OS !== "web";

  useEffect(() => {
    // Fix Chrome/WebView autofill bright white background inside transparent frosted inputs
    if (Platform.OS === "web" && typeof document !== "undefined") {
      if (!document.getElementById("autobahn-autofill-fix")) {
        const styleEl = document.createElement("style");
        styleEl.id = "autobahn-autofill-fix";
        styleEl.textContent = `
          input:-webkit-autofill,
          input:-webkit-autofill:hover,
          input:-webkit-autofill:focus {
            -webkit-box-shadow: 0 0 0 1000px #1C1C20 inset !important;
            -webkit-text-fill-color: #FFFFFF !important;
            caret-color: #FFFFFF !important;
            transition: background-color 5000s ease-in-out 0s;
          }
        `;
        document.head.appendChild(styleEl);
      }
    }

    // Pop in the translucent Sign In modal smoothly as the full-page intro settles
    Animated.parallel([
      Animated.timing(enterFade, {
        toValue: 1,
        duration: 420,
        delay: 480,
        useNativeDriver: isNative
      }),
      Animated.spring(enterSlide, {
        toValue: 0,
        friction: 8,
        tension: 65,
        delay: 480,
        useNativeDriver: isNative
      }),
      Animated.spring(enterScale, {
        toValue: 1,
        friction: 8,
        tension: 65,
        delay: 480,
        useNativeDriver: isNative
      })
    ]).start();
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

  const isDark = mode === "dark";

  return (
    <View style={[styles.page, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? "light" : "dark"} />

      {/* Full-page expanding crimson & charcoal intro animation settling into #121215 */}
      {isDark && <IntroBackdrop />}

      {/* 2. CENTERED FROSTED GLASS MODAL */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={[
            styles.mainLayout,
            {
              opacity: enterFade,
              transform: [{ translateY: enterSlide }, { scale: enterScale }]
            }
          ]}
        >
          <View
            style={[
              styles.glassCard,
              {
                backgroundColor: isDark ? "rgba(24, 24, 29, 0.86)" : colors.surface,
                borderColor: colors.border
              }
            ]}
          >
            {/* Top Row: Segmented Pill Switcher + Brand Badge */}
            <View style={styles.modalTopRow}>
              <View
                style={[
                  styles.segmentedPill,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.border
                  }
                ]}
              >
                <View style={[styles.segmentedTabActive, { backgroundColor: colors.primary }]}>
                  <Text style={styles.segmentedTabActiveText}>Sign in</Text>
                </View>
                {Platform.OS === "web" && (
                  <Pressable
                    onPress={() => router.push("/download")}
                    style={({ pressed }) => [
                      styles.segmentedTabInactive,
                      pressed && { opacity: 0.75 }
                    ]}
                    accessibilityLabel="Download Android App APK"
                  >
                    <Text style={[styles.segmentedTabInactiveText, { color: colors.muted }]}>
                      Android APK
                    </Text>
                  </Pressable>
                )}
              </View>

              <View
                style={[
                  styles.topCircleBadge,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }
                ]}
              >
                <BrandLogo variant="car" compact size="sm" />
              </View>
            </View>

            {/* Modal Heading */}
            <Text style={[styles.cardTitle, { color: colors.ink }]}>Sign in to workspace</Text>

            {/* Form Inputs (Placeholder-inside-input style) */}
            <View style={styles.formContainer}>
              <View
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: focusedInput === "email" ? colors.primary : colors.border
                  }
                ]}
              >
                <Ionicons
                  name="mail-outline"
                  size={16}
                  color={focusedInput === "email" ? colors.primary : colors.muted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={[styles.textInput, { color: colors.ink }]}
                  placeholder="Enter your dealership email"
                  placeholderTextColor={colors.mutedLight}
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  onFocus={() => setFocusedInput("email")}
                  onBlur={() => setFocusedInput(null)}
                />
              </View>

              <View
                style={[
                  styles.inputBox,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: focusedInput === "password" ? colors.primary : colors.border
                  }
                ]}
              >
                <Ionicons
                  name="lock-closed-outline"
                  size={16}
                  color={focusedInput === "password" ? colors.primary : colors.muted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={[styles.textInput, { color: colors.ink, paddingRight: 40 }]}
                  placeholder="Enter your password"
                  placeholderTextColor={colors.mutedLight}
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
                  color={colors.muted}
                />
              </View>

              {/* Mahindra Red Primary CTA matching Home Page */}
              <Pressable
                style={({ pressed }) => [
                  styles.submitButton,
                  { backgroundColor: colors.primary },
                  busy && styles.submitButtonDisabled,
                  pressed && { opacity: 0.92, transform: [{ scale: 0.99 }] }
                ]}
                disabled={busy}
                onPress={submit}
              >
                {busy ? (
                  <View style={styles.submitLoadingRow}>
                    <ActivityIndicator color="#FFFFFF" size="small" />
                    <Text style={styles.submitButtonText}>Signing in...</Text>
                  </View>
                ) : (
                  <Text style={styles.submitButtonText}>Sign in</Text>
                )}
              </Pressable>
            </View>

            {/* Subtle Divider */}
            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              <Text style={[styles.dividerText, { color: colors.muted }]}>AUTOBAHN MAHINDRA</Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            </View>

            {/* Micro-Footer */}
            <Text style={[styles.modalFooterCaption, { color: colors.muted }]}>
              Authorised dealership staff access • Autoestimator
            </Text>
          </View>
        </Animated.View>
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
    backgroundColor: "#121215",
    position: "relative",
    overflow: "hidden"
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
    width: "100%",
    maxWidth: 400,
    alignSelf: "center",
    borderRadius: 24,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderColor: "rgba(255, 255, 255, 0.14)",
    borderWidth: 1,
    padding: 26,
    position: "relative",
    overflow: "hidden",
    ...Platform.select({
      web: {
        boxShadow: "0 24px 64px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.16)",
        backdropFilter: "blur(24px)"
      },
      default: {
        elevation: 8
      }
    })
  },
  modalTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 22
  },
  segmentedPill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(9, 9, 11, 0.65)",
    borderRadius: 999,
    padding: 3,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)"
  },
  segmentedTabActive: {
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.14)"
  },
  segmentedTabActiveText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600"
  },
  segmentedTabInactive: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 999
  },
  segmentedTabInactiveText: {
    color: "#A1A1AA",
    fontSize: 12,
    fontWeight: "500"
  },
  topCircleBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    alignItems: "center",
    justifyContent: "center"
  },
  cardTitle: {
    color: "#FFFFFF",
    fontSize: 21,
    fontWeight: "700",
    letterSpacing: -0.3,
    marginBottom: 18
  },
  // Form
  formContainer: {
    gap: 12
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderColor: "rgba(255, 255, 255, 0.10)",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 46,
    overflow: "hidden"
  },
  inputBoxFocused: {
    borderColor: "rgba(255, 255, 255, 0.42)",
    backgroundColor: "rgba(255, 255, 255, 0.09)",
    ...Platform.select({
      web: {
        boxShadow: "0 0 0 1px rgba(255, 255, 255, 0.18), 0 4px 16px rgba(255, 255, 255, 0.08)"
      }
    })
  },
  inputIcon: {
    marginRight: 10
  },
  textInput: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 13.5,
    height: "100%",
    ...Platform.select({
      web: { outlineStyle: "none" as any }
    })
  },
  submitButton: {
    height: 46,
    borderRadius: 10,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
    ...Platform.select({
      web: {
        boxShadow: "0 6px 20px rgba(239, 68, 68, 0.35)",
        cursor: "pointer" as any
      },
      default: {
        elevation: 4
      }
    })
  },
  submitButtonDisabled: {
    opacity: 0.7
  },
  submitLoadingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: -0.1
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 20,
    marginBottom: 14
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(255, 255, 255, 0.10)"
  },
  dividerText: {
    color: "#71717A",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1
  },
  modalFooterCaption: {
    textAlign: "center",
    color: "#71717A",
    fontSize: 11.5,
    fontWeight: "500"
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
