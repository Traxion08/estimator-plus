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
  Animated
} from "react-native";
import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { customAlert } from "../lib/CustomAlert";
import { authenticate } from "../data/store";
import { BrandLogo } from "../lib/BrandLogo";
import { PasswordEye } from "../lib/PasswordEye";
import { LoadingScreen } from "../lib/LoadingScreen";
import { useTheme } from "../lib/Theme";

const LOGIN_TOKENS = {
  light: {
    bg: "#FFFFFF",
    bgSubtle: "#F5F8FF",
    surface: "#FFFFFF",
    surface2: "#EEF3FF",
    border: "#DCE4F2",
    borderStrong: "#B9C7E3",
    text: "#0F172A",
    textMuted: "#475569",
    textFaint: "#94A3B8",
    primary: "#2563EB",
    primaryHover: "#1D4ED8",
    primarySoft: "#DBEAFE",
    onPrimary: "#FFFFFF",
    ring: "rgba(37, 99, 235, 0.35)",
    shadow: "0 1px 2px rgba(15, 23, 42, 0.06), 0 4px 12px rgba(15, 23, 42, 0.06)"
  },
  dark: {
    bg: "#0A0A0B",
    bgSubtle: "#111113",
    surface: "#141416",
    surface2: "#1C1C1F",
    border: "#2A2A2E",
    borderStrong: "#3A3A40",
    text: "#F5F5F5",
    textMuted: "#A1A1AA",
    textFaint: "#6B6B73",
    primary: "#E11D2E",
    primaryHover: "#F43F4E",
    primarySoft: "#2A0E11",
    onPrimary: "#FFFFFF",
    ring: "rgba(225, 29, 46, 0.45)",
    shadow: "0 1px 2px rgba(0, 0, 0, 0.5), 0 8px 24px rgba(0, 0, 0, 0.4)"
  }
} as const;

export default function Login() {
  const { mode, toggle } = useTheme();
  const t = mode === "dark" ? LOGIN_TOKENS.dark : LOGIN_TOKENS.light;
  const isDark = mode === "dark";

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

  const webSmoothTransition = Platform.OS === "web"
    ? ({ transition: "background-color 0.2s, color 0.2s, border-color 0.2s" } as any)
    : undefined;

  return (
    <View style={[styles.page, { backgroundColor: t.bg }, webSmoothTransition]}>
      <StatusBar style={isDark ? "light" : "dark"} />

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
              transform: [{ translateY: enterSlide }]
            }
          ]}
        >
          <View
            style={[
              styles.card,
              {
                backgroundColor: t.surface,
                borderColor: t.border
              },
              Platform.OS === "web" && ({ boxShadow: t.shadow } as any),
              webSmoothTransition
            ]}
          >
            {/* Top Row: Segmented Nav + Theme Toggle */}
            <View style={styles.modalTopRow}>
              <View
                style={[
                  styles.segmentedPill,
                  {
                    backgroundColor: t.bgSubtle,
                    borderColor: t.border
                  },
                  webSmoothTransition
                ]}
              >
                <View style={[styles.segmentedTabActive, { backgroundColor: t.primarySoft }]}>
                  <Text style={[styles.segmentedTabActiveText, { color: t.primary }]}>
                    Sign in
                  </Text>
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
                    <Text style={[styles.segmentedTabInactiveText, { color: t.textMuted }]}>
                      Android APK
                    </Text>
                  </Pressable>
                )}
              </View>

              <View style={styles.topRightActions}>
                <Pressable
                  onPress={toggle}
                  style={({ pressed }) => [
                    styles.iconCircleBtn,
                    {
                      backgroundColor: t.bgSubtle,
                      borderColor: t.borderStrong
                    },
                    pressed && { opacity: 0.75 },
                    webSmoothTransition
                  ]}
                  accessibilityLabel={`Switch to ${isDark ? "light" : "dark"} mode`}
                >
                  <Ionicons
                    name={isDark ? "sunny-outline" : "moon-outline"}
                    size={16}
                    color={t.text}
                  />
                </Pressable>
                <View
                  style={[
                    styles.iconCircleBtn,
                    { backgroundColor: t.bgSubtle, borderColor: t.border },
                    webSmoothTransition
                  ]}
                >
                  <BrandLogo variant="car" compact size="sm" />
                </View>
              </View>
            </View>

            {/* Heading */}
            <Text style={[styles.cardTitle, { color: t.text }]}>Sign in to workspace</Text>
            <Text style={[styles.cardSub, { color: t.textMuted }]}>
              Enter your dealership credentials to continue.
            </Text>

            {/* Form Inputs */}
            <View style={styles.formContainer}>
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
                  size={16}
                  color={focusedInput === "email" ? t.primary : t.textMuted}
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
                  size={16}
                  color={focusedInput === "password" ? t.primary : t.textMuted}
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

              {/* Primary CTA */}
              <Pressable
                onHoverIn={() => setBtnHovered(true)}
                onHoverOut={() => setBtnHovered(false)}
                style={({ pressed }) => [
                  styles.submitButton,
                  {
                    backgroundColor: btnHovered || pressed ? t.primaryHover : t.primary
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
              <Text style={[styles.dividerText, { color: t.textFaint }]}>
                AUTOBAHN MAHINDRA
              </Text>
              <View style={[styles.dividerLine, { backgroundColor: t.border }]} />
            </View>

            <Text style={[styles.modalFooterCaption, { color: t.textMuted }]}>
              Authorised dealership staff access • Autoestimator
            </Text>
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
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    ...Platform.select({
      default: {
        elevation: 4
      }
    })
  },
  modalTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
    paddingVertical: 6,
    paddingHorizontal: 14
  },
  segmentedTabActiveText: {
    fontSize: 12.5,
    fontWeight: "700"
  },
  segmentedTabInactive: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 999
  },
  segmentedTabInactiveText: {
    fontSize: 12.5,
    fontWeight: "600"
  },
  topRightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  iconCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  cardTitle: {
    fontSize: 21,
    fontWeight: "800",
    letterSpacing: -0.3,
    marginBottom: 4
  },
  cardSub: {
    fontSize: 13,
    marginBottom: 18
  },
  formContainer: {
    gap: 12
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 46,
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
    height: 46,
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
    fontSize: 14.5,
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
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1
  },
  modalFooterCaption: {
    textAlign: "center",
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
