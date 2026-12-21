import { router } from "expo-router";
import { View, Text, StyleSheet, Pressable, Animated, useWindowDimensions, Platform, Linking } from "react-native";
import { useEffect, useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  loadAccessories,
  loadSession,
  AppUser,
  loadEnquiries,
  loadStock,
  loadVehicles,
  loadUsers,
  loadBranches
} from "../data/store";
import { useTheme } from "../lib/Theme";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { BottomBar } from "../lib/BottomBar";
import { formatINR } from "../lib/QuotationPdf";

export default function Admin() {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();
  const isTablet = width >= 640;

  const [user, setUser] = useState<AppUser | null>(null);
  const [enquiryCount, setEnquiryCount] = useState(0);
  const [stockCount, setStockCount] = useState(0);
  const [vehicleCount, setVehicleCount] = useState(0);
  const [accessoryCount, setAccessoryCount] = useState(0);
  const [userCount, setUserCount] = useState(0);
  const [branchCount, setBranchCount] = useState(0);
  const [pipelineTotal, setPipelineTotal] = useState(0);

  useEffect(() => {
    loadSession().then(session => {
      setUser(session);
      const canOpen =
        session &&
        (session.role === "super_admin" || session.role === "admin");
      if (!canOpen) router.replace("/");
    });

    loadVehicles().then(items => setVehicleCount(items.length));
    loadAccessories().then(items => setAccessoryCount(items.length));
    loadEnquiries().then(items => {
      setEnquiryCount(items.length);
      setPipelineTotal(items.reduce((s, i) => s + i.total, 0));
    });
    loadStock().then(items => setStockCount(items.reduce((tot, item) => tot + item.quantity, 0)));
    loadUsers().then(items => setUserCount(items.length));
    loadBranches().then(items => setBranchCount(items.length));
  }, []);

  const isSuperAdmin = user?.role === "super_admin";
  const isHoD = user?.role === "hod";

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar
        user={user}
        title={isSuperAdmin ? "Super Admin Console" : isHoD ? "HoD Console" : "Manager Workspace"}
        showBack
        scrollY={scrollY}
      />

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.scrollContainer,
          !isDesktop && { paddingTop: headerSpacer, paddingBottom: 108 },
          isDesktop && styles.desktopContainer
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Dealership Admin Header Card */}
        <View style={[styles.adminBanner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.bannerLeft}>
            <View style={styles.badgeRow}>
              <View style={[styles.roleBadge, { backgroundColor: colors.primaryLight }]}>
                <Ionicons name="shield-checkmark" size={13} color={colors.primary} />
                <Text style={[styles.roleBadgeText, { color: colors.primary }]}>
                  {isSuperAdmin ? "SUPER ADMIN ACCESS" : isHoD ? "HOD ACCESS" : "BRANCH MANAGEMENT"}
                </Text>
              </View>
              <Text style={[styles.staffEmail, { color: colors.muted }]}>{user?.email}</Text>
            </View>
            <Text style={[styles.bannerTitle, { color: colors.ink }]}>
              Master Configuration & Controls
            </Text>
            <Text style={[styles.bannerSub, { color: colors.muted }]}>
              Manage genuine vehicle compatibility, pricing structures, warehouse inventory, staff roles, and quotation reporting.
            </Text>

            <Pressable
              onPress={() => router.push("/team-hub")}
              style={({ pressed }) => [
                {
                  marginTop: 10,
                  alignSelf: "flex-start",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 10,
                  backgroundColor: colors.primary
                },
                pressed && { opacity: 0.85 }
              ]}
            >
              <Ionicons name="megaphone-outline" size={15} color="#FFFFFF" />
              <Text style={{ color: "#FFFFFF", fontSize: 12.5, fontWeight: "700" }}>
                Tasks, Broadcasts &amp; Notifications
              </Text>
            </Pressable>

            {isSuperAdmin && (
              <Pressable
                style={({ pressed }) => [
                  styles.portalBannerBtn,
                  { backgroundColor: colors.softPrimary, borderColor: colors.primary },
                  pressed && { opacity: 0.8 }
                ]}
                onPress={() => {
                  if (Platform.OS === 'web' && typeof window !== 'undefined') {
                    window.location.href = '/admin';
                  } else {
                    Linking.openURL('https://autobahnestimator.vercel.app/admin');
                  }
                }}
              >
                <Ionicons name="speedometer-outline" size={15} color={colors.primary} />
                <Text style={[styles.portalBannerBtnText, { color: colors.primary }]}>
                  Launch Live Infrastructure & Database Telemetry
                </Text>
                <Ionicons name="open-outline" size={14} color={colors.primary} />
              </Pressable>
            )}
          </View>

          <View style={[styles.pipelineBox, { backgroundColor: colors.surfaceSubtle }]}>
            <Text style={[styles.pipeLabel, { color: colors.muted }]}>ESTIMATED PIPELINE</Text>
            <Text style={[styles.pipeValue, { color: colors.primary }]}>{formatINR(pipelineTotal)}</Text>
            <Text style={[styles.pipeSub, { color: colors.muted }]}>{enquiryCount} Customer Enquiries</Text>
          </View>
        </View>

        {/* Master Workspaces Grid */}
        <Text style={[styles.sectionHeading, { color: colors.muted }]}>MASTER DATA & MODULES</Text>

        <View style={styles.grid}>
          {/* Web Admin Portal & System Health (Super Admin Only) */}
          {isSuperAdmin && (
            <Pressable
              style={({ pressed }) => [
                styles.moduleCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { transform: [{ translateY: -2 }] }
              ]}
              onPress={() => {
                if (Platform.OS === 'web' && typeof window !== 'undefined') {
                  window.location.href = '/admin';
                } else {
                  Linking.openURL('https://autobahnestimator.vercel.app/admin');
                }
              }}
            >
              <View style={[styles.iconBox, { backgroundColor: colors.softPrimary }]}>
                <Ionicons name="hardware-chip-outline" size={24} color={colors.primary} />
              </View>
              <View style={styles.cardInfo}>
                <Text style={[styles.moduleTitle, { color: colors.ink }]}>Control Portal & System Health</Text>
                <Text style={[styles.moduleDesc, { color: colors.muted }]}>
                  Next.js infrastructure telemetry, Supabase database clusters, and online user presence
                </Text>
              </View>
              <View style={[styles.countTag, { backgroundColor: colors.softPrimary }]}>
                <Text style={[styles.countTagText, { color: colors.primary, fontWeight: "700" }]}>Portal ↗</Text>
              </View>
            </Pressable>
          )}

          {/* Vehicles Master */}
          {user?.role !== "user" && (
            <Pressable
              style={({ pressed }) => [
                styles.moduleCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { transform: [{ translateY: -2 }] }
              ]}
              onPress={() => router.push("/admin-vehicles")}
            >
              <View style={[styles.iconBox, { backgroundColor: colors.infoLight }]}>
                <Ionicons name="car-sport" size={24} color={colors.info} />
              </View>
              <View style={styles.cardInfo}>
                <Text style={[styles.moduleTitle, { color: colors.ink }]}>Vehicle Master</Text>
                <Text style={[styles.moduleDesc, { color: colors.muted }]}>
                  Manage Mahindra models, variants, fuel, and transmission compatibility
                </Text>
              </View>
              <View style={styles.countTag}>
                <Text style={[styles.countTagText, { color: colors.info }]}>{vehicleCount} Models</Text>
              </View>
            </Pressable>
          )}

          {/* Accessories Master */}
          {(isSuperAdmin || user?.canManageAccessoryPrices) && (
            <Pressable
              style={({ pressed }) => [
                styles.moduleCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { transform: [{ translateY: -2 }] }
              ]}
              onPress={() => router.push("/admin-accessories")}
            >
              <View style={[styles.iconBox, { backgroundColor: colors.primaryLight }]}>
                <Ionicons name="construct-outline" size={24} color={colors.primary} />
              </View>
              <View style={styles.cardInfo}>
                <Text style={[styles.moduleTitle, { color: colors.ink }]}>Accessory Master</Text>
                <Text style={[styles.moduleDesc, { color: colors.muted }]}>
                  Edit selling prices, fitment charges, GST %, and category tags
                </Text>
              </View>
              <View style={styles.countTag}>
                <Text style={[styles.countTagText, { color: colors.primary }]}>
                  {accessoryCount} Items
                </Text>
              </View>
            </Pressable>
          )}

          {/* Stock & Inventory */}
          {(isSuperAdmin || user?.role === "admin" || user?.canManageStock) && (
            <Pressable
              style={({ pressed }) => [
                styles.moduleCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { transform: [{ translateY: -2 }] }
              ]}
              onPress={() => router.push("/admin-stock")}
            >
              <View style={[styles.iconBox, { backgroundColor: colors.warningLight }]}>
                <Ionicons name="cube-outline" size={24} color={colors.warning} />
              </View>
              <View style={styles.cardInfo}>
                <Text style={[styles.moduleTitle, { color: colors.ink }]}>Stock & Inventory</Text>
                <Text style={[styles.moduleDesc, { color: colors.muted }]}>
                  Log received supplier shipments, track stock levels, and CSV inward
                </Text>
              </View>
              <View style={styles.countTag}>
                <Text style={[styles.countTagText, { color: colors.warning }]}>
                  {stockCount} Units
                </Text>
              </View>
            </Pressable>
          )}

          {/* Asset & Parts Master (Stock Management) */}
          {(isSuperAdmin || user?.role === "admin" || user?.canManageStock) && (
            <Pressable
              style={({ pressed }) => [
                styles.moduleCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { transform: [{ translateY: -2 }] }
              ]}
              onPress={() => router.push("/admin-assets")}
            >
              <View style={[styles.iconBox, { backgroundColor: "rgba(59, 130, 246, 0.15)" }]}>
                <Ionicons name="layers-outline" size={24} color="#3B82F6" />
              </View>
              <View style={styles.cardInfo}>
                <Text style={[styles.moduleTitle, { color: colors.ink }]}>Asset & Stock Master</Text>
                <Text style={[styles.moduleDesc, { color: colors.muted }]}>
                  Manage Passenger, Commercial fleet, EV stock, X-MART parts, and quick movements
                </Text>
              </View>
              <View style={styles.countTag}>
                <Text style={[styles.countTagText, { color: "#3B82F6" }]}>
                  Active System
                </Text>
              </View>
            </Pressable>
          )}

          {/* Customer Enquiries */}
          {(isSuperAdmin || user?.canViewEnquiries) && (
            <Pressable
              style={({ pressed }) => [
                styles.moduleCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { transform: [{ translateY: -2 }] }
              ]}
              onPress={() => router.push("/enquiries")}
            >
              <View style={[styles.iconBox, { backgroundColor: colors.successLight }]}>
                <Ionicons name="document-text-outline" size={24} color={colors.success} />
              </View>
              <View style={styles.cardInfo}>
                <Text style={[styles.moduleTitle, { color: colors.ink }]}>Customer Enquiries</Text>
                <Text style={[styles.moduleDesc, { color: colors.muted }]}>
                  Review quotations, follow-up calls, print invoices, and WhatsApp quotes
                </Text>
              </View>
              <View style={styles.countTag}>
                <Text style={[styles.countTagText, { color: colors.success }]}>
                  {enquiryCount} Quotes
                </Text>
              </View>
            </Pressable>
          )}

          {/* Users & Permissions */}
          {(isSuperAdmin || user?.canViewUsers) && (
            <Pressable
              style={({ pressed }) => [
                styles.moduleCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { transform: [{ translateY: -2 }] }
              ]}
              onPress={() => router.push("/admin-users")}
            >
              <View style={[styles.iconBox, { backgroundColor: "#F3E8FF" }]}>
                <Ionicons name="people-outline" size={24} color="#7C3AED" />
              </View>
              <View style={styles.cardInfo}>
                <Text style={[styles.moduleTitle, { color: colors.ink }]}>Users & Showroom Locations</Text>
                <Text style={[styles.moduleDesc, { color: colors.muted }]}>
                  Configure staff logins, password reset, role matrix, and branch location assignments
                </Text>
              </View>
              <View style={styles.countTag}>
                <Text style={[styles.countTagText, { color: "#7C3AED" }]}>{userCount} Accounts</Text>
              </View>
            </Pressable>
          )}

          {/* Dealership Branches */}
          {isSuperAdmin && (
            <Pressable
              style={({ pressed }) => [
                styles.moduleCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { transform: [{ translateY: -2 }] }
              ]}
              onPress={() => router.push("/admin-branches")}
            >
              <View style={[styles.iconBox, { backgroundColor: "#E0F2FE" }]}>
                <Ionicons name="business-outline" size={24} color="#0284C7" />
              </View>
              <View style={styles.cardInfo}>
                <Text style={[styles.moduleTitle, { color: colors.ink }]}>Dealership Branches & Locations</Text>
                <Text style={[styles.moduleDesc, { color: colors.muted }]}>
                  Add and configure showroom branches, service centres, and phone numbers
                </Text>
              </View>
              <View style={styles.countTag}>
                <Text style={[styles.countTagText, { color: "#0284C7" }]}>
                  {branchCount} Branches
                </Text>
              </View>
            </Pressable>
          )}

          {/* Reports & Analytics */}
          {(isSuperAdmin || user?.canViewReports) && (
            <Pressable
              style={({ pressed }) => [
                styles.moduleCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { transform: [{ translateY: -2 }] }
              ]}
              onPress={() => router.push("/admin-reports")}
            >
              <View style={[styles.iconBox, { backgroundColor: "#FCE7F3" }]}>
                <Ionicons name="bar-chart-outline" size={24} color="#DB2777" />
              </View>
              <View style={styles.cardInfo}>
                <Text style={[styles.moduleTitle, { color: colors.ink }]}>Analytics & Reports</Text>
                <Text style={[styles.moduleDesc, { color: colors.muted }]}>
                  Sales representative performance, pipeline metrics, and conversion rates
                </Text>
              </View>
              <View style={styles.countTag}>
                <Text style={[styles.countTagText, { color: "#DB2777" }]}>Analytics</Text>
              </View>
            </Pressable>
          )}

          {/* Mobile App Distribution (APK) - Web Only */}
          {Platform.OS === "web" && (
            <Pressable
              style={({ pressed }) => [
                styles.moduleCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { transform: [{ translateY: -2 }] }
              ]}
              onPress={() => router.push("/download")}
            >
              <View style={[styles.iconBox, { backgroundColor: "rgba(16, 185, 129, 0.12)" }]}>
                <Ionicons name="logo-android" size={24} color="#10B981" />
              </View>
              <View style={styles.cardInfo}>
                <Text style={[styles.moduleTitle, { color: colors.ink }]}>Mobile App (.APK)</Text>
                <Text style={[styles.moduleDesc, { color: colors.muted }]}>
                  Distribute Android APK download link and QR code to dealership sales executives
                </Text>
              </View>
              <View style={styles.countTag}>
                <Text style={[styles.countTagText, { color: "#10B981" }]}>Direct Install</Text>
              </View>
            </Pressable>
          )}
        </View>
      </Animated.ScrollView>

      <BottomBar user={user} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1
  },
  scrollContainer: {
    padding: 16,
    paddingBottom: 60
  },
  desktopContainer: {
    maxWidth: 1200,
    width: "100%",
    alignSelf: "center",
    padding: 24
  },
  adminBanner: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    marginBottom: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 16
  },
  bannerLeft: {
    flex: 1,
    minWidth: 220
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
    flexWrap: "wrap"
  },
  roleBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6
  },
  roleBadgeText: {
    fontSize: 10.5,
    fontWeight: "900",
    letterSpacing: 0.5
  },
  staffEmail: {
    fontSize: 12
  },
  bannerTitle: {
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.4
  },
  bannerSub: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 19,
    maxWidth: 540
  },
  portalBannerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    marginTop: 14,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1
  },
  portalBannerBtnText: {
    fontSize: 12,
    fontWeight: "700"
  },
  pipelineBox: {
    padding: 16,
    borderRadius: 14,
    minWidth: 180,
    alignItems: "flex-end"
  },
  pipeLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  pipeValue: {
    fontSize: 24,
    fontWeight: "900",
    marginTop: 2
  },
  pipeSub: {
    fontSize: 11,
    marginTop: 2
  },
  sectionHeading: {
    fontSize: 11.5,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 14
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14
  },
  moduleCard: {
    flexGrow: 1,
    flexBasis: 300,
    minWidth: 0,
    width: "100%",
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2
  },
  iconBox: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center"
  },
  cardInfo: {
    flex: 1
  },
  moduleTitle: {
    fontSize: 16,
    fontWeight: "800"
  },
  moduleDesc: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3
  },
  countTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: "transparent"
  },
  countTagText: {
    fontSize: 12,
    fontWeight: "800"
  }
});
