import { useEffect, useState } from "react";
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
import { AppUser, authenticate, loadUsers } from "../data/store";
import { BrandLogo } from "../lib/BrandLogo";
import { PasswordEye } from "../lib/PasswordEye";
import { useTheme } from "../lib/Theme";

export default function Login() {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const isTablet = width >= 640;

  const [email, setEmail] = useState("admin@accessory.local");
  const [password, setPassword] = useState("admin123");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [accounts, setAccounts] = useState<AppUser[]>([]);
  const [showAccounts, setShowAccounts] = useState(false);

  useEffect(() => {
    loadUsers().then(setAccounts);
  }, []);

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
          "Invalid email or password. Please check your credentials or pick a demo account below."
        );
        return;
      }
      router.replace("/");
    } catch {
      setBusy(false);
      Alert.alert("Error", "Unable to sign in. Please try again.");
    }
  };

  const selectAccount = (account: AppUser) => {
    setEmail(account.email);
    setPassword(account.password);
    setShowAccounts(false);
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
                placeholder="staff@autobahn.local"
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

            {/* Demo Quick Switcher Button */}
            <Pressable
              style={styles.demoToggle}
              onPress={() => setShowAccounts(v => !v)}
            >
              <Ionicons
                name={showAccounts ? "chevron-up" : "people-outline"}
                size={16}
                color="#DC2626"
              />
              <Text style={styles.demoToggleText}>
                {showAccounts ? "Hide Demo Accounts" : "Quick Demo Account Selector"}
              </Text>
            </Pressable>

            {/* Demo Accounts List */}
            {showAccounts && (
              <View style={styles.accountTray}>
                <Text style={styles.trayHeading}>Select a role to test permissions:</Text>
                {accounts
                  .filter(a => a.active)
                  .map(acc => {
                    const isSelected = acc.email.toLowerCase() === email.toLowerCase();
                    return (
                      <Pressable
                        key={acc.id}
                        style={[
                          styles.accountCard,
                          isSelected && styles.accountCardSelected
                        ]}
                        onPress={() => selectAccount(acc)}
                      >
                        <View style={styles.accAvatar}>
                          <Text style={styles.accAvatarText}>
                            {acc.name.slice(0, 2).toUpperCase()}
                          </Text>
                        </View>
                        <View style={styles.accDetails}>
                          <Text style={styles.accName}>{acc.name}</Text>
                          <Text style={styles.accEmail}>{acc.email}</Text>
                        </View>
                        <View
                          style={[
                            styles.rolePill,
                            acc.role === "super_admin"
                              ? styles.roleSuper
                              : acc.role === "admin"
                              ? styles.roleManager
                              : styles.roleUser
                          ]}
                        >
                          <Text style={styles.rolePillText}>
                            {acc.role === "super_admin"
                              ? "Super Admin"
                              : acc.role === "admin"
                              ? "Manager"
                              : "Sales Rep"}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
              </View>
            )}
          </View>

          {/* Footer */}
          <Text style={styles.footerText}>
            Autobahn Mahindra Genuine Accessories Portal • v2.0 Enterprise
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
  demoToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
    marginTop: 10
  },
  demoToggleText: {
    color: "#DC2626",
    fontSize: 13,
    fontWeight: "700"
  },
  accountTray: {
    marginTop: 6,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#1E293B",
    gap: 8
  },
  trayHeading: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4
  },
  accountCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0A0F1D",
    borderColor: "#1E293B",
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    gap: 10
  },
  accountCardSelected: {
    borderColor: "#DC2626",
    backgroundColor: "#1C141E"
  },
  accAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#334155",
    alignItems: "center",
    justifyContent: "center"
  },
  accAvatarText: {
    color: "#F8FAFC",
    fontSize: 11,
    fontWeight: "800"
  },
  accDetails: {
    flex: 1
  },
  accName: {
    color: "#F8FAFC",
    fontSize: 13,
    fontWeight: "700"
  },
  accEmail: {
    color: "#64748B",
    fontSize: 11,
    marginTop: 1
  },
  rolePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  roleSuper: {
    backgroundColor: "#3B1417"
  },
  roleManager: {
    backgroundColor: "#172554"
  },
  roleUser: {
    backgroundColor: "#064E3B"
  },
  rolePillText: {
    color: "#CBD5E1",
    fontSize: 10,
    fontWeight: "800"
  },
  footerText: {
    fontSize: 11,
    color: "#475569",
    marginTop: 24,
    textAlign: "center"
  }
});
