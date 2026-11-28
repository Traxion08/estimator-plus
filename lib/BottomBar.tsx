import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  useWindowDimensions,
  Platform,
  Modal,
  Animated,
  ScrollView
} from "react-native";
import { router, usePathname } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "./Theme";
import { AppUser } from "../data/store";

interface BottomBarProps {
  user: AppUser | null;
  enquiriesBadge?: number;
}

type QuickModule = {
  id: string;
  label: string;
  sub: string;
  route: string;
  icon: keyof typeof Ionicons.glyphMap;
  tint: string;
  badge?: number;
};

export function BottomBar({ user, enquiriesBadge = 0 }: BottomBarProps) {
  const { mode } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const plusRotateAnim = useRef(new Animated.Value(0)).current;
  const isNative = Platform.OS !== "web";

  useEffect(() => {
    Animated.parallel([
      Animated.timing(plusRotateAnim, {
        toValue: menuOpen ? 1 : 0,
        duration: 200,
        useNativeDriver: isNative
      }),
      ...(menuOpen
        ? [
            Animated.spring(scaleAnim, {
              toValue: 1,
              friction: 8,
              tension: 85,
              useNativeDriver: isNative
            }),
            Animated.timing(opacityAnim, {
              toValue: 1,
              duration: 180,
              useNativeDriver: isNative
            })
          ]
        : [
            Animated.timing(scaleAnim, {
              toValue: 0.92,
              duration: 140,
              useNativeDriver: isNative
            }),
            Animated.timing(opacityAnim, {
              toValue: 0,
              duration: 140,
              useNativeDriver: isNative
            })
          ])
    ]).start();
  }, [menuOpen, scaleAnim, opacityAnim, plusRotateAnim, isNative]);

  // Close launcher if route changes
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const bottomOffset = Platform.OS === "web" ? 14 : Math.max(insets.bottom, 10) + 6;

  const canAccessAdmin =
    Boolean(user && (user.role === "super_admin" || user.role === "admin"));

  const canAccessEnquiries =
    Boolean(user && (user.role === "super_admin" || user.canViewEnquiries));

  const canStaffStock = Boolean(user && user.role === "user" && user.canManageStock);

  const isSuperAdmin = user?.role === "super_admin";

  const tabs = useMemo(
    () => [
      {
        label: "Home",
        route: "/",
        iconOutline: "home-outline" as const,
        iconActive: "home" as const
      },
      {
        label: "Estimator",
        route: "/estimate",
        iconOutline: "calculator-outline" as const,
        iconActive: "calculator" as const
      },
      ...(canAccessEnquiries
        ? [
            {
              label: "Enquiries",
              route: "/enquiries",
              iconOutline: "document-text-outline" as const,
              iconActive: "document-text" as const,
              badge: enquiriesBadge
            }
          ]
        : []),
      ...(canStaffStock
        ? [
            {
              label: "Stock",
              route: "/admin-stock",
              iconOutline: "cube-outline" as const,
              iconActive: "cube" as const
            }
          ]
        : []),
      ...(canAccessAdmin
        ? [
            {
              label: "Admin",
              route: "/admin",
              iconOutline: "shield-checkmark-outline" as const,
              iconActive: "shield-checkmark" as const
            }
          ]
        : [])
    ],
    [canAccessAdmin, canAccessEnquiries, canStaffStock, enquiriesBadge]
  );

  const quickModules = useMemo<QuickModule[]>(() => {
    const list: QuickModule[] = [
      {
        id: "estimate",
        label: "New Estimate",
        sub: "Quote & finalize bill",
        route: "/estimate",
        icon: "calculator-outline",
        tint: "#EF4444"
      },
      {
        id: "enquiry",
        label: "New Enquiry",
        sub: "Log customer lead",
        route: "/enquiry",
        icon: "person-add-outline",
        tint: "#6366F1"
      }
    ];

    if (canAccessEnquiries) {
      list.push({
        id: "enquiries",
        label: "Enquiries",
        sub: "Quotes & reverts",
        route: "/enquiries",
        icon: "document-text-outline",
        tint: "#3B82F6",
        badge: enquiriesBadge
      });
    }

    if (isSuperAdmin || user?.canManageStock) {
      list.push({
        id: "stock",
        label: "Stock & Inventory",
        sub: "Warehouse counts",
        route: "/admin-stock",
        icon: "cube-outline",
        tint: "#F59E0B"
      });
    }

    if (isSuperAdmin || (user?.role === "admin" && user?.canManageStock)) {
      list.push({
        id: "assets",
        label: "Asset Master",
        sub: "Parts & segments",
        route: "/admin-assets",
        icon: "layers-outline",
        tint: "#0EA5E9"
      });
    }

    if (isSuperAdmin || user?.canManageAccessoryPrices) {
      list.push({
        id: "accessories",
        label: "Accessory Master",
        sub: "Catalog & GST",
        route: "/admin-accessories",
        icon: "construct-outline",
        tint: "#F43F5E"
      });
    }

    if (isSuperAdmin || user?.role === "admin") {
      list.push({
        id: "vehicles",
        label: "Vehicle Master",
        sub: "Mahindra fleet",
        route: "/admin-vehicles",
        icon: "car-sport-outline",
        tint: "#14B8A6"
      });
    }

    if (isSuperAdmin || user?.canViewReports) {
      list.push({
        id: "reports",
        label: "Analytics",
        sub: "Sales & pipeline",
        route: "/admin-reports",
        icon: "bar-chart-outline",
        tint: "#EC4899"
      });
    }

    if (isSuperAdmin || user?.canViewUsers) {
      list.push({
        id: "users",
        label: "Staff & Users",
        sub: "Access & logins",
        route: "/admin-users",
        icon: "people-outline",
        tint: "#A855F7"
      });
    }

    if (isSuperAdmin) {
      list.push({
        id: "branches",
        label: "Branches",
        sub: "Showrooms & cities",
        route: "/admin-branches",
        icon: "business-outline",
        tint: "#06B6D4"
      });
      list.push({
        id: "admin",
        label: "Admin Console",
        sub: "Master controls",
        route: "/admin",
        icon: "shield-checkmark-outline",
        tint: "#94A3B8"
      });
    }

    return list;
  }, [user, isSuperAdmin, canAccessEnquiries, enquiriesBadge]);

  // Hide on desktop since Navbar provides top navigation
  if (width >= 900) return null;

  const dockBg = mode === "dark" ? "#111827" : "#0F172A";
  const dockBorder = mode === "dark" ? "rgba(255, 255, 255, 0.12)" : "rgba(15, 23, 42, 0.22)";
  const activeColor = "#EF4444";
  const inactiveIconColor = "#CBD5E1";

  const plusRotate = plusRotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "45deg"]
  });

  const roleBadgeLabel =
    user?.role === "super_admin"
      ? "SUPER ADMIN"
      : user?.role === "admin"
      ? "MANAGER"
      : "STAFF";

  const handleOpenModule = (route: string) => {
    setMenuOpen(false);
    router.push(route as any);
  };

  return (
    <>
      {/* Quick-Modules Floating Popover Menu triggered by "+" */}
      <Modal
        visible={menuOpen}
        transparent
        statusBarTranslucent
        animationType="none"
        onRequestClose={() => setMenuOpen(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setMenuOpen(false)}
            accessibilityLabel="Close quick modules menu"
          />

          <Animated.View
            style={[
              styles.launcherCard,
              {
                bottom: bottomOffset + 74,
                backgroundColor: dockBg,
                borderColor: dockBorder,
                opacity: opacityAnim,
                transform: [{ scale: scaleAnim }]
              }
            ]}
          >
            <View style={styles.launcherTopAccent} />

            <View style={styles.launcherHeader}>
              <View style={styles.launcherTitleRow}>
                <View style={styles.crimsonDot} />
                <Text style={styles.launcherTitle}>Quick Modules</Text>
                <View style={styles.rolePill}>
                  <Text style={styles.rolePillText}>{roleBadgeLabel}</Text>
                </View>
              </View>
              <Pressable
                onPress={() => setMenuOpen(false)}
                style={styles.launcherCloseBtn}
                hitSlop={8}
                accessibilityLabel="Dismiss quick modules"
              >
                <Ionicons name="close" size={16} color="#94A3B8" />
              </Pressable>
            </View>

            <ScrollView
              style={styles.launcherScroll}
              contentContainerStyle={styles.launcherGrid}
              showsVerticalScrollIndicator={false}
            >
              {quickModules.map(mod => {
                const isCurrent =
                  mod.route === "/" ? pathname === "/" : pathname === mod.route;
                return (
                  <Pressable
                    key={mod.id}
                    onPress={() => handleOpenModule(mod.route)}
                    style={({ pressed }) => [
                      styles.moduleTile,
                      isCurrent && styles.moduleTileActive,
                      pressed && { opacity: 0.78, transform: [{ scale: 0.98 }] }
                    ]}
                  >
                    <View
                      style={[
                        styles.moduleTileIcon,
                        { backgroundColor: `${mod.tint}22`, borderColor: `${mod.tint}44` }
                      ]}
                    >
                      <Ionicons name={mod.icon} size={19} color={mod.tint} />
                    </View>
                    <View style={styles.moduleTileBody}>
                      <View style={styles.moduleLabelRow}>
                        <Text style={styles.moduleTileLabel} numberOfLines={1}>
                          {mod.label}
                        </Text>
                        {mod.badge && mod.badge > 0 ? (
                          <View style={styles.tileBadge}>
                            <Text style={styles.tileBadgeText}>
                              {mod.badge > 99 ? "99+" : mod.badge}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.moduleTileSub} numberOfLines={1}>
                        {mod.sub}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>

      {/* Floating Bottom Dock Bar */}
      <View
        pointerEvents="box-none"
        style={[
          styles.floatingWrapper,
          {
            bottom: bottomOffset
          }
        ]}
      >
        <View style={styles.dockRow}>
          {/* Main Dark Obsidian Pill */}
          <View
            style={[
              styles.mainPill,
              {
                backgroundColor: dockBg,
                borderColor: dockBorder
              }
            ]}
          >
            {tabs.map(tab => {
              const isActive =
                tab.route === "/" ? pathname === "/" : pathname.startsWith(tab.route);
              return (
                <Pressable
                  key={tab.route}
                  onPress={() => router.push(tab.route as any)}
                  style={({ pressed }) => [styles.tabBtn, pressed && { opacity: 0.72 }]}
                  accessibilityRole="button"
                  accessibilityLabel={tab.label}
                  hitSlop={6}
                >
                  <View style={styles.iconContainer}>
                    <Ionicons
                      name={isActive ? tab.iconActive : tab.iconOutline}
                      size={21}
                      color={isActive ? activeColor : inactiveIconColor}
                    />
                    {tab.badge && tab.badge > 0 ? (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>
                          {tab.badge > 99 ? "99+" : tab.badge}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <View
                    style={[
                      styles.activeDot,
                      { backgroundColor: isActive ? activeColor : "transparent" }
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>

          {/* Subtle Curved Neck Bridge connecting Capsule + Action Circle */}
          <View
            pointerEvents="none"
            style={[styles.neckBridge, { backgroundColor: dockBg }]}
          />

          {/* Attached Circular Obsidian Ring + Crimson "+" Quick-Modules Toggle */}
          <View
            style={[
              styles.fabHalo,
              {
                backgroundColor: dockBg,
                borderColor: dockBorder
              }
            ]}
          >
            <Pressable
              onPress={() => setMenuOpen(v => !v)}
              style={({ pressed }) => [
                styles.fabButton,
                menuOpen && styles.fabButtonActive,
                pressed && { transform: [{ scale: 0.93 }], opacity: 0.9 }
              ]}
              accessibilityRole="button"
              accessibilityLabel={menuOpen ? "Close Quick Modules" : "Open Quick Modules"}
            >
              <Animated.View style={{ transform: [{ rotate: plusRotate }] }}>
                <Ionicons name="add" size={26} color="#FFFFFF" />
              </Animated.View>
            </Pressable>
          </View>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  /* Modal Popover */
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
    alignItems: "center"
  },
  modalBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(2, 6, 23, 0.56)"
  },
  launcherCard: {
    position: "absolute",
    width: "92%",
    maxWidth: 420,
    maxHeight: 420,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingBottom: 14,
    overflow: "hidden",
    ...Platform.select({
      web: {
        boxShadow: "0 20px 48px rgba(0, 0, 0, 0.52)"
      },
      default: {
        shadowColor: "#000000",
        shadowOpacity: 0.45,
        shadowRadius: 22,
        shadowOffset: { width: 0, height: 10 },
        elevation: 16
      }
    })
  },
  launcherTopAccent: {
    width: 48,
    height: 3,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: "#DC2626",
    alignSelf: "center",
    marginBottom: 10
  },
  launcherHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    paddingHorizontal: 4
  },
  launcherTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  crimsonDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#EF4444"
  },
  launcherTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.2
  },
  rolePill: {
    backgroundColor: "rgba(239, 68, 68, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.32)",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6
  },
  rolePillText: {
    color: "#FCA5A5",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.7
  },
  launcherCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    alignItems: "center",
    justifyContent: "center"
  },
  launcherScroll: {
    maxHeight: 340
  },
  launcherGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  moduleTile: {
    width: "48.6%",
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: 14,
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)"
  },
  moduleTileActive: {
    borderColor: "rgba(239, 68, 68, 0.55)",
    backgroundColor: "rgba(239, 68, 68, 0.12)"
  },
  moduleTileIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0
  },
  moduleTileBody: {
    flex: 1,
    minWidth: 0
  },
  moduleLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  moduleTileLabel: {
    color: "#F8FAFC",
    fontSize: 12.5,
    fontWeight: "800",
    flexShrink: 1
  },
  moduleTileSub: {
    color: "#94A3B8",
    fontSize: 10,
    fontWeight: "600",
    marginTop: 1
  },
  tileBadge: {
    backgroundColor: "#DC2626",
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 1
  },
  tileBadgeText: {
    color: "#FFFFFF",
    fontSize: 8.5,
    fontWeight: "900"
  },

  /* Dock Pill + Attached Circle */
  floatingWrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 130,
    alignItems: "center",
    paddingHorizontal: 14
  },
  dockRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center"
  },
  mainPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    height: 58,
    borderRadius: 29,
    borderWidth: 1,
    paddingHorizontal: 12,
    minWidth: 210,
    zIndex: 2,
    ...Platform.select({
      web: {
        boxShadow: "0 14px 32px rgba(2, 6, 23, 0.36)"
      },
      default: {
        shadowColor: "#020617",
        shadowOpacity: 0.35,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 10
      }
    })
  },
  tabBtn: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 13,
    paddingVertical: 6
  },
  iconContainer: {
    position: "relative",
    width: 26,
    height: 24,
    alignItems: "center",
    justifyContent: "center"
  },
  activeDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    marginTop: 4
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -7,
    backgroundColor: "#DC2626",
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#0F172A"
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 8.5,
    fontWeight: "900"
  },
  neckBridge: {
    width: 18,
    height: 30,
    marginHorizontal: -9,
    zIndex: 1
  },
  fabHalo: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
    ...Platform.select({
      web: {
        boxShadow: "0 14px 32px rgba(2, 6, 23, 0.38)"
      },
      default: {
        shadowColor: "#020617",
        shadowOpacity: 0.36,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 11
      }
    })
  },
  fabButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#DC2626",
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      web: {
        boxShadow: "0 4px 14px rgba(220, 38, 38, 0.45)",
        cursor: "pointer" as any
      },
      default: {
        shadowColor: "#DC2626",
        shadowOpacity: 0.45,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 3 },
        elevation: 5
      }
    })
  },
  fabButtonActive: {
    backgroundColor: "#991B1B"
  }
});
