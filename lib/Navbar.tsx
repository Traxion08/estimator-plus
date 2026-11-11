import React from "react";
import { View, Text, StyleSheet, Pressable, useWindowDimensions, Platform } from "react-native";
import { router, usePathname } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "./Theme";
import { AppUser } from "../data/store";
import { BrandLogo } from "./BrandLogo";
import { ProfileDrawer } from "./ProfileDrawer";

interface NavbarProps {
  user: AppUser | null;
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  onBackPress?: () => void;
  rightAction?: React.ReactNode;
}

export function Navbar({
  user,
  title,
  subtitle,
  showBack = false,
  onBackPress,
  rightAction
}: NavbarProps) {
  const { colors, mode, toggle } = useTheme();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;
  const isTablet = width >= 640;
  const pathname = usePathname();

  const handleBack = () => {
    if (onBackPress) {
      onBackPress();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const navLinks = [
    { label: "Dashboard", route: "/", icon: "speedometer-outline" as const },
    { label: "Estimator", route: "/estimate", icon: "calculator-outline" as const },
    { label: "Enquiries", route: "/enquiries", icon: "document-text-outline" as const, requireEnquiryAccess: true },
    { label: "Admin Console", route: "/admin", icon: "shield-checkmark-outline" as const, requireAdmin: true }
  ];

  const canAccessAdmin =
    user &&
    (user.role !== "user" ||
      user.canViewEnquiries ||
      user.canViewReports ||
      user.canViewUsers ||
      user.canManageAccessoryPrices ||
      user.canManageStock);

  const canAccessEnquiries = user?.role === "super_admin" || user?.canViewEnquiries;

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <View style={styles.inner}>
        {/* Left Section: Back / Logo */}
        <View style={styles.leftSection}>
          {showBack ? (
            <Pressable
              onPress={handleBack}
              style={({ pressed }) => [
                styles.backBtn,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                pressed && { opacity: 0.7 }
              ]}
              accessibilityLabel="Go back"
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
              <Text style={[styles.backText, { color: colors.ink }]}>Back</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => router.replace("/")} style={styles.brandRow}>
              <BrandLogo compact lightMode={mode === "light"} />
              <View style={styles.brandTextCol}>
                <Text style={[styles.brandTitle, { color: colors.ink }]}>AUTOBAHN</Text>
                <Text style={[styles.brandSub, { color: colors.primary }]}>MAHINDRA</Text>
              </View>
            </Pressable>
          )}

          {/* Desktop Navigation Links */}
          {isDesktop && (
            <View style={styles.desktopNav}>
              {navLinks.map(link => {
                if (link.requireAdmin && !canAccessAdmin) return null;
                if (link.requireEnquiryAccess && !canAccessEnquiries) return null;
                const isActive = pathname === link.route;
                return (
                  <Pressable
                    key={link.route}
                    onPress={() => router.push(link.route as any)}
                    style={[
                      styles.navLink,
                      isActive && { backgroundColor: colors.primaryLight, borderColor: colors.primary }
                    ]}
                  >
                    <Ionicons
                      name={link.icon}
                      size={16}
                      color={isActive ? colors.primary : colors.muted}
                    />
                    <Text
                      style={[
                        styles.navLinkText,
                        { color: isActive ? colors.primary : colors.inkSecondary }
                      ]}
                    >
                      {link.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* Center Title (on mobile/tablet when not showing brand) */}
        {!isDesktop && title && (
          <View style={styles.centerSection} pointerEvents="box-none">
            <Text style={[styles.centerTitle, { color: colors.ink }]} numberOfLines={1}>
              {title}
            </Text>
          </View>
        )}

        {/* Right Section: Download Button, Theme Toggle, Profile Drawer */}
        <View style={styles.rightSection}>
          {rightAction}

          {/* Download Android App Button with Download Symbol */}
          <Pressable
            onPress={() => router.push("/download")}
            style={({ pressed }) => [
              styles.downloadHeaderBtn,
              pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }
            ]}
            accessibilityLabel="Download Android App APK"
            testID="header-download-btn"
          >
            <Ionicons name="download-outline" size={17} color="#FFFFFF" />
            {isTablet && (
              <Text style={styles.downloadHeaderBtnText}>Download App</Text>
            )}
          </Pressable>

          {/* Theme Switcher Button */}
          <Pressable
            onPress={toggle}
            style={({ pressed }) => [
              styles.iconBtn,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
              pressed && { opacity: 0.7 }
            ]}
            accessibilityLabel={`Switch to ${mode === "dark" ? "light" : "dark"} mode`}
          >
            <Ionicons
              name={mode === "dark" ? "sunny-outline" : "moon-outline"}
              size={18}
              color={mode === "dark" ? "#F59E0B" : colors.ink}
            />
          </Pressable>

          {/* User Profile or Sign In Button */}
          {user ? (
            <ProfileDrawer user={user} />
          ) : (
            <Pressable
              onPress={() => router.push("/login")}
              style={({ pressed }) => [
                styles.loginHeaderBtn,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                pressed && { opacity: 0.8 }
              ]}
              accessibilityLabel="Sign in to staff workspace"
            >
              <Ionicons name="log-in-outline" size={17} color={colors.primary} />
              {isTablet && (
                <Text style={[styles.loginHeaderBtnText, { color: colors.ink }]}>Sign In</Text>
              )}
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    borderBottomWidth: 1,
    zIndex: 100,
    ...Platform.select({
      web: {
        position: "sticky" as any,
        top: 0,
        boxShadow: "0 1px 3px 0 rgba(0, 0, 0, 0.05)"
      },
      default: {
        elevation: 2
      }
    })
  },
  inner: {
    maxWidth: 1200,
    width: "100%",
    alignSelf: "center",
    height: 64,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  leftSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  brandTextCol: {
    flexDirection: "column",
    justifyContent: "center"
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 2.5,
    lineHeight: 18
  },
  brandSub: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 3.5,
    lineHeight: 13,
    textTransform: "uppercase" as const
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1
  },
  backText: {
    fontSize: 14,
    fontWeight: "700"
  },
  desktopNav: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginLeft: 16
  },
  navLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "transparent"
  },
  navLinkText: {
    fontSize: 13,
    fontWeight: "700"
  },
  centerSection: {
    flex: 1,
    paddingHorizontal: 8,
    alignItems: "center"
  },
  centerTitle: {
    fontSize: 16,
    fontWeight: "800",
    textAlign: "center"
  },
  rightSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  downloadHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "#DC2626",
    ...Platform.select({
      web: {
        boxShadow: "0 2px 8px rgba(220, 38, 38, 0.35)",
        cursor: "pointer" as any
      },
      default: {
        elevation: 2
      }
    })
  },
  downloadHeaderBtnText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontWeight: "800",
    letterSpacing: 0.2
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  loginHeaderBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1
  },
  loginHeaderBtnText: {
    fontSize: 12.5,
    fontWeight: "800",
    letterSpacing: 0.2
  }
});
