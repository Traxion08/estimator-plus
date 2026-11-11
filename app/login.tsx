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
  ActivityIndicator,
  Platform
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { authenticate } from "../data/store";
import { BrandLogo } from "../lib/BrandLogo";
import { PasswordEye } from "../lib/PasswordEye";
import { useTheme } from "../lib/Theme";

export default function Login() {
  const { colors, mode, toggle } = useTheme();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 860;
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

  const handleQuickFill = (fillEmail: string, fillPass: string) => {
    setEmail(fillEmail);
    setPassword(fillPass);
  };

  return (
    <View style={[styles.page, { backgroundColor: "#0A0F1D" }]}>
      <StatusBar style="light" />

      {/* Top Simple Bar */}
      <View style={styles.topBar}>
        <Pressable onPress={() => router.replace("/")} style={styles.topBrandRow}>
          <BrandLogo compact lightMode={false} />
          <View style={styles.topBrandTextCol}>
            <Text style={styles.topBrandTitle}>AUTOBAHN</Text>
            <Text style={styles.topBrandSub}>MAHINDRA</Text>
          </View>
        </Pressable>

        <View style={styles.topActions}>
          <Pressable
            onPress={() => router.push("/download")}
            style={styles.topDownloadBtn}
            accessibilityLabel="Download Android App"
          >
            <Ionicons name="download-outline" size={16} color="#FFFFFF" />
            {isTablet && <Text style={styles.topDownloadText}>Download APK</Text>}
          </Pressable>

          <Pressable onPress={() => router.replace("/estimate")} style={styles.guestLink}>
            <Text style={styles.guestLinkText}>Open Estimator →</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.mainLayout, isDesktop && styles.mainLayoutDesktop]}>
          {/* Left Column: Brand Context, Features & Dealership Info */}
          <View style={[styles.leftCol, isDesktop && styles.leftColDesktop]}>
            <View style={styles.badgeRow}>
              <View style={styles.dealerBadge}>
                <Ionicons name="shield-checkmark" size={14} color="#DC2626" />
                <Text style={styles.dealerBadgeText}>MAHINDRA AUTHORISED DEALERSHIP</Text>
              </View>
            </View>

            <View style={styles.brandHeroWrap}>
              <BrandLogo size="lg" lightMode={false} />
              <Text style={styles.heroTitle}>Genuine Accessories & Showroom Portal</Text>
              <Text style={styles.heroSubtitle}>
                Enterprise quotation generator, multi-branch location tracking, and real-time inventory management for Autobahn sales consultants.
              </Text>
            </View>

            {/* Value Pillars */}
            <View style={styles.featuresList}>
              <View style={styles.featureItem}>
                <View style={styles.featureIconBox}>
                  <Ionicons name="flash-outline" size={18} color="#10B981" />
                </View>
                <View style={styles.featureTextCol}>
                  <Text style={styles.featureHeading}>Real-Time Cloud Synchronization</Text>
                  <Text style={styles.featureDesc}>
                    Live price changes, model catalogues, and customer quotations instantly sync with HQ.
                  </Text>
                </View>
              </View>

              <View style={styles.featureItem}>
                <View style={styles.featureIconBox}>
                  <Ionicons name="location-outline" size={18} color="#38BDF8" />
                </View>
                <View style={styles.featureTextCol}>
                  <Text style={styles.featureHeading}>Multi-Branch Location Management</Text>
                  <Text style={styles.featureDesc}>
                    Track staff and quotation pipelines across Mumbai, Pune, Thane, and new showrooms.
                  </Text>
                </View>
              </View>

              <View style={styles.featureItem}>
                <View style={styles.featureIconBox}>
                  <Ionicons name="document-text-outline" size={18} color="#DC2626" />
                </View>
                <View style={styles.featureTextCol}>
                  <Text style={styles.featureHeading}>Digital PDF Quotations</Text>
                  <Text style={styles.featureDesc}>
                    Generate branded customer estimates with GST breakdowns and direct WhatsApp sharing.
                  </Text>
                </View>
              </View>
            </View>

            {/* Mobile App Teaser */}
            <Pressable
              style={styles.apkBannerCard}
              onPress={() => router.push("/download")}
            >
              <Ionicons name="logo-android" size={24} color="#10B981" />
              <View style={{ flex: 1 }}>
                <Text style={styles.apkBannerTitle}>Need the Mobile App?</Text>
                <Text style={styles.apkBannerSub}>Download official Android APK for showroom tablets</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#64748B" />
            </Pressable>
          </View>

          {/* Right Column: The Login Option Container */}
          <View style={[styles.rightCol, isDesktop && styles.rightColDesktop]}>
            <View style={styles.loginCard}>
              <View style={styles.loginHeader}>
                <View style={styles.loginIconBox}>
                  <Ionicons name="lock-closed" size={22} color="#DC2626" />
                </View>
                <Text style={styles.loginTitle}>Staff Sign In</Text>
                <Text style={styles.loginSubtitle}>
                  Enter your authorised dealership credentials to access your workspace.
                </Text>
              </View>

              {/* Form Fields */}
              <View style={styles.formFields}>
                {/* Email Input */}
                <View style={styles.inputGroup}>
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
                </View>

                {/* Password Input */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Password</Text>
                  <View style={styles.inputBox}>
                    <Ionicons name="key-outline" size={18} color="#94A3B8" style={styles.inputIcon} />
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
              </View>

              {/* Quick Fill Helper for Super Admin */}
              <View style={styles.quickAccessSection}>
                <Text style={styles.quickAccessTitle}>DEFAULT CREDENTIALS:</Text>
                <View style={styles.quickChipsRow}>
                  <Pressable
                    style={styles.quickChip}
                    onPress={() => handleQuickFill("admin@autobahn.local", "admin@123")}
                  >
                    <Ionicons name="shield-checkmark" size={13} color="#DC2626" />
                    <Text style={styles.quickChipText}>Super Admin (admin@autobahn.local)</Text>
                  </Pressable>

                  <Pressable
                    style={styles.quickChip}
                    onPress={() => handleQuickFill("manager@accessory.local", "manager123")}
                  >
                    <Ionicons name="business" size={13} color="#38BDF8" />
                    <Text style={styles.quickChipText}>Manager (manager@accessory.local)</Text>
                  </Pressable>
                </View>
              </View>

              {/* Download Mobile App Link */}
              <Pressable
                style={styles.downloadAppRow}
                onPress={() => router.push("/download")}
              >
                <Ionicons name="download-outline" size={16} color="#10B981" />
                <Text style={styles.downloadAppText}>
                  Download Android APK for Showroom Tablet
                </Text>
                <Ionicons name="chevron-forward" size={14} color="#94A3B8" />
              </Pressable>

              {/* Security Seal */}
              <View style={styles.securitySeal}>
                <Ionicons name="shield-checkmark-outline" size={13} color="#64748B" />
                <Text style={styles.securitySealText}>
                  Official Mahindra Dealership SSL Secured Connection
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Footer */}
        <Text style={styles.footerText}>
          Autobahn Mahindra Genuine Accessories Portal • Enterprise Edition
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#1E293B",
    backgroundColor: "#0A0F1D"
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
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 2
  },
  topBrandSub: {
    color: "#DC2626",
    fontSize: 8.5,
    fontWeight: "800",
    letterSpacing: 3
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
    backgroundColor: "#DC2626"
  },
  topDownloadText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  guestLink: {
    paddingVertical: 6,
    paddingHorizontal: 10
  },
  guestLinkText: {
    color: "#94A3B8",
    fontSize: 13,
    fontWeight: "700"
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    paddingVertical: 32
  },
  mainLayout: {
    width: "100%",
    maxWidth: 1100,
    alignSelf: "center",
    flexDirection: "column",
    gap: 32
  },
  mainLayoutDesktop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 48
  },
  leftCol: {
    width: "100%"
  },
  leftColDesktop: {
    flex: 1,
    maxWidth: 540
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
    borderRadius: 20,
    alignSelf: "flex-start"
  },
  dealerBadgeText: {
    color: "#CBD5E1",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1
  },
  brandHeroWrap: {
    marginBottom: 24,
    gap: 8
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: "900",
    color: "#F8FAFC",
    letterSpacing: -0.6,
    lineHeight: 36,
    marginTop: 8
  },
  heroSubtitle: {
    fontSize: 14,
    color: "#94A3B8",
    lineHeight: 22,
    marginTop: 4
  },
  featuresList: {
    gap: 16,
    marginBottom: 24
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14
  },
  featureIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#131A29",
    borderWidth: 1,
    borderColor: "#243046",
    alignItems: "center",
    justifyContent: "center"
  },
  featureTextCol: {
    flex: 1
  },
  featureHeading: {
    color: "#F8FAFC",
    fontSize: 14,
    fontWeight: "800"
  },
  featureDesc: {
    color: "#94A3B8",
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 2
  },
  apkBannerCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#131A29",
    borderWidth: 1,
    borderColor: "#243046",
    padding: 16,
    borderRadius: 14
  },
  apkBannerTitle: {
    color: "#F8FAFC",
    fontSize: 13.5,
    fontWeight: "800"
  },
  apkBannerSub: {
    color: "#94A3B8",
    fontSize: 11.5,
    marginTop: 1
  },
  rightCol: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center"
  },
  rightColDesktop: {
    flex: 1,
    maxWidth: 460
  },
  loginCard: {
    width: "100%",
    backgroundColor: "#131A29",
    borderColor: "#243046",
    borderWidth: 1,
    borderRadius: 24,
    padding: 28,
    ...Platform.select({
      web: {
        boxShadow: "0 20px 40px -10px rgba(0, 0, 0, 0.5)"
      },
      default: {
        elevation: 8
      }
    })
  },
  loginHeader: {
    marginBottom: 20
  },
  loginIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "rgba(220, 38, 38, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(220, 38, 38, 0.3)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12
  },
  loginTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: "#F8FAFC",
    letterSpacing: -0.4
  },
  loginSubtitle: {
    fontSize: 13,
    color: "#94A3B8",
    lineHeight: 18,
    marginTop: 4
  },
  formFields: {
    gap: 14
  },
  inputGroup: {
    gap: 6
  },
  inputLabel: {
    fontSize: 11.5,
    fontWeight: "800",
    color: "#CBD5E1",
    letterSpacing: 0.5
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0A0F1D",
    borderColor: "#283548",
    borderWidth: 1,
    borderRadius: 12
  },
  inputIcon: {
    paddingLeft: 14
  },
  input: {
    flex: 1,
    paddingVertical: 13,
    paddingHorizontal: 12,
    color: "#F8FAFC",
    fontSize: 14.5
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#DC2626",
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 4,
    ...Platform.select({
      web: {
        boxShadow: "0 4px 14px rgba(220, 38, 38, 0.4)",
        cursor: "pointer" as any
      },
      default: {
        elevation: 4
      }
    })
  },
  submitBtnText: {
    color: "#FFFFFF",
    fontSize: 14.5,
    fontWeight: "800",
    letterSpacing: 0.3
  },
  quickAccessSection: {
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#1E293B",
    gap: 8
  },
  quickAccessTitle: {
    fontSize: 10,
    fontWeight: "800",
    color: "#64748B",
    letterSpacing: 0.8
  },
  quickChipsRow: {
    gap: 6
  },
  quickChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: "#0A0F1D",
    borderWidth: 1,
    borderColor: "#1E293B"
  },
  quickChipText: {
    color: "#CBD5E1",
    fontSize: 11.5,
    fontWeight: "600"
  },
  downloadAppRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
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
  securitySeal: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 14
  },
  securitySealText: {
    color: "#64748B",
    fontSize: 11
  },
  footerText: {
    fontSize: 11,
    color: "#475569",
    marginTop: 24,
    textAlign: "center"
  }
});