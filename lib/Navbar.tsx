import React from "react";
import { View, Text, StyleSheet, Pressable, useWindowDimensions, Platform, StatusBar as RNStatusBar } from "react-native";
import { router, usePathname } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
  const insets = useSafeAreaInsets();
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

  const topInset = Math.max(
    insets.top,
    Platform.OS === "android" ? RNStatusBar.currentHeight || 24 : 0
  );

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderBottomColor: colors.border,
          paddingTop: topInset
        }
      ]}
    >
      <View style={[styles.inner, { height: isDesktop ? 64 : 56, paddingHorizontal: isTablet ? 16 : 12 }]}>
        {/* Leading Content: Back Button + Title (when sub-screen) OR Brand Logo (when top-level) */}
        {showBack ? (
          <View style={styles.backTitleGroup}>
            <Pressable
              onPress={handleBack}
              style={({ pressed }) => [
                styles.iconBtn,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                pressed && { opacity: 0.7 }
              ]}
              accessibilityLabel="Go back"
              hitSlop={8}
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
            </Pressable>

            {title ? (
              <View style={styles.titleWrap}>
                <Text
                  style={[
                    styles.screenTitle,
                    !isTablet && styles.screenTitleMobile,
                    { color: colors.ink }
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}
                  ellipsizeMode="tail"
                >
                  {title}
                </Text>
                {subtitle ? (
                  <Text
                    style={[styles.screenSubtitle, { color: colors.muted }]}
                    numberOfLines={1}
                  >
                    {subtitle}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : (
          <View style={styles.leftSection}>
            <Pressable onPress={() => router.replace("/")} style={styles.brandRow}>
              <BrandLogo compact lightMode={mode === "light"} />
              <View style={styles.brandTextCol}>
                <Text
                  style={[
                    styles.brandTitle,
                    !isTablet && styles.brandTitleMobile,
                    { color: colors.ink }
                  ]}
                  numberOfLines={1}
                >
                  AUTOESTIMATOR
                </Text>
                <Text style={[styles.brandSub, { color: colors.primary }]} numberOfLines={1}>
                  MAHINDRA
                </Text>
              </View>
            </Pressable>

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
        )}

        {/* Right Section: Action, Theme Toggle, Profile Drawer */}
        <View style={styles.rightSection}>
          {rightAction}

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
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  backTitleGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginRight: 8
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center"
  },
  screenTitle: {
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: -0.2,
    ...Platform.select({
      android: {
        includeFontPadding: false
      }
    }),
    lineHeight: 22
  },
  screenTitleMobile: {
    fontSize: 15.5,
    lineHeight: 20
  },
  screenSubtitle: {
    fontSize: 11,
    fontWeight: "500",
    marginTop: 1,
    lineHeight: 14
  },
  leftSection: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginRight: 8
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1
  },
  brandTextCol: {
    flexDirection: "column",
    justifyContent: "center",
    flexShrink: 1
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 2.2,
    lineHeight: 18,
    ...Platform.select({
      android: {
        includeFontPadding: false
      }
    })
  },
  brandTitleMobile: {
    fontSize: 13.5,
    letterSpacing: 1.4
  },
  brandSub: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 3.2,
    lineHeight: 12,
    textTransform: "uppercase" as const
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
  rightSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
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
