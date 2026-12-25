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
import { playClickSound } from "./feedback";
import { AppUser } from "../data/store";

interface BottomBarProps {
  user: AppUser | null;
  enquiriesBadge?: number;
}

type SpeedDialAction = {
  id: string;
  label: string;
  route: string;
  icon: keyof typeof Ionicons.glyphMap;
  pillBg: string;
  iconColor: string;
  badge?: number;
};

export function BottomBar({ user, enquiriesBadge = 0 }: BottomBarProps) {
  const { mode } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const slideAnim = useRef(new Animated.Value(28)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const isNative = Platform.OS !== "web";

  useEffect(() => {
    Animated.parallel(
      menuOpen
        ? [
            Animated.spring(slideAnim, {
              toValue: 0,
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
            Animated.timing(slideAnim, {
              toValue: 28,
              duration: 130,
              useNativeDriver: isNative
            }),
            Animated.timing(opacityAnim, {
              toValue: 0,
              duration: 130,
              useNativeDriver: isNative
            })
          ]
    ).start();
  }, [menuOpen, slideAnim, opacityAnim, isNative]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const bottomInset = Platform.OS === "web" ? 0 : Math.max(insets.bottom, 6);
  const barHeight = 60 + bottomInset;

  const canAccessAdmin = Boolean(
    user && (user.role === "super_admin" || user.role === "admin" || user.role === "hod" || user.role === "manager")
  );

  const canAccessEnquiries = Boolean(
    user &&
      (user.role === "super_admin" ||
        user.role === "admin" ||
        user.role === "hod" ||
        user.role === "manager" ||
        user.role === "sales_executive" ||
        user.canViewEnquiries)
  );

  const canAccessStock = Boolean(
    user &&
      (user.role === "super_admin" ||
        user.role === "admin" ||
        user.role === "hod" ||
        user.role === "manager" ||
        user.role === "store_incharge" ||
        user.canManageStock)
  );

  const isSuperAdmin = user?.role === "super_admin";

  const tabs = useMemo<
    {
      label: string;
      route: string;
      iconOutline: keyof typeof Ionicons.glyphMap;
      iconActive: keyof typeof Ionicons.glyphMap;
      badge?: number;
    }[]
  >(() => {
    const r = user?.role;

    if (r === "qc") {
      return [
        {
          label: "QC Orders",
          route: "/qc",
          iconOutline: "checkmark-done-circle-outline" as const,
          iconActive: "checkmark-done-circle" as const
        }
      ];
    }

    if (r === "store_incharge") {
      return [
        {
          label: "Billing",
          route: "/store-incharge",
          iconOutline: "receipt-outline" as const,
          iconActive: "receipt" as const
        },
        {
          label: "Stock & Assets",
          route: "/admin-assets",
          iconOutline: "cube-outline" as const,
          iconActive: "cube" as const
        },
        {
          label: "Alerts",
          route: "/team-hub",
          iconOutline: "notifications-outline" as const,
          iconActive: "notifications" as const
        }
      ];
    }

    if (r === "hod") {
      return [
        {
          label: "HoD",
          route: "/hod",
          iconOutline: "grid-outline" as const,
          iconActive: "grid" as const
        },
        {
          label: "Enquiries",
          route: "/enquiries",
          iconOutline: "document-text-outline" as const,
          iconActive: "document-text" as const,
          badge: enquiriesBadge
        },
        {
          label: "Stock & Assets",
          route: "/admin-assets",
          iconOutline: "cube-outline" as const,
          iconActive: "cube" as const
        },
        {
          label: "Approvals",
          route: "/parts-edit",
          iconOutline: "create-outline" as const,
          iconActive: "create" as const
        },
        {
          label: "Alerts",
          route: "/team-hub",
          iconOutline: "notifications-outline" as const,
          iconActive: "notifications" as const
        }
      ];
    }

    if (r === "manager" || r === "admin") {
      return [
        {
          label: "Home",
          route: "/",
          iconOutline: "home-outline" as const,
          iconActive: "home" as const
        },
        {
          label: "Enquiries",
          route: "/enquiries",
          iconOutline: "document-text-outline" as const,
          iconActive: "document-text" as const,
          badge: enquiriesBadge
        },
        {
          label: "QC",
          route: "/qc",
          iconOutline: "checkmark-done-circle-outline" as const,
          iconActive: "checkmark-done-circle" as const
        },
        {
          label: "Billing",
          route: "/store-incharge",
          iconOutline: "receipt-outline" as const,
          iconActive: "receipt" as const
        },
        {
          label: "Stock & Assets",
          route: "/admin-assets",
          iconOutline: "cube-outline" as const,
          iconActive: "cube" as const
        }
      ];
    }

    return [
      {
        label: "Home",
        route: "/",
        iconOutline: "home-outline" as const,
        iconActive: "home" as const
      },
      {
        label: "New Enquiry",
        route: "/enquiry",
        iconOutline: "person-add-outline" as const,
        iconActive: "person-add" as const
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
      ...(canAccessStock
        ? [
            {
              label: "Stock & Assets",
              route: "/admin-assets",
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
    ];
  }, [user?.role, canAccessAdmin, canAccessEnquiries, canAccessStock, enquiriesBadge]);

  // Google-Drive-style vertical Speed Dial pills (top -> bottom ascending from "+")
  const speedDialActions = useMemo<SpeedDialAction[]>(() => {
    const items: SpeedDialAction[] = [];

    if (isSuperAdmin) {
      items.push({
        id: "admin",
        label: "Admin Console",
        route: "/admin",
        icon: "shield-checkmark-outline",
        pillBg: "#1E293B",
        iconColor: "#F8FAFC"
      });
      items.push({
        id: "branches",
        label: "Branches",
        route: "/admin-branches",
        icon: "business-outline",
        pillBg: "#1E293B",
        iconColor: "#38BDF8"
      });
    }

    if (isSuperAdmin || user?.canViewUsers) {
      items.push({
        id: "users",
        label: "Staff & Users",
        route: "/admin-users",
        icon: "people-outline",
        pillBg: "#1E293B",
        iconColor: "#C084FC"
      });
    }

    if (isSuperAdmin || user?.canViewReports) {
      items.push({
        id: "reports",
        label: "Analytics & Reports",
        route: "/admin-reports",
        icon: "bar-chart-outline",
        pillBg: "#1E293B",
        iconColor: "#F472B6"
      });
    }

    if (isSuperAdmin || user?.role === "admin") {
      items.push({
        id: "vehicles",
        label: "Vehicle Master",
        route: "/admin-vehicles",
        icon: "car-sport-outline",
        pillBg: "#1E293B",
        iconColor: "#2DD4BF"
      });
    }

    if (isSuperAdmin || user?.canManageAccessoryPrices) {
      items.push({
        id: "accessories",
        label: "Accessory Master",
        route: "/admin-accessories",
        icon: "construct-outline",
        pillBg: "#1E293B",
        iconColor: "#FB7185"
      });
    }

    if (isSuperAdmin || (user?.role === "admin" && user?.canManageStock)) {
      items.push({
        id: "assets",
        label: "Asset Master",
        route: "/admin-assets",
        icon: "layers-outline",
        pillBg: "#1E293B",
        iconColor: "#60A5FA"
      });
    }

    if (canAccessStock) {
      items.push({
        id: "stock",
        label: "Stock & Inventory",
        route: "/admin-assets",
        icon: "cube-outline",
        pillBg: "#1E293B",
        iconColor: "#FBBF24"
      });
    }

    if (canAccessEnquiries) {
      items.push({
        id: "enquiries",
        label: "Customer Enquiries",
        route: "/enquiries",
        icon: "document-text-outline",
        pillBg: "#1E3A5F",
        iconColor: "#93C5FD",
        badge: enquiriesBadge
      });
    }

    if (user?.role !== "qc" && user?.role !== "store_incharge") {
      items.push({
        id: "enquiry",
        label: "New Enquiry",
        route: "/enquiry",
        icon: "person-add-outline",
        pillBg: "#D96B43",
        iconColor: "#FFFFFF"
      });
    }

    return items;
  }, [user, isSuperAdmin, canAccessEnquiries, enquiriesBadge]);

  // Hide on desktop (Navbar provides top nav) and when a role has <= 1 tab (e.g., QC)
  if (width >= 900 || tabs.length <= 1) return null;

  const dockBg = mode === "dark" ? "#18181D" : "#121215";
  const dockBorder = mode === "dark" ? "rgba(255, 255, 255, 0.10)" : "rgba(255, 255, 255, 0.08)";
  const activeColor = "#D96B43";
  const activeLabelColor = "#FFFFFF";
  const inactiveColor = "#94A3B8";

  const handleOpenModule = (route: string) => {
    playClickSound();
    setMenuOpen(false);
    router.push(route as any);
  };

  return (
    <>
      {/* Material Speed-Dial Vertical Pill Menu triggered by "+" */}
      {menuOpen ? (
        <Modal
          visible={true}
          transparent
          statusBarTranslucent
          animationType="none"
          onRequestClose={() => setMenuOpen(false)}
        >
          <View style={styles.modalRoot}>
            <Pressable
              style={styles.modalBackdrop}
              onPress={() => setMenuOpen(false)}
              accessibilityLabel="Close modules menu"
            />

            <Animated.View
              pointerEvents="box-none"
              style={[
                styles.speedDialContainer,
                {
                  bottom: barHeight + 14,
                  left: Math.max(16, insets.left + 12),
                  right: Math.max(16, insets.right + 12),
                  opacity: opacityAnim,
                  transform: [{ translateY: slideAnim }]
                }
              ]}
            >
              {/* Right-aligned vertical stack of self-contained pill buttons */}
              <ScrollView
                style={[
                  styles.speedDialScroll,
                  { maxHeight: Math.min(590, Math.max(180, height - barHeight - insets.top - 96)) }
                ]}
                contentContainerStyle={styles.speedDialStack}
                showsVerticalScrollIndicator={false}
              >
                {speedDialActions.map(action => {
                  const isCurrent = pathname === action.route;
                  return (
                    <Pressable
                      key={action.id}
                      onPress={() => handleOpenModule(action.route)}
                      style={({ pressed }) => [
                        styles.speedDialPill,
                        { backgroundColor: action.pillBg },
                        isCurrent && styles.speedDialPillActive,
                        pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] }
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={action.label}
                    >
                      <Ionicons name={action.icon} size={18} color={action.iconColor} />
                      <Text style={styles.speedDialLabel}>{action.label}</Text>
                      {action.badge && action.badge > 0 ? (
                        <View style={styles.speedDialBadge}>
                          <Text style={styles.speedDialBadgeText}>
                            {action.badge > 99 ? "99+" : action.badge}
                          </Text>
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Bottom-right Circular Close ("X") Button */}
              <Pressable
                onPress={() => setMenuOpen(false)}
                style={({ pressed }) => [
                  styles.speedDialCloseCircle,
                  pressed && { transform: [{ scale: 0.93 }], opacity: 0.9 }
                ]}
                accessibilityRole="button"
                accessibilityLabel="Close quick modules"
              >
                <Ionicons name="close" size={26} color="#FFFFFF" />
              </Pressable>
            </Animated.View>
          </View>
        </Modal>
      ) : null}

      {/* Separated Floating "+" Speed-Dial Squircle FAB at Bottom-Right (hidden for QC) */}
      {!menuOpen && user?.role !== "qc" && (
        <View
          pointerEvents="box-none"
          style={[
            styles.separatedFabWrapper,
            {
              bottom: barHeight + 14,
              right: Math.max(16, insets.right + 12)
            }
          ]}
        >
          <Pressable
            onPress={() => {
              playClickSound();
              setMenuOpen(true);
            }}
            style={({ pressed }) => [
              styles.separatedFabButton,
              pressed && { transform: [{ scale: 0.91 }], backgroundColor: "#C25A34" }
            ]}
            accessibilityRole="button"
            accessibilityLabel="Open Quick Modules"
          >
            <Ionicons name="add" size={28} color="#FFFFFF" />
          </Pressable>
        </View>
      )}

      {/* Full-Width Docked Bottom Navigation Bar (Original Icon + Label layout in Obsidian & Crimson) */}
      <View
        style={[
          styles.bar,
          {
            backgroundColor: dockBg,
            borderTopColor: dockBorder,
            height: barHeight,
            paddingBottom: bottomInset,
            paddingLeft:
              width >= 640 ? Math.max(insets.left, Math.round((width - 680) / 2)) : insets.left,
            paddingRight:
              width >= 640 ? Math.max(insets.right, Math.round((width - 680) / 2)) : insets.right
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
              style={({ pressed }) => [styles.tab, pressed && { opacity: 0.78 }]}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
            >
              <View
                style={[
                  styles.iconPillWrap,
                  isActive && styles.iconPillWrapActive
                ]}
              >
                <Ionicons
                  name={isActive ? tab.iconActive : tab.iconOutline}
                  size={20}
                  color={isActive ? activeColor : inactiveColor}
                />
                {tab.badge && tab.badge > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {tab.badge > 99 ? "99+" : tab.badge}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text
                style={[
                  styles.label,
                  { color: isActive ? activeLabelColor : inactiveColor },
                  isActive && styles.labelActive
                ]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  /* Speed-Dial Modal Overlay */
  modalRoot: {
    flex: 1
  },
  modalBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(2, 6, 23, 0.72)"
  },
  speedDialContainer: {
    position: "absolute",
    right: 16,
    left: 16,
    alignItems: "flex-end",
    zIndex: 200
  },
  speedDialScroll: {
    maxHeight: 590,
    marginBottom: 14,
    width: "100%"
  },
  speedDialStack: {
    alignItems: "flex-end",
    gap: 9,
    paddingVertical: 4
  },
  speedDialPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    ...Platform.select({
      web: {
        boxShadow: "0 8px 22px rgba(0, 0, 0, 0.35)",
        cursor: "pointer" as any
      },
      default: {
        shadowColor: "#000000",
        shadowOpacity: 0.34,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 5 },
        elevation: 8
      }
    })
  },
  speedDialPillActive: {
    borderColor: "rgba(255, 255, 255, 0.45)"
  },
  speedDialLabel: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 0.1
  },
  speedDialBadge: {
    backgroundColor: "#D96B43",
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center"
  },
  speedDialBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "900"
  },
  speedDialCloseCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "#D96B43",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)",
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      web: {
        boxShadow: "0 10px 24px rgba(220, 38, 38, 0.42)",
        cursor: "pointer" as any
      },
      default: {
        shadowColor: "#C25A34",
        shadowOpacity: 0.42,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
        elevation: 10
      }
    })
  },

  /* Separated Bottom-Right "+" Squircle FAB above the docked bar */
  separatedFabWrapper: {
    position: "absolute",
    right: 16,
    width: 56,
    height: 56,
    zIndex: 1010,
    ...Platform.select({
      web: {
        position: "fixed" as any
      }
    })
  },
  separatedFabButton: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "#D96B43",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.18)",
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      web: {
        boxShadow: "0 10px 24px rgba(220, 38, 38, 0.42)",
        cursor: "pointer" as any
      },
      default: {
        shadowColor: "#C25A34",
        shadowOpacity: 0.42,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
        elevation: 10
      }
    })
  },

  /* Full-width Obsidian & Crimson Docked Bottom Navigation Bar */
  bar: {
    flexDirection: "row",
    borderTopWidth: 1,
    alignItems: "center",
    justifyContent: "space-around",
    paddingTop: 5,
    zIndex: 1000,
    ...Platform.select({
      web: {
        position: "fixed" as any,
        bottom: 0,
        left: 0,
        right: 0,
        width: "100%",
        boxShadow: "0 -4px 18px rgba(2, 6, 23, 0.28)"
      },
      default: {
        elevation: 12
      }
    })
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 2,
    ...Platform.select({
      web: {
        cursor: "pointer" as any,
        userSelect: "none" as any
      }
    })
  },
  iconPillWrap: {
    position: "relative",
    width: 48,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center"
  },
  iconPillWrapActive: {
    backgroundColor: "rgba(217, 107, 67, 0.18)"
  },
  label: {
    fontSize: 11,
    fontWeight: "600",
    marginTop: 2
  },
  labelActive: {
    fontWeight: "800"
  },
  badge: {
    position: "absolute",
    top: -1,
    right: 4,
    backgroundColor: "#D96B43",
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#121215"
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 8.5,
    fontWeight: "900"
  }
});
