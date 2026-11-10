import { useState } from "react";
import { router } from "expo-router";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  ScrollView,
  useWindowDimensions,
  ActivityIndicator
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { authenticate } from "../data/store";
import { BrandLogo } from "../lib/BrandLogo";
import { PasswordEye } from "../lib/PasswordEye";
import { useTheme } from "../lib/Theme";

export default function Login() {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const isTablet = width >= 640;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      Alert.alert("Input required", "Please enter both email and password.");
      return;
    }
    setBusy(true);
    try {
      const user = await authenticate(email, password);
      setBusy(false);
      if (!user) {
        Alert.alert(
          "Authentication failed",
          "Invalid email or password. Please check your credentials."
        );
        return;
      }
      router.replace("/");
    } catch {
      setBusy(false);
      Alert.alert("Error", "Unable to sign in. Please try again.");
    }
  };

  return (
    <View style={[styles.page, { backgroundColor: "#0A0F1D" }]}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.cardWrapper}>
          {/* Top Dealership Badge */}
          <View style={styles.badgeRow}>
            <View style={styles.dealerBadge}>
              <Ionicons name="shield-checkmark" size={14} color="#DC2626" />
              <Text style={styles.dealerBadgeText}>MAHINDRA AUTHORISED DEALERSHIP</Text>
            </View>
          </View>

          {/* Logo */}
          <View style={styles.logoWrap}>
            <BrandLogo size="lg" lightMode={false} />
          </View>

          <Text style={styles.title}>Accessory Estimator</Text>
          <Text style={styles.subtitle}>
            Official Quotation & Customer Enquiry Management System
          </Text>

          {/* Form Card */}
          <View style={styles.formCard}>
            {/* Email Input */}
            <Text style={styles.inputLabel}>Staff Login Email</Text>
            <View style={styles.inputBox}>
              <Ionicons name="mail-outline" size={18} color="#94A3B8" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="admin@autobahn.local"
                placeholderTextColor="#64748B"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            {/* Password Input */}
            <Text style={styles.inputLabel}>Password</Text>
            <View style={styles.inputBox}>
              <Ionicons name="lock-closed-outline" size={18} color="#94A3B8" style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { paddingRight: 44 }]}
                placeholder="Enter password"
                placeholderTextColor="#64748B"
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
              />
              <PasswordEye
                enabled={password.length > 0}
                visible={showPassword}
                onPress={() => setShowPassword(v => !v)}
                color="#94A3B8"
              />
            </View>

            {/* Sign In Button */}
            <Pressable
              style={({ pressed }) => [
                styles.submitBtn,
                pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] }
              ]}
              disabled={busy}
              onPress={submit}
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Text style={styles.submitBtnText}>Sign In to Workspace</Text>
                  <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                </>
              )}
            </Pressable>
            {/* Download Mobile App Link */}
            <Pressable
              style={styles.downloadAppRow}
              onPress={() => router.push("/download")}
            >
              <Ionicons name="logo-android" size={16} color="#10B981" />
              <Text style={styles.downloadAppText}>
                Need the mobile app? Download Android APK
              </Text>
              <Ionicons name="chevron-forward" size={14} color="#94A3B8" />
            </Pressable>
          </View>

          {/* Footer */}
          <Text style={styles.footerText}>
            Autobahn Mahindra Genuine Accessories Portal • Enterprise Edition
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    paddingVertical: 40
  },
  cardWrapper: {
    width: "100%",
    maxWidth: 480,
    alignItems: "center"
  },
  badgeRow: {
    marginBottom: 16
  },
  dealerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#1E293B",
    borderColor: "#334155",
    borderWidth: 1,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20
  },
  dealerBadgeText: {
    color: "#CBD5E1",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1
  },
  logoWrap: {
    marginBottom: 8,
    alignItems: "center"
  },
  title: {
    fontSize: 26,
    fontWeight: "900",
    color: "#F8FAFC",
    letterSpacing: -0.5,
    textAlign: "center"
  },
  subtitle: {
    fontSize: 13,
    color: "#94A3B8",
    textAlign: "center",
    marginTop: 6,
    marginBottom: 24,
    maxWidth: 360,
    lineHeight: 18
  },
  formCard: {
    width: "100%",
    backgroundColor: "#131A29",
    borderColor: "#243046",
    borderWidth: 1,
    borderRadius: 20,
    padding: 24,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#CBD5E1",
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 0.5
  },
  inputBox: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0A0F1D",
    borderColor: "#283548",
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 16
  },
  inputIcon: {
    paddingLeft: 14
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    color: "#F8FAFC",
    fontSize: 15
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#DC2626",
    paddingVertical: 15,
    borderRadius: 12,
    marginTop: 4,
    shadowColor: "#DC2626",
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4
  },
  submitBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.3
  },
  downloadAppRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 18,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: "rgba(16, 185, 129, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.25)"
  },
  downloadAppText: {
    color: "#CBD5E1",
    fontSize: 12,
    fontWeight: "700"
  },
  footerText: {
    fontSize: 11,
    color: "#475569",
    marginTop: 24,
    textAlign: "center"
  }
});
