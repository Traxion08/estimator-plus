import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  useWindowDimensions,
  Platform,
  StatusBar as RNStatusBar,
  Animated
} from "react-native";
import { router, usePathname } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "./Theme";
import { AppUser } from "../data/store";
import { loadReadNotificationIds, loadTeamMessages, loadTeamTasks } from "../data/teamHub";
import { BrandLogo } from "./BrandLogo";
import { ProfileDrawer } from "./ProfileDrawer";

interface NavbarProps {
  user: AppUser | null;
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  onBackPress?: () => void;
  rightAction?: React.ReactNode;
  scrollY?: Animated.Value;
}

/**
 * Shared scroll-fade controller for screens using the floating centered mobile header.
 * Returns `scrollY` (pass to `<Navbar scrollY={scrollY} />`), `onScroll` + `headerSpacer`
 * (pass to outer `<Animated.ScrollView>`), and `isDesktop`.
 */
export function useFloatingHeader() {
  const scrollY = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;

  const cameraTopClearance = useMemo(() => {
    if (isDesktop) return 0;
    const sysTop = Math.max(
      insets.top,
      Platform.OS === "android"
        ? RNStatusBar.currentHeight || 28
        : Platform.OS === "ios"
        ? 44
        : 10
    );
    return sysTop + 12;
  }, [insets.top, isDesktop]);

  // Pill height (~58px) + generous clearance below selfie camera notch
  const headerSpacer = isDesktop ? 0 : cameraTopClearance + 70;

  const onScroll = useMemo(
    () =>
      Animated.event(
        [{ nativeEvent: { contentOffset: { y: scrollY } } }],
        { useNativeDriver: false }
      ),
    [scrollY]
  );

  return { scrollY, onScroll, headerSpacer, isDesktop };
}

export function Navbar({
  user,
  title,
  subtitle,
  showBack = false,
  onBackPress,
  rightAction,
  scrollY
}: NavbarProps) {
  const { colors, mode, toggle } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDesktop = width >= 900;
  const isTablet = width >= 640;
  const isNarrowPhone = width < 440;
  const pathname = usePathname();
  const [fadedOut, setFadedOut] = useState(false);
  const [unreadAlerts, setUnreadAlerts] = useState(0);

  useEffect(() => {
    if (!user) {
      setUnreadAlerts(0);
      return;
    }
    let active = true;
    Promise.all([
      loadTeamMessages(),
      loadTeamTasks(),
      loadReadNotificationIds(user.id)
    ])
      .then(([msgs, tasks, readIds]) => {
        if (!active) return;
        const msgIds = msgs.map(m => `msg:${m.id}`);
        const taskIds = tasks
          .filter(
            t =>
              user.role === "super_admin" ||
              user.role === "hod" ||
              user.role === "manager" ||
              t.assignedToId === user.id ||
              t.assignedById === user.id
          )
          .map(t => `task:${t.id}`);
        const unread = [...msgIds, ...taskIds].filter(id => !readIds.includes(id)).length;
        setUnreadAlerts(unread);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, pathname]);

  useEffect(() => {
    if (!scrollY || isDesktop) {
      setFadedOut(false);
      return;
    }
    const id = scrollY.addListener(({ value }) => {
      const next = value > 44;
      setFadedOut(prev => (prev === next ? prev : next));
    });
    return () => {
      scrollY.removeListener(id);
    };
  }, [scrollY, isDesktop]);

  const handleBack = () => {
    if (onBackPress) {
      onBackPress();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const navLinks: {
    label: string;
    route: string;
    icon: keyof typeof Ionicons.glyphMap;
    requireEnquiryAccess?: boolean;
    requireStockAccess?: boolean;
    requireAdmin?: boolean;
  }[] =
    user?.role === "qc"
      ? [{ label: "QC Orders", route: "/qc", icon: "checkmark-done-circle-outline" as const }]
      : user?.role === "store_incharge"
      ? [
          { label: "Billing", route: "/store-incharge", icon: "receipt-outline" as const },
          { label: "Stock & Assets", route: "/admin-assets", icon: "cube-outline" as const },
          { label: "Alerts", route: "/team-hub", icon: "notifications-outline" as const }
        ]
      : [
          { label: "Dashboard", route: "/", icon: "speedometer-outline" as const },
          { label: "New Enquiry", route: "/enquiry", icon: "person-add-outline" as const },
          { label: "Enquiries", route: "/enquiries", icon: "document-text-outline" as const, requireEnquiryAccess: true },
          { label: "Stock & Assets", route: "/admin-assets", icon: "cube-outline" as const, requireStockAccess: true },
          { label: "Admin Console", route: "/admin", icon: "shield-checkmark-outline" as const, requireAdmin: true }
        ];

  const canAccessAdmin = Boolean(
    user && (user.role === "super_admin" || user.role === "admin" || user.role === "hod" || user.role === "manager")
  );

  const canAccessEnquiries = Boolean(
    user && (user.role === "super_admin" || user.role === "hod" || user.role === "manager" || user.canViewEnquiries)
  );

  const canAccessStock = Boolean(
    user && (user.role === "super_admin" || user.role === "admin" || user.role === "hod" || user.role === "manager" || user.canManageStock)
  );

  const cameraTopOffset = Math.max(
    insets.top,
    Platform.OS === "android"
      ? RNStatusBar.currentHeight || 28
      : Platform.OS === "ios"
      ? 44
      : 10
  ) + 12;

  // Desktop & wide tablet: clean full-width navigation bar
  if (isDesktop) {
    const isCompactDesktop = width < 1120;
    const showBrandText = width >= 980;
    const showBrandSub = width >= 1080;
    return (
      <View
        style={[
          styles.desktopContainer,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
            paddingTop: Platform.OS === "web" ? 0 : insets.top,
            paddingLeft: Platform.OS === "web" ? 0 : insets.left,
            paddingRight: Platform.OS === "web" ? 0 : insets.right
          }
        ]}
      >
        <View style={[styles.desktopInner, isCompactDesktop && { paddingHorizontal: 14 }]}>
          {showBack ? (
            <View style={styles.desktopBackGroup}>
              <Pressable
                accessibilityRole="button"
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
                  <Text style={[styles.desktopScreenTitle, { color: colors.ink }]} numberOfLines={1}>
                    {title}
                  </Text>
                  {subtitle ? (
                    <Text style={[styles.screenSubtitle, { color: colors.muted }]} numberOfLines={1}>
                      {subtitle}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : (
            <View style={[styles.leftSection, isCompactDesktop && { gap: 8 }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Go to Dashboard"
                onPress={() => router.replace("/")}
                style={styles.brandRow}
              >
                <BrandLogo compact lightMode={mode === "light"} />
                {showBrandText && (
                  <View style={styles.brandTextCol}>
                    <Text
                      style={[
                        styles.brandTitle,
                        { color: colors.ink },
                        isCompactDesktop && { fontSize: 13.5, letterSpacing: 1.4 }
                      ]}
                      numberOfLines={1}
                    >
                      AUTOESTIMATOR
                    </Text>
                    {showBrandSub && (
                      <Text style={[styles.brandSub, { color: colors.primary }]} numberOfLines={1}>
                        MAHINDRA
                      </Text>
                    )}
                  </View>
                )}
              </Pressable>

              <View style={[styles.desktopNav, isCompactDesktop && { gap: 4, marginLeft: 8 }]}>
                {navLinks.map(link => {
                  if (link.requireAdmin && !canAccessAdmin) return null;
                  if (link.requireEnquiryAccess && !canAccessEnquiries) return null;
                  if (link.requireStockAccess && !canAccessStock) return null;
                  const isActive = pathname === link.route;
                  return (
                    <Pressable
                      key={link.route}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isActive }}
                      onPress={() => router.push(link.route as any)}
                      style={[
                        styles.navLink,
                        isCompactDesktop && { paddingHorizontal: 8, paddingVertical: 7, gap: 4 },
                        isActive && { backgroundColor: colors.primaryLight, borderColor: colors.primary }
                      ]}
                    >
                      <Ionicons
                        name={link.icon}
                        size={isCompactDesktop ? 15 : 16}
                        color={isActive ? colors.primary : colors.muted}
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.navLinkText,
                          isCompactDesktop && { fontSize: 12 },
                          { color: isActive ? colors.primary : colors.inkSecondary }
                        ]}
                      >
                        {link.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          <View style={styles.rightSection}>
            {rightAction}

            {user && user.role !== "qc" && (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/team-hub")}
                style={({ pressed }) => [
                  styles.iconBtn,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, position: "relative" },
                  pressed && { opacity: 0.7 }
                ]}
                accessibilityLabel="Open Tasks, Broadcasts & Notifications"
              >
                <Ionicons
                  name="notifications-outline"
                  size={18}
                  color={unreadAlerts > 0 ? colors.primary : colors.ink}
                />
                {unreadAlerts > 0 && (
                  <View
                    style={{
                      position: "absolute",
                      top: -4,
                      right: -4,
                      minWidth: 16,
                      height: 16,
                      borderRadius: 8,
                      backgroundColor: "#D96B43",
                      alignItems: "center",
                      justifyContent: "center",
                      paddingHorizontal: 4
                    }}
                  >
                    <Text style={{ color: "#FFFFFF", fontSize: 9, fontWeight: "800" }}>
                      {unreadAlerts > 9 ? "9+" : unreadAlerts}
                    </Text>
                  </View>
                )}
              </Pressable>
            )}

            <Pressable
              accessibilityRole="button"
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

            {user ? (
              <ProfileDrawer user={user} />
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/login")}
                style={({ pressed }) => [
                  styles.loginHeaderBtn,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                  pressed && { opacity: 0.8 }
                ]}
                accessibilityLabel="Sign in to staff workspace"
              >
                <Ionicons name="log-in-outline" size={17} color={colors.primary} />
                <Text style={[styles.loginHeaderBtnText, { color: colors.ink }]}>Sign In</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    );
  }

  // Mobile / Tablet: Sleek floating visual capsule centered below the selfie camera.
  // Phones fade it out while scrolling for more canvas; portrait tablets keep it pinned for seamless rotation UX.
  const fadeHeader = Boolean(scrollY && !isTablet);
  const animatedOpacity = fadeHeader
    ? scrollY!.interpolate({
        inputRange: [0, 14, 58],
        outputRange: [1, 0.72, 0],
        extrapolate: "clamp"
      })
    : 1;

  const animatedTranslateY = fadeHeader
    ? scrollY!.interpolate({
        inputRange: [0, 58],
        outputRange: [0, -16],
        extrapolate: "clamp"
      })
    : 0;

  const animatedScale = fadeHeader
    ? scrollY!.interpolate({
        inputRange: [0, 58],
        outputRange: [1, 0.96],
        extrapolate: "clamp"
      })
    : 1;

  const pillSurface =
    mode === "dark" ? "rgba(24, 24, 29, 0.88)" : "rgba(255, 255, 255, 0.95)";
  const pillBorder =
    mode === "dark" ? "rgba(255, 255, 255, 0.14)" : "rgba(15, 23, 42, 0.09)";

  // When a narrow phone screen has both Back + rightAction, keep the center title airy
  // by omitting the redundant header theme button (still 1 tap away in ProfileDrawer).
  const showCompactThemeBtn = !(showBack && rightAction && isNarrowPhone);

  return (
    <Animated.View
      pointerEvents={fadedOut && !isTablet ? "none" : "box-none"}
      style={[
        styles.mobileFloatingWrapper,
        {
          paddingTop: cameraTopOffset,
          paddingLeft: Math.max(12, insets.left),
          paddingRight: Math.max(12, insets.right),
          opacity: animatedOpacity,
          transform: [
            { translateY: animatedTranslateY },
            { scale: animatedScale }
          ]
        }
      ]}
    >
      <View
        style={[
          styles.mobilePill,
          {
            maxWidth: isTablet ? 720 : 480,
            backgroundColor: pillSurface,
            borderColor: pillBorder
          }
        ]}
      >
        <View style={styles.mobilePillInner}>
          {/* Left slot: Back pill (sub-screens) or Theme button (Home) to keep center visually balanced */}
          <View style={styles.pillSideLeft}>
            {showBack ? (
              <Pressable
                accessibilityRole="button"
                onPress={handleBack}
                style={({ pressed }) => [
                  styles.pillCircleBtn,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                  pressed && { opacity: 0.7 }
                ]}
                accessibilityLabel="Go back"
                hitSlop={8}
              >
                <Ionicons name="arrow-back" size={18} color={colors.ink} />
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={toggle}
                style={({ pressed }) => [
                  styles.pillCircleBtn,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                  pressed && { opacity: 0.7 }
                ]}
                accessibilityLabel={`Switch to ${mode === "dark" ? "light" : "dark"} mode`}
                hitSlop={6}
              >
                <Ionicons
                  name={mode === "dark" ? "sunny-outline" : "moon-outline"}
                  size={17}
                  color={mode === "dark" ? "#F59E0B" : colors.ink}
                />
              </Pressable>
            )}
          </View>

          {/* Center slot: Centered directly below selfie camera */}
          <View style={styles.pillCenter}>
            {showBack && title ? (
              <View style={styles.centerTitleStack}>
                <View style={styles.centerTitleRow}>
                  <View style={styles.centerCrimsonDot} />
                  <Text
                    style={[styles.pillScreenTitle, { color: colors.ink }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.78}
                    ellipsizeMode="tail"
                  >
                    {title}
                  </Text>
                </View>
                {subtitle ? (
                  <Text style={[styles.pillScreenSub, { color: colors.muted }]} numberOfLines={1}>
                    {subtitle}
                  </Text>
                ) : null}
              </View>
            ) : (
              <Pressable onPress={() => router.replace("/")} style={styles.centerBrandPressable}>
                <BrandLogo lightMode={mode === "light"} size="sm" />
              </Pressable>
            )}
          </View>

          {/* Right slot */}
          <View style={styles.pillSideRight}>
            {rightAction}

            {showBack && showCompactThemeBtn && (
              <Pressable
                onPress={toggle}
                style={({ pressed }) => [
                  styles.pillCircleBtn,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                  pressed && { opacity: 0.7 }
                ]}
                accessibilityLabel={`Switch to ${mode === "dark" ? "light" : "dark"} mode`}
                hitSlop={6}
              >
                <Ionicons
                  name={mode === "dark" ? "sunny-outline" : "moon-outline"}
                  size={16}
                  color={mode === "dark" ? "#F59E0B" : colors.ink}
                />
              </Pressable>
            )}

            {user ? (
              <ProfileDrawer user={user} />
            ) : (
              <Pressable
                onPress={() => router.push("/login")}
                style={({ pressed }) => [
                  styles.pillCircleBtn,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                  pressed && { opacity: 0.8 }
                ]}
                accessibilityLabel="Sign in to staff workspace"
              >
                <Ionicons name="log-in-outline" size={17} color={colors.primary} />
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  /* Desktop Sticky Header */
  desktopContainer: {
    width: "100%",
    borderBottomWidth: 1,
    zIndex: 100,
    ...Platform.select({
      web: {
        position: "sticky" as any,
        top: 0,
        boxShadow: "0 1px 3px 0 rgba(0, 0, 0, 0.06)"
      },
      default: {
        elevation: 2
      }
    })
  },
  desktopInner: {
    maxWidth: 1200,
    width: "100%",
    height: 64,
    alignSelf: "center",
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  desktopBackGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginRight: 12
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center"
  },
  desktopScreenTitle: {
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.2
  },
  screenSubtitle: {
    fontSize: 11.5,
    fontWeight: "500",
    marginTop: 1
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
    lineHeight: 18
  },
  brandSub: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 3,
    lineHeight: 13,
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
    minHeight: 40,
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
  },

  /* Mobile / Tablet Floating Centered Visual Header (below selfie camera) */
  mobileFloatingWrapper: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 120,
    alignItems: "center",
    paddingHorizontal: 12,
    ...Platform.select({
      web: {
        position: "fixed" as any
      }
    })
  },
  mobilePill: {
    width: "100%",
    maxWidth: 480,
    borderRadius: 28,
    borderWidth: 1,
    overflow: "hidden",
    ...Platform.select({
      web: {
        backdropFilter: "blur(14px)",
        boxShadow: "0 10px 28px rgba(0, 0, 0, 0.16)"
      },
      default: {
        shadowColor: "#000000",
        shadowOpacity: 0.18,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 },
        elevation: 8
      }
    })
  },
  mobilePillInner: {
    minHeight: 52,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6
  },
  pillSideLeft: {
    minWidth: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-start"
  },
  pillCenter: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4
  },
  pillSideRight: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
    flexShrink: 0
  },
  pillCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  centerTitleStack: {
    alignItems: "center",
    justifyContent: "center",
    maxWidth: "100%"
  },
  centerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    maxWidth: "100%"
  },
  centerCrimsonDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#D96B43",
    flexShrink: 0
  },
  pillScreenTitle: {
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: -0.2,
    textAlign: "center",
    ...Platform.select({
      android: {
        includeFontPadding: false
      }
    })
  },
  pillScreenSub: {
    fontSize: 10.5,
    fontWeight: "600",
    textAlign: "center",
    marginTop: 1
  },
  centerBrandPressable: {
    alignItems: "center",
    justifyContent: "center",
    maxWidth: 160,
    height: 38
  }
});
