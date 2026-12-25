import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  Modal,
  Pressable,
  Text,
  View,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  Platform,
  Linking
} from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppUser, clearSession, Branch, loadBranches } from "../data/store";
import { useTheme } from "./Theme";
import { ThemeSwitch } from "./ThemeSwitch";

export function ProfileDrawer({ user }: { user: AppUser | null }) {
  const [open, setOpen] = useState(false);
  const [userBranch, setUserBranch] = useState<Branch | null>(null);
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDesktop = width >= 768;
  const drawerWidth = Math.min(400, width * 0.88);
  const slideX = useRef(new Animated.Value(drawerWidth)).current;

  useEffect(() => {
    loadBranches().then(branches => {
      const found = branches.find(b => b.id === user?.branchId);
      if (found) {
        setUserBranch(found);
      } else if (user?.role === "super_admin") {
        setUserBranch({
          id: "all",
          name: "All Dealership Locations",
          city: "Kerala Flagship",
          active: true
        });
      }
    });
  }, [user]);

  const closeDrawer = () => {
    Animated.timing(slideX, {
      toValue: drawerWidth,
      duration: 220,
      useNativeDriver: true
    }).start(() => setOpen(false));
  };

  useEffect(() => {
    if (open) {
      slideX.setValue(drawerWidth);
      Animated.timing(slideX, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true
      }).start();
    }
  }, [open, slideX, drawerWidth]);

  const signOut = async () => {
    closeDrawer();
    await clearSession();
    router.replace("/login");
  };

  const getInitials = (name?: string) => {
    if (!name) return "U";
    const parts = name.trim().split(" ");
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  const roleLabel =
    user?.role === "super_admin"
      ? "Super Admin"
      : user?.role === "hod"
      ? "HOD"
      : user?.role === "manager"
      ? "Manager"
      : user?.role === "admin"
      ? "Branch Admin"
      : user?.role === "qc"
      ? "Quality Control"
      : user?.role === "store_incharge"
      ? "Store In-Charge"
      : "Sales Executive";

  const canAccessAdmin = Boolean(
    user && (user.role === "super_admin" || user.role === "admin" || user.role === "hod" || user.role === "manager")
  );

  const canAccessEnquiries =
    Boolean(user && (user.role === "super_admin" || user.canViewEnquiries));

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open user menu"
        style={({ pressed }) => [
          styles.profileButton,
          !isDesktop && styles.profileButtonMobile,
          { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
          pressed && { opacity: 0.8 }
        ]}
        onPress={() => setOpen(true)}
      >
        <View style={[styles.avatarCircle, { backgroundColor: colors.primary }]}>
          <Text style={styles.avatarText}>{getInitials(user?.name)}</Text>
        </View>
        {isDesktop && (
          <View style={styles.userLabelWrap}>
            <Text style={[styles.userNameShort, { color: colors.ink }]} numberOfLines={1}>
              {user?.name || "User"}
            </Text>
            {(user?.name || "").trim().toLowerCase() !== roleLabel.toLowerCase() && (
              <Text style={[styles.userRoleShort, { color: colors.muted }]} numberOfLines={1}>
                {roleLabel}
              </Text>
            )}
          </View>
        )}
      </Pressable>

      <Modal visible={open} transparent statusBarTranslucent animationType="fade" onRequestClose={closeDrawer}>
        <View style={styles.overlay}>
          <Pressable style={styles.dismiss} onPress={closeDrawer} />
          <Animated.View
            style={[
              styles.drawer,
              {
                width: drawerWidth,
                backgroundColor: colors.surface,
                borderLeftColor: colors.border,
                paddingTop: Math.max(24, insets.top + 12),
                paddingBottom: Math.max(16, insets.bottom + 8),
                paddingRight: Math.max(24, insets.right + 16),
                transform: [{ translateX: slideX }]
              }
            ]}
          >
            {/* Drawer Header */}
            <View style={styles.drawerHeader}>
              <View style={[styles.largeAvatar, { backgroundColor: colors.primary }]}>
                <Text style={styles.largeAvatarText}>{getInitials(user?.name)}</Text>
              </View>
              <View style={styles.identity}>
                <Text style={[styles.name, { color: colors.ink }]}>{user?.name || "User"}</Text>
                <Text style={[styles.email, { color: colors.muted }]}>{user?.email || ""}</Text>
                <View style={[styles.badge, { backgroundColor: colors.primaryLight }]}>
                  <Text style={[styles.badgeText, { color: colors.primary }]}>{roleLabel}</Text>
                </View>
                {userBranch && (
                  <View style={styles.branchLocationRow}>
                    <Ionicons name="location" size={12} color={colors.primary} />
                    <Text style={[styles.branchLocationText, { color: colors.muted }]} numberOfLines={1}>
                      {userBranch.name} • {userBranch.city}
                    </Text>
                  </View>
                )}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close user menu"
                onPress={closeDrawer}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceSubtle }]}
              >
                <Ionicons name="close" size={20} color={colors.ink} />
              </Pressable>
            </View>

            <View style={[styles.rule, { backgroundColor: colors.border }]} />

            {/* Menu Items - Scrollable so it never overflows or gets stuck */}
            <ScrollView
              style={styles.drawerScrollView}
              contentContainerStyle={styles.drawerScrollContent}
              showsVerticalScrollIndicator={true}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.menuList}>
                {user?.role === "qc" ? (
                  <Pressable
                    style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceSubtle }]}
                    onPress={() => {
                      closeDrawer();
                      router.push("/qc");
                    }}
                  >
                    <View style={[styles.menuIconBox, { backgroundColor: colors.surfaceSubtle }]}>
                      <Ionicons name="checkmark-done-circle-outline" size={18} color={colors.primary} />
                    </View>
                    <Text style={[styles.menuText, { color: colors.ink }]}>QC Orders</Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                  </Pressable>
                ) : user?.role === "store_incharge" ? (
                  <>
                    <Pressable
                      style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceSubtle }]}
                      onPress={() => {
                        closeDrawer();
                        router.push("/store-incharge");
                      }}
                    >
                      <View style={[styles.menuIconBox, { backgroundColor: colors.surfaceSubtle }]}>
                        <Ionicons name="receipt-outline" size={18} color={colors.primary} />
                      </View>
                      <Text style={[styles.menuText, { color: colors.ink }]}>Billing</Text>
                      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                    </Pressable>
                    <Pressable
                      style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceSubtle }]}
                      onPress={() => {
                        closeDrawer();
                        router.push("/admin-assets");
                      }}
                    >
                      <View style={[styles.menuIconBox, { backgroundColor: colors.surfaceSubtle }]}>
                        <Ionicons name="cube-outline" size={18} color={colors.primary} />
                      </View>
                      <Text style={[styles.menuText, { color: colors.ink }]}>Stock &amp; Assets</Text>
                      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                    </Pressable>
                    <Pressable
                      style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceSubtle }]}
                      onPress={() => {
                        closeDrawer();
                        router.push("/team-hub");
                      }}
                    >
                      <View style={[styles.menuIconBox, { backgroundColor: colors.surfaceSubtle }]}>
                        <Ionicons name="notifications-outline" size={18} color={colors.primary} />
                      </View>
                      <Text style={[styles.menuText, { color: colors.ink }]}>Alerts</Text>
                      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                    </Pressable>
                  </>
                ) : (
                <>
                <Pressable
                  style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceSubtle }]}
                  onPress={() => {
                    closeDrawer();
                    router.push("/");
                  }}
                >
                  <View style={[styles.menuIconBox, { backgroundColor: colors.surfaceSubtle }]}>
                    <Ionicons name="speedometer-outline" size={18} color={colors.primary} />
                  </View>
                  <Text style={[styles.menuText, { color: colors.ink }]}>Dashboard</Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                </Pressable>

                <Pressable
                  style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceSubtle }]}
                  onPress={() => {
                    closeDrawer();
                    router.push("/estimate");
                  }}
                >
                  <View style={[styles.menuIconBox, { backgroundColor: colors.surfaceSubtle }]}>
                    <Ionicons name="calculator-outline" size={18} color={colors.primary} />
                  </View>
                  <Text style={[styles.menuText, { color: colors.ink }]}>New Estimate</Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                </Pressable>

                {canAccessEnquiries && (
                  <Pressable
                    style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceSubtle }]}
                    onPress={() => {
                      closeDrawer();
                      router.push("/enquiries");
                    }}
                  >
                    <View style={[styles.menuIconBox, { backgroundColor: colors.surfaceSubtle }]}>
                      <Ionicons name="document-text-outline" size={18} color={colors.primary} />
                    </View>
                    <Text style={[styles.menuText, { color: colors.ink }]}>Customer Enquiries</Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                  </Pressable>
                )}

                {(user?.role === "super_admin" || (user?.role === "admin" && user?.canManageStock)) && (
                  <Pressable
                    style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceSubtle }]}
                    onPress={() => {
                      closeDrawer();
                      router.push("/admin-assets");
                    }}
                  >
                    <View style={[styles.menuIconBox, { backgroundColor: colors.surfaceSubtle }]}>
                      <Ionicons name="layers-outline" size={18} color="#3B82F6" />
                    </View>
                    <Text style={[styles.menuText, { color: colors.ink }]}>Stock & Asset Master</Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                  </Pressable>
                )}

                {user?.role === "user" && user?.canManageStock && (
                  <Pressable
                    style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceSubtle }]}
                    onPress={() => {
                      closeDrawer();
                      router.push("/admin-stock");
                    }}
                  >
                    <View style={[styles.menuIconBox, { backgroundColor: colors.surfaceSubtle }]}>
                      <Ionicons name="cube-outline" size={18} color="#F59E0B" />
                    </View>
                    <Text style={[styles.menuText, { color: colors.ink }]}>Stock & Inventory</Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                  </Pressable>
                )}

                {user?.role === "super_admin" && (
                  <>
                    <Pressable
                      style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceSubtle }]}
                      onPress={() => {
                        closeDrawer();
                        router.push("/admin-users");
                      }}
                    >
                      <View style={[styles.menuIconBox, { backgroundColor: colors.surfaceSubtle }]}>
                        <Ionicons name="people-outline" size={18} color={colors.primary} />
                      </View>
                      <Text style={[styles.menuText, { color: colors.ink }]}>Staff & Locations</Text>
                      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                    </Pressable>
                    <Pressable
                      style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceSubtle }]}
                      onPress={() => {
                        closeDrawer();
                        router.push("/admin-branches");
                      }}
                    >
                      <View style={[styles.menuIconBox, { backgroundColor: colors.surfaceSubtle }]}>
                        <Ionicons name="business-outline" size={18} color={colors.primary} />
                      </View>
                      <Text style={[styles.menuText, { color: colors.ink }]}>Dealership Branches</Text>
                      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                    </Pressable>
                  </>
                )}

                {user?.role === "super_admin" && (
                  <Pressable
                    style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceSubtle }]}
                    onPress={() => {
                      closeDrawer();
                      router.push("/admin");
                    }}
                  >
                    <View style={[styles.menuIconBox, { backgroundColor: colors.surfaceSubtle }]}>
                      <Ionicons name="settings-outline" size={18} color={colors.primary} />
                    </View>
                    <Text style={[styles.menuText, { color: colors.ink }]}>Admin Console</Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                  </Pressable>
                )}

                {user?.role === "super_admin" && (
                  <Pressable
                    style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceSubtle }]}
                    onPress={() => {
                      closeDrawer();
                      if (Platform.OS === "web" && typeof window !== "undefined") {
                        window.location.href = "/admin";
                      } else {
                        Linking.openURL("https://autobahnestimator.vercel.app/admin");
                      }
                    }}
                  >
                    <View style={[styles.menuIconBox, { backgroundColor: colors.surfaceSubtle }]}>
                      <Ionicons name="speedometer-outline" size={18} color={colors.primary} />
                    </View>
                    <Text style={[styles.menuText, { color: colors.ink }]}>Web Admin Dashboard</Text>
                    <Ionicons name="open-outline" size={16} color={colors.muted} />
                  </Pressable>
                )}

                {Platform.OS === "web" && (
                  <Pressable
                    style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceSubtle }]}
                    onPress={() => {
                      closeDrawer();
                      router.push("/download");
                    }}
                  >
                    <View style={[styles.menuIconBox, { backgroundColor: colors.surfaceSubtle }]}>
                      <Ionicons name="download-outline" size={18} color="#DC2626" />
                    </View>
                    <Text style={[styles.menuText, { color: colors.ink }]}>Download Android App</Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                  </Pressable>
                )}

                </>
                )}
              </View>
            </ScrollView>

            {/* Sign Out */}
            <Pressable
              style={({ pressed }) => [
                styles.signOutBtn,
                { backgroundColor: colors.primaryLight, borderColor: colors.primary },
                pressed && { opacity: 0.8 }
              ]}
              onPress={signOut}
            >
              <Ionicons name="log-out-outline" size={18} color={colors.primary} />
              <Text style={[styles.signOutText, { color: colors.primary }]}>Sign out of account</Text>
            </Pressable>
          </Animated.View>
        </View>
      </Modal>

    </>
  );
}

const styles = StyleSheet.create({
  profileButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 38,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 20,
    borderWidth: 1
  },
  profileButtonMobile: {
    width: 38,
    height: 38,
    paddingHorizontal: 0,
    paddingVertical: 0,
    borderRadius: 19,
    justifyContent: "center"
  },
  avatarCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center"
  },
  avatarText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
    ...Platform.select({
      android: {
        includeFontPadding: false
      }
    }),
    textAlign: "center"
  },
  userLabelWrap: {
    paddingRight: 6
  },
  userNameShort: {
    fontSize: 13,
    fontWeight: "700"
  },
  userRoleShort: {
    fontSize: 10,
    fontWeight: "600"
  },
  overlay: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "flex-end"
  },
  dismiss: {
    flex: 1
  },
  drawer: {
    height: "100%",
    padding: 24,
    borderLeftWidth: 1,
    ...Platform.select({
      web: {
        boxShadow: "-8px 0 24px rgba(0, 0, 0, 0.15)"
      },
      default: {
        elevation: 16
      }
    })
  },
  drawerHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginTop: 12
  },
  largeAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center"
  },
  largeAvatarText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "900"
  },
  identity: {
    flex: 1
  },
  name: {
    fontSize: 16,
    fontWeight: "800"
  },
  email: {
    fontSize: 12,
    marginTop: 2
  },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 6
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase"
  },
  branchLocationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6
  },
  branchLocationText: {
    fontSize: 11,
    fontWeight: "600"
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center"
  },
  rule: {
    height: 1,
    marginVertical: 16
  },
  drawerScrollView: {
    flex: 1,
    marginHorizontal: -8,
    paddingHorizontal: 8
  },
  drawerScrollContent: {
    paddingBottom: 20
  },
  menuList: {
    gap: 4
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 10
  },
  menuIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  menuText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700"
  },
  signOutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16
  },
  signOutText: {
    fontSize: 14,
    fontWeight: "800"
  }
});
