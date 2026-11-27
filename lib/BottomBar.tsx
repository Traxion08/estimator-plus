import React from "react";
import { View, Text, StyleSheet, Pressable, useWindowDimensions, Platform } from "react-native";
import { router, usePathname } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "./Theme";
import { AppUser } from "../data/store";

interface BottomBarProps {
  user: AppUser | null;
  enquiriesBadge?: number;
}

export function BottomBar({ user, enquiriesBadge = 0 }: BottomBarProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();

  // Hide on desktop since Navbar provides top navigation
  if (width >= 900) return null;

  const bottomInset = Platform.OS === "web" ? 0 : Math.max(insets.bottom, 6);

  const canAccessAdmin =
    user &&
    (user.role !== "user" ||
      user.canViewEnquiries ||
      user.canViewReports ||
      user.canViewUsers ||
      user.canManageAccessoryPrices ||
      user.canManageStock);

  const canAccessEnquiries = user?.role === "super_admin" || user?.canViewEnquiries;

  const tabs = [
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

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 58 + bottomInset,
          paddingBottom: bottomInset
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
            style={styles.tab}
            accessibilityRole="button"
            accessibilityLabel={tab.label}
          >
            <View style={styles.iconContainer}>
              <Ionicons
                name={isActive ? tab.iconActive : tab.iconOutline}
                size={22}
                color={isActive ? colors.primary : colors.muted}
              />
              {tab.badge && tab.badge > 0 ? (
                <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                  <Text style={styles.badgeText}>{tab.badge > 99 ? "99+" : tab.badge}</Text>
                </View>
              ) : null}
            </View>
            <Text
              style={[
                styles.label,
                { color: isActive ? colors.primary : colors.muted },
                isActive && styles.labelActive
              ]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    height: 60,
    borderTopWidth: 1,
    alignItems: "center",
    justifyContent: "space-around",
    paddingBottom: Platform.OS === "ios" ? 14 : 4,
    paddingTop: 4,
    ...Platform.select({
      web: {
        position: "sticky" as any,
        bottom: 0,
        boxShadow: "0 -2px 10px rgba(0, 0, 0, 0.04)"
      },
      default: {
        elevation: 8
      }
    })
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 4
  },
  iconContainer: {
    position: "relative",
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center"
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
    top: -2,
    right: -8,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center"
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "900"
  }
});
