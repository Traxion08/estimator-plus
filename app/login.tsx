import React, { useState, useEffect, useRef } from "react";
import { router } from "expo-router";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
  Animated,
  useWindowDimensions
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
  const { colors, mode, toggle } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isTablet = width >= 640;
  const isWide = width >= 900;

  const t = {
    bg: colors.background,
    bgSubtle: colors.backgroundSecondary,
    surface: colors.surface,
    surface2: colors.surfaceSubtle,
    border: colors.border,
    borderStrong: colors.borderStrong,
    text: colors.ink,
    textMuted: colors.inkSecondary,
    textFaint: colors.muted,
    primary: colors.primary,
    primaryBtn: colors.primaryDark,
    primaryHover: "#A84A28",
    primarySoft: colors.softPrimary,
    onPrimary: "#FFFFFF",
    ring: "rgba(217, 107, 67, 0.42)",
    shadow:
      mode === "dark"
        ? "0 2px 6px rgba(0, 0, 0, 0.45), 0 18px 40px rgba(0, 0, 0, 0.4)"
        : "0 2px 6px rgba(15, 23, 42, 0.06), 0 18px 40px rgba(15, 23, 42, 0.08)"
  };

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [authenticatingSplash, setAuthenticatingSplash] = useState(false);
  const [focusedInput, setFocusedInput] = useState<"email" | "password" | null>(null);
  const [btnHovered, setBtnHovered] = useState(false);

  const enterFade = useRef(new Animated.Value(0)).current;
  const enterSlide = useRef(new Animated.Value(16)).current;
  const isNative = Platform.OS !== "web";

  useEffect(() => {
    Animated.parallel([
      Animated.timing(enterFade, {
        toValue: 1,
        duration: 320,
        useNativeDriver: isNative
      }),
      Animated.spring(enterSlide, {
        toValue: 0,
        friction: 9,
        tension: 70,
        useNativeDriver: isNative
      })
    ]).start();
  }, [enterFade, enterSlide, isNative]);

  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      let styleEl = document.getElementById("autobahn-autofill-fix") as HTMLStyleElement | null;
      if (!styleEl) {
        styleEl = document.createElement("style");
        styleEl.id = "autobahn-autofill-fix";
        document.head.appendChild(styleEl);
      }
      styleEl.textContent = `
        input:-webkit-autofill,
        input:-webkit-autofill:hover,
        input:-webkit-autofill:focus {
          -webkit-box-shadow: 0 0 0 1000px ${t.surface2} inset !important;
          -webkit-text-fill-color: ${t.text} !important;
          caret-color: ${t.text} !important;
          transition: background-color 5000s ease-in-out 0s;
        }
      `;
    }
  }, [t.surface2, t.text]);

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
      router.replace(
        user.role === "hod"
          ? "/hod"
          : user.role === "qc"
          ? "/qc"
          : user.role === "store_incharge"
          ? "/store-incharge"
          : "/"
      );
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

  const webSmoothTransition = Platform.OS === "web"
    ? ({ transition: "background-color 0.2s, color 0.2s, border-color 0.2s" } as any)
    : undefined;

  return (
    <View style={[styles.page, { backgroundColor: t.bg }, webSmoothTransition]}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(32, insets.top + 16),
            paddingBottom: Math.max(32, insets.bottom + 16),
            paddingLeft: Math.max(20, insets.left + 12),
            paddingRight: Math.max(20, insets.right + 12)
          }
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={[
            styles.mainLayout,
            isTablet && { maxWidth: 460 },
            isWide && { maxWidth: 920 },
            {
              opacity: enterFade,
              transform: [{ translateY: enterSlide }]
            }
          ]}
        >
          <View
            style={[
              styles.card,
              isWide && styles.cardSplit,
              {
                backgroundColor: t.surface,
                borderColor: t.border
              },
              Platform.OS === "web" && ({ boxShadow: t.shadow } as any),
              webSmoothTransition
            ]}
          >
            {/* Left Branded Dealership Panel on Landscape Tablets / Desktop */}
            {isWide && (
              <View style={[styles.brandPanel, { borderRightColor: t.border }]}>
                <View style={styles.brandPanelBadge}>
                  <Ionicons name="shield-checkmark" size={13} color={t.primary} />
                  <Text style={styles.brandPanelBadgeText}>MAHINDRA AUTHORISED DEALERSHIP</Text>
                </View>

                <View style={styles.brandPanelLogoWrap}>
                  <BrandLogo size="lg" lightMode={false} />
                </View>

                <Text style={styles.brandPanelTitle}>
                  Accessory Estimator &amp; CRM Suite
                </Text>
              </View>
            )}

            {/* Right / Main Form Panel */}
            <View style={[styles.formPanel, isWide && styles.formPanelSplit]}>
              {/* Top Row: Segmented Nav + Theme Toggle */}
              <View style={styles.modalTopRow}>
                <View
                  accessibilityRole="tablist"
                  style={[
                    styles.segmentedPill,
                    {
                      backgroundColor: t.bgSubtle,
                      borderColor: t.border
                    },
                    webSmoothTransition
                  ]}
                >
                  <View
                    accessibilityRole="tab"
                    accessibilityState={{ selected: true }}
                    style={[styles.segmentedTabActive, { backgroundColor: t.primarySoft }]}
                  >
                    <Text style={[styles.segmentedTabActiveText, { color: t.primary }]}>
                      Sign in
                    </Text>
                  </View>
                  {Platform.OS === "web" && (
                    <Pressable
                      accessibilityRole="tab"
                      accessibilityState={{ selected: false }}
                      onPress={() => router.push("/download")}
                      style={({ pressed }) => [
                        styles.segmentedTabInactive,
                        pressed && { opacity: 0.75, backgroundColor: t.surface2 }
                      ]}
                      accessibilityLabel="Download Android App APK"
                    >
                      <Text style={[styles.segmentedTabInactiveText, { color: t.textMuted }]}>
                        Android APK
                      </Text>
                    </Pressable>
                  )}
                </View>

                <View style={styles.topRightActions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Switch to ${mode === "dark" ? "light" : "dark"} mode`}
                    onPress={toggle}
                    style={({ pressed }) => [
                      styles.iconCircleBtn,
                      { backgroundColor: t.bgSubtle, borderColor: t.border },
                      pressed && { opacity: 0.75 }
                    ]}
                    hitSlop={6}
                  >
                    <Ionicons
                      name={mode === "dark" ? "sunny-outline" : "moon-outline"}
                      size={17}
                      color={mode === "dark" ? "#F59E0B" : t.text}
                    />
                  </Pressable>
                  {!isWide && (
                    <View
                      style={[
                        styles.brandMarkChip,
                        { backgroundColor: "#18181D", borderColor: t.border }
                      ]}
                    >
                      <BrandLogo variant="car" compact size="sm" />
                    </View>
                  )}
                </View>
              </View>

              {/* Heading */}
              <Text style={[styles.cardTitle, { color: t.text }]}>Sign in to workspace</Text>
              <Text style={[styles.cardSub, { color: t.textFaint }]}>
                Enter your dealership credentials to continue.
              </Text>

              {/* Form Inputs with Persistent Labels */}
              <View style={styles.formContainer}>
                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: t.textMuted }]}>Email Address</Text>
                  <View
                    style={[
                      styles.inputBox,
                      {
                        backgroundColor: t.surface2,
                        borderColor: focusedInput === "email" ? t.primary : t.border
                      },
                      focusedInput === "email" &&
                        Platform.OS === "web" &&
                        ({ outline: `3px solid ${t.ring}` } as any),
                      webSmoothTransition
                    ]}
                  >
                    <Ionicons
                      name="mail-outline"
                      size={17}
                      color={focusedInput === "email" ? t.primary : t.textFaint}
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={[styles.textInput, { color: t.text }]}
                      placeholder="Enter your dealership email"
                      placeholderTextColor={t.textFaint}
                      value={email}
                      onChangeText={setEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      onFocus={() => setFocusedInput("email")}
                      onBlur={() => setFocusedInput(null)}
                    />
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: t.textMuted }]}>Password</Text>
                  <View
                    style={[
                      styles.inputBox,
                      {
                        backgroundColor: t.surface2,
                        borderColor: focusedInput === "password" ? t.primary : t.border
                      },
                      focusedInput === "password" &&
                        Platform.OS === "web" &&
                        ({ outline: `3px solid ${t.ring}` } as any),
                      webSmoothTransition
                    ]}
                  >
                    <Ionicons
                      name="lock-closed-outline"
                      size={17}
                      color={focusedInput === "password" ? t.primary : t.textFaint}
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={[styles.textInput, { color: t.text, paddingRight: 40 }]}
                      placeholder="Enter your password"
                      placeholderTextColor={t.textFaint}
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
                      color={t.textMuted}
                    />
                  </View>
                </View>

                {/* Primary CTA */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Sign in"
                  onHoverIn={() => setBtnHovered(true)}
                  onHoverOut={() => setBtnHovered(false)}
                  style={({ pressed }) => [
                    styles.submitButton,
                    {
                      backgroundColor: btnHovered || pressed ? t.primaryHover : t.primaryBtn
                    },
                    busy && styles.submitButtonDisabled,
                    webSmoothTransition
                  ]}
                  disabled={busy}
                  onPress={submit}
                >
                  {busy ? (
                    <View style={styles.submitLoadingRow}>
                      <ActivityIndicator color={t.onPrimary} size="small" />
                      <Text style={[styles.submitButtonText, { color: t.onPrimary }]}>
                        Signing in...
                      </Text>
                    </View>
                  ) : (
                    <Text style={[styles.submitButtonText, { color: t.onPrimary }]}>
                      Sign in
                    </Text>
                  )}
                </Pressable>
              </View>

              {/* Divider */}
              <View style={styles.dividerRow}>
                <View style={[styles.dividerLine, { backgroundColor: t.border }]} />
                <Text style={[styles.dividerText, { color: t.textMuted }]}>
                  AUTOBAHN MAHINDRA
                </Text>
                <View style={[styles.dividerLine, { backgroundColor: t.border }]} />
              </View>

              <Text style={[styles.modalFooterCaption, { color: t.textMuted }]}>
                Authorised dealership staff access • Autoestimator
              </Text>
            </View>
          </View>
        </Animated.View>
      </ScrollView>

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
    position: "relative"
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    paddingVertical: 32
  },
  mainLayout: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center"
  },
  card: {
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
    ...Platform.select({
      default: {
        elevation: 4
      }
    })
  },
  cardSplit: {
    flexDirection: "row",
    alignItems: "stretch"
  },
  brandPanel: {
    flex: 1.05,
    backgroundColor: "#18181D",
    padding: 32,
    borderRightWidth: 1,
    justifyContent: "center",
    gap: 14
  },
  brandPanelBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: "rgba(217, 107, 67, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(217, 107, 67, 0.35)"
  },
  brandPanelBadgeText: {
    color: "#F5D0B5",
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.9
  },
  brandPanelLogoWrap: {
    marginVertical: 4
  },
  brandPanelTitle: {
    color: "#FAFAFA",
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.3
  },
  brandPanelSub: {
    color: "#A1A1AA",
    fontSize: 13.5,
    lineHeight: 20
  },
  brandFeatureList: {
    gap: 10,
    marginTop: 6
  },
  brandFeatureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  brandFeatureIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "rgba(217, 107, 67, 0.14)",
    alignItems: "center",
    justifyContent: "center"
  },
  brandFeatureText: {
    flex: 1,
    color: "#D4D4D8",
    fontSize: 12.5,
    fontWeight: "500"
  },
  formPanel: {
    padding: 24
  },
  formPanelSplit: {
    flex: 1,
    padding: 32,
    justifyContent: "center"
  },
  modalTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 20
  },
  segmentedPill: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    padding: 3,
    borderWidth: 1
  },
  segmentedTabActive: {
    borderRadius: 999,
    minHeight: 38,
    paddingVertical: 8,
    paddingHorizontal: 14,
    justifyContent: "center",
    alignItems: "center"
  },
  segmentedTabActiveText: {
    fontSize: 13,
    fontWeight: "700"
  },
  segmentedTabInactive: {
    minHeight: 38,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    justifyContent: "center",
    alignItems: "center"
  },
  segmentedTabInactiveText: {
    fontSize: 13,
    fontWeight: "600"
  },
  topRightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  iconCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  brandMarkChip: {
    height: 36,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
    marginBottom: 4
  },
  cardSub: {
    fontSize: 13,
    marginBottom: 18
  },
  formContainer: {
    gap: 14
  },
  fieldGroup: {
    gap: 6
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: "700"
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 48,
    overflow: "hidden"
  },
  inputIcon: {
    marginRight: 10
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    height: "100%",
    ...Platform.select({
      web: { outlineStyle: "none" as any }
    })
  },
  submitButton: {
    height: 48,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
    ...Platform.select({
      web: {
        cursor: "pointer" as any
      },
      default: {
        elevation: 2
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
    fontSize: 15,
    fontWeight: "700"
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 20,
    marginBottom: 12
  },
  dividerLine: {
    flex: 1,
    height: 1
  },
  dividerText: {
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 1
  },
  modalFooterCaption: {
    textAlign: "center",
    fontSize: 12,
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
