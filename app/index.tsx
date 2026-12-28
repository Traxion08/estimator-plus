import { useEffect, useState, useMemo } from "react";
import { router } from "expo-router";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  useWindowDimensions,
  Platform,
  Linking
} from "react-native";
import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  AppUser,
  Branch,
  CustomerEnquiry,
  loadBranches,
  loadEnquiries,
  loadSession,
  loadStock,
  loadVehicles,
  loadAccessories,
  Vehicle,
  subscribeToRealtime
} from "../data/store";
import { useTheme } from "../lib/Theme";
import { playClickSound } from "../lib/feedback";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { BottomBar } from "../lib/BottomBar";
import { formatINR } from "../lib/QuotationPdf";
import { getCurrentMonthKey, loadTargets, SalesTarget } from "../data/targets";
import { BrandLogo } from "../lib/BrandLogo";

export default function Home() {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();
  const isTablet = width >= 640;

  const [user, setUser] = useState<AppUser | null>(null);
  const [enquiries, setEnquiries] = useState<CustomerEnquiry[]>([]);
  const [stockTotal, setStockTotal] = useState(0);
  const [vehicleList, setVehicleList] = useState<Vehicle[]>([]);
  const [accessoriesCount, setAccessoriesCount] = useState(0);
  const [branchesList, setBranchesList] = useState<Branch[]>([]);
  const [monthTargets, setMonthTargets] = useState<SalesTarget[]>([]);

  useEffect(() => {
    loadSession().then((session) => {
      if (session?.role === "store_incharge") {
        router.replace("/store-incharge");
        return;
      }
      if (session?.role === "qc") {
        router.replace("/qc");
        return;
      }
      setUser(session);
    });
    loadEnquiries().then(setEnquiries);
    loadStock().then(items => setStockTotal(items.reduce((s, i) => s + i.quantity, 0)));
    loadVehicles().then(setVehicleList);
    loadAccessories().then(items => setAccessoriesCount(items.length));
    loadBranches().then(setBranchesList);
    loadTargets(getCurrentMonthKey()).then(setMonthTargets);

    // Live real-time sync across web & mobile devices
    const unsubscribe = subscribeToRealtime((table) => {
      if (table === "enquiries") loadEnquiries().then(setEnquiries);
      if (table === "stock_records") loadStock().then(items => setStockTotal(items.reduce((s, i) => s + i.quantity, 0)));
      if (table === "vehicles") loadVehicles().then(setVehicleList);
      if (table === "accessories") loadAccessories().then(items => setAccessoriesCount(items.length));
      if (table === "branches") loadBranches().then(setBranchesList);
    });

    return unsubscribe;
  }, []);

  const currentBranchLabel = useMemo(() => {
    if (!user) return "Autobahn Mahindra Dealership";
    const userBranch = branchesList.find(b => b.id === user.branchId);
    if (userBranch) {
      return `${userBranch.name} • ${userBranch.city}`;
    }
    if (user.role === "super_admin") {
      return "All Dealership Branches • Kerala Flagship";
    }
    return "Autobahn Q1 • Kochi";
  }, [user, branchesList]);

  const dueFollowUps = enquiries.filter(
    e => e.status === "follow_up" && e.followUpAt && new Date(e.followUpAt).getTime() <= Date.now() + 86400000
  );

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

  const totalPipelineValue = enquiries.reduce((sum, e) => sum + e.total, 0);
  const canSeePipeline = Boolean(
    user && (user.role === "super_admin" || user.role === "admin" || user.role === "hod" || user.role === "manager")
  );
  const currentMonthKey = getCurrentMonthKey();
  const myTargetObj = monthTargets.find(
    (t) =>
      (t.scope === "executive" && String(t.userId) === String(user?.id)) ||
      (t.scope === "branch" && String(t.branchId) === String(user?.branchId))
  );
  const myTargetAmount = myTargetObj?.targetAmount || 0;
  const myAchievedAmount = enquiries
    .filter((e) => {
      const s = String(e.status || "").toLowerCase();
      const isBilled = s === "billed" || s === "closed";
      const inMonth = (e.updatedAt || e.createdAt || "").slice(0, 7) === currentMonthKey;
      const isMine =
        String((e as any).createdById || "") === String(user?.id || "") ||
        String(e.createdBy || "").toLowerCase() === String(user?.name || "").toLowerCase();
      return isBilled && inMonth && isMine;
    })
    .reduce((sum, e) => sum + (Number(e.total) || 0), 0);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} translucent backgroundColor="transparent" />
      <Navbar user={user} scrollY={scrollY} />

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.scrollContent,
          !isDesktop && { paddingTop: headerSpacer, paddingBottom: 108 },
          isDesktop && styles.desktopScrollContent
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Dealership Hero Banner with Logo */}
        <View style={styles.heroBanner}>
          {/* Dark gradient overlay section */}
          <View style={styles.heroLogoSection}>
            {/* Dealership badge */}
            <View style={styles.heroBadgeRow}>
              <View style={styles.heroDealerBadge}>
                <Ionicons name="shield-checkmark" size={12} color="#D96B43" />
                <Text style={styles.heroDealerBadgeText}>MAHINDRA AUTHORISED DEALERSHIP</Text>
              </View>
            </View>

            {/* High-quality logo — same as login page */}
            <View style={styles.heroLogoWrap}>
              <BrandLogo size="lg" lightMode={false} centered />
            </View>

            <Text style={styles.heroTagline}>Accessory Estimator &amp; CRM Portal</Text>
          </View>

          {/* Welcome info + CTA section */}
          <View
            style={[
              styles.heroInfoSection,
              !isTablet && styles.heroInfoSectionMobile,
              { backgroundColor: colors.surface, borderColor: colors.border }
            ]}
          >
            <View style={[styles.welcomeTextCol, !isTablet && { minWidth: 0, width: "100%" }]}>
              <View style={styles.badgeRow}>
                <View style={[styles.livePill, { backgroundColor: colors.successLight }]}>
                  <View style={[styles.liveDot, { backgroundColor: colors.success }]} />
                  <Text style={[styles.liveText, { color: colors.success }]}>PORTAL ACTIVE</Text>
                </View>
                <Text style={[styles.branchText, { color: colors.muted }]} numberOfLines={1}>
                  {currentBranchLabel}
                </Text>
              </View>
              <Text style={[styles.greeting, { color: colors.ink }]}>
                Welcome, {user?.name || "Dealership Executive"}
              </Text>
              <Text style={[styles.subGreeting, { color: colors.muted }]}>
                Create professional accessory estimates, print customer quotations, and track sales enquiries.
              </Text>
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.primaryEstimateBtn,
                !isTablet && { width: "100%", justifyContent: "center" },
                { backgroundColor: pressed ? colors.primaryDark : colors.primary },
                pressed && { transform: [{ scale: 0.96 }] }
              ]}
              onPress={() => {
                playClickSound();
                router.push("/enquiry");
              }}
            >
              <Ionicons name="person-add-outline" size={20} color="#FFFFFF" />
              <Text style={styles.primaryEstimateBtnText}>Punch Enquiry</Text>
            </Pressable>
          </View>
        </View>

        {/* Monthly Sales Targets Shortcut */}
        {user && (
          <Pressable
            onPress={() => {
              playClickSound();
              router.push("/targets");
            }}
            style={({ pressed }) => [
              {
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                padding: 14,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
              },
              pressed && { opacity: 0.85 },
            ]}
          >
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                backgroundColor: "#10B98122",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="trophy-outline" size={20} color="#10B981" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 15, fontWeight: "700", color: colors.ink }}>
                Monthly Sales Targets
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        )}

        {/* Manager / HoD / Super Admin Direct Branch & Team Shortcut */}
        {canAccessAdmin && (
          <Pressable
            onPress={() => {
              playClickSound();
              router.push("/branch-team");
            }}
            style={({ pressed }) => [
              {
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                padding: 14,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
              },
              pressed && { opacity: 0.85 },
            ]}
          >
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                backgroundColor: colors.softPrimary,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="git-network-outline" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: "800", color: colors.ink }}>
                My Branch &amp; Team
              </Text>
              <Text style={{ fontSize: 11.5, color: colors.muted }}>
                View assigned employees, enquiries, billings &amp; tasks
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        )}

        {/* Due Follow-ups Alert Banner if any */}
        {dueFollowUps.length > 0 && (
          <Pressable
            style={[styles.alertBanner, { backgroundColor: colors.warningLight, borderColor: colors.warning }]}
            onPress={() => router.push("/enquiries")}
          >
            <View style={styles.alertIconBox}>
              <Ionicons name="notifications" size={20} color={colors.warning} />
            </View>
            <View style={styles.alertContent}>
              <Text style={[styles.alertTitle, { color: colors.ink }]}>
                {dueFollowUps.length} Follow-up call{dueFollowUps.length > 1 ? "s" : ""} scheduled
              </Text>
              <Text style={[styles.alertSub, { color: colors.muted }]}>
                {dueFollowUps.map(e => e.customerName).slice(0, 3).join(", ")}
                {dueFollowUps.length > 3 ? " and more" : ""}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.warning} />
          </Pressable>
        )}

        {/* KPI Summary Row (Strict symmetric 2x2 on mobile/tablet, 4-up on desktop) */}
        <View style={[styles.statsGrid, isDesktop && styles.statsGridDesktop]}>
          <View style={[styles.statsRow, isDesktop && styles.statsRowDesktop]}>
            <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={[styles.statIconBox, { backgroundColor: colors.softPrimary }]}>
                <Ionicons name="document-text" size={20} color={colors.primary} />
              </View>
              <Text style={[styles.statValue, { color: colors.ink }]} numberOfLines={1} adjustsFontSizeToFit>
                {enquiries.length}
              </Text>
              <Text style={[styles.statLabel, { color: colors.muted }]} numberOfLines={1}>
                Total Enquiries
              </Text>
            </View>

            <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={[styles.statIconBox, { backgroundColor: colors.successLight }]}>
                <Ionicons name="cash-outline" size={20} color={colors.success} />
              </View>
              <Text style={[styles.statValue, { color: colors.ink }]} numberOfLines={1} adjustsFontSizeToFit>
                {canSeePipeline
                  ? formatINR(totalPipelineValue)
                  : `${formatINR(myAchievedAmount)} / ${formatINR(myTargetAmount)}`}
              </Text>
              <Text style={[styles.statLabel, { color: colors.muted }]} numberOfLines={1}>
                {canSeePipeline ? "Pipeline Value" : "Achieved / Target"}
              </Text>
            </View>
          </View>

          <View style={[styles.statsRow, isDesktop && styles.statsRowDesktop]}>
            <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={[styles.statIconBox, { backgroundColor: colors.infoLight }]}>
                <Ionicons name="car-sport-outline" size={20} color={colors.info} />
              </View>
              <Text style={[styles.statValue, { color: colors.ink }]} numberOfLines={1} adjustsFontSizeToFit>
                {vehicleList.length}
              </Text>
              <Text style={[styles.statLabel, { color: colors.muted }]} numberOfLines={1}>
                Mahindra Models
              </Text>
            </View>

            <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={[styles.statIconBox, { backgroundColor: colors.warningLight }]}>
                <Ionicons name="cube-outline" size={20} color={colors.warning} />
              </View>
              <Text style={[styles.statValue, { color: colors.ink }]} numberOfLines={1} adjustsFontSizeToFit>
                {stockTotal} Units
              </Text>
              <Text style={[styles.statLabel, { color: colors.muted }]} numberOfLines={1}>
                Stock Inventory
              </Text>
            </View>
          </View>
        </View>

        {/* Action Modules */}
        <Text style={[styles.sectionHeading, { color: colors.muted }]}>PRIMARY WORKSPACES</Text>

        <View style={[styles.actionGrid, !isTablet && styles.actionGridMobile]}>
          {/* Estimate Card */}
          <Pressable
            style={({ pressed }) => [
              styles.actionCard,
              isTablet ? styles.actionCardTablet : styles.actionCardMobile,
              { backgroundColor: colors.surface, borderColor: colors.border },
              pressed && { transform: [{ translateY: -2 }] }
            ]}
            onPress={() => router.push("/estimate")}
          >
            <View style={[styles.actionIconWrapper, { backgroundColor: colors.primary }]}>
              <Ionicons name="calculator-outline" size={26} color="#FFFFFF" />
            </View>
            <View style={styles.actionCardBody}>
              <View style={styles.actionHeaderRow}>
                <Text style={[styles.actionCardTitle, { color: colors.ink }]} numberOfLines={1}>Estimate Builder</Text>
                <View style={[styles.miniBadge, { backgroundColor: colors.primaryLight }]}>
                  <Text style={[styles.miniBadgeText, { color: colors.primary }]}>CORE</Text>
                </View>
              </View>
              <Text style={[styles.actionCardDesc, { color: colors.muted }]}>
                Select vehicle models, choose compatible genuine accessories with real-time GST calculation, and print PDF quotations.
              </Text>
            </View>
            <Ionicons name="arrow-forward-circle-outline" size={24} color={colors.primary} />
          </Pressable>

          {/* Enquiries Card */}
          {canAccessEnquiries && (
            <Pressable
              style={({ pressed }) => [
                styles.actionCard,
                isTablet ? styles.actionCardTablet : styles.actionCardMobile,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { transform: [{ translateY: -2 }] }
              ]}
              onPress={() => router.push("/enquiries")}
            >
              <View style={[styles.actionIconWrapper, { backgroundColor: colors.info }]}>
                <Ionicons name="folder-open-outline" size={26} color="#FFFFFF" />
              </View>
              <View style={styles.actionCardBody}>
                <View style={styles.actionHeaderRow}>
                  <Text style={[styles.actionCardTitle, { color: colors.ink }]} numberOfLines={1}>Customer Enquiries</Text>
                  <View style={[styles.miniBadge, { backgroundColor: colors.infoLight }]}>
                    <Text style={[styles.miniBadgeText, { color: colors.info }]}>
                      {enquiries.length} SAVED
                    </Text>
                  </View>
                </View>
                <Text style={[styles.actionCardDesc, { color: colors.muted }]}>
                  Review customer quote history, schedule telephone follow-up calls, share via WhatsApp, and export CSV files.
                </Text>
              </View>
              <Ionicons name="arrow-forward-circle-outline" size={24} color={colors.info} />
            </Pressable>
          )}

          {/* Stock & Inventory Card */}
          {(user?.role === "super_admin" || user?.canManageStock) && (
            <Pressable
              style={({ pressed }) => [
                styles.actionCard,
                isTablet ? styles.actionCardTablet : styles.actionCardMobile,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { transform: [{ translateY: -2 }] }
              ]}
              onPress={() => router.push("/admin-stock")}
            >
              <View style={[styles.actionIconWrapper, { backgroundColor: colors.warning }]}>
                <Ionicons name="cube-outline" size={26} color="#FFFFFF" />
              </View>
              <View style={styles.actionCardBody}>
                <View style={styles.actionHeaderRow}>
                  <Text style={[styles.actionCardTitle, { color: colors.ink }]} numberOfLines={1}>Stock & Inventory</Text>
                  <View style={[styles.miniBadge, { backgroundColor: colors.warningLight }]}>
                    <Text style={[styles.miniBadgeText, { color: colors.warning }]}>
                      {stockTotal} IN STOCK
                    </Text>
                  </View>
                </View>
                <Text style={[styles.actionCardDesc, { color: colors.muted }]}>
                  Record accessory deliveries, monitor warehouse counts, flag out-of-stock items, and bulk import shipment logs.
                </Text>
              </View>
              <Ionicons name="arrow-forward-circle-outline" size={24} color={colors.warning} />
            </Pressable>
          )}

          {/* Admin Console Card */}
          {user?.role === "super_admin" && (
            <Pressable
              style={({ pressed }) => [
                styles.actionCard,
                isTablet ? styles.actionCardTablet : styles.actionCardMobile,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { transform: [{ translateY: -2 }] }
              ]}
              onPress={() => router.push("/admin")}
            >
              <View style={[styles.actionIconWrapper, { backgroundColor: "#475569" }]}>
                <Ionicons name="shield-checkmark-outline" size={26} color="#FFFFFF" />
              </View>
              <View style={styles.actionCardBody}>
                <View style={styles.actionHeaderRow}>
                  <Text style={[styles.actionCardTitle, { color: colors.ink }]} numberOfLines={1}>
                    Super Admin Console
                  </Text>
                  <View style={[styles.miniBadge, { backgroundColor: colors.surfaceSubtle }]}>
                    <Text style={[styles.miniBadgeText, { color: colors.inkSecondary }]}>MASTER</Text>
                  </View>
                </View>
                <Text style={[styles.actionCardDesc, { color: colors.muted }]}>
                  Manage vehicle catalog, accessory pricing matrix, staff roles, dealership branches, and sales performance reports.
                </Text>
              </View>
              <Ionicons name="arrow-forward-circle-outline" size={24} color={colors.inkSecondary} />
            </Pressable>
          )}

          {/* Web Admin Portal & Telemetry (Super Admin Only) */}
          {user?.role === "super_admin" && (
            <Pressable
              style={({ pressed }) => [
                styles.actionCard,
                isTablet ? styles.actionCardTablet : styles.actionCardMobile,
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
              <View style={[styles.actionIconWrapper, { backgroundColor: colors.primary }]}>
                <Ionicons name="hardware-chip-outline" size={26} color="#FFFFFF" />
              </View>
              <View style={styles.actionCardBody}>
                <View style={styles.actionHeaderRow}>
                  <Text style={[styles.actionCardTitle, { color: colors.ink }]} numberOfLines={1}>Web Admin & System Health</Text>
                  <View style={[styles.miniBadge, { backgroundColor: colors.primaryLight }]}>
                    <Text style={[styles.miniBadgeText, { color: colors.primary }]}>TELEMETRY ↗</Text>
                  </View>
                </View>
                <Text style={[styles.actionCardDesc, { color: colors.muted }]}>
                  Inspect Next.js app router telemetry, live Supabase cloud database ping, and active staff presence.
                </Text>
              </View>
              <Ionicons name="arrow-forward-circle-outline" size={24} color={colors.primary} />
            </Pressable>
          )}

          {/* Web Dashboard Shortcut (HoD Only) */}
          {user?.role === "hod" && (
            <Pressable
              style={({ pressed }) => [
                styles.actionCard,
                isTablet ? styles.actionCardTablet : styles.actionCardMobile,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { transform: [{ translateY: -2 }] }
              ]}
              onPress={() => {
                if (Platform.OS === 'web' && typeof window !== 'undefined') {
                  window.location.href = '/admin';
                } else {
                  Linking.openURL('https://estimator-plus.vercel.app/admin');
                }
              }}
            >
              <View style={[styles.actionIconWrapper, { backgroundColor: colors.primary }]}>
                <Ionicons name="desktop-outline" size={26} color="#FFFFFF" />
              </View>
              <View style={styles.actionCardBody}>
                <View style={styles.actionHeaderRow}>
                  <Text style={[styles.actionCardTitle, { color: colors.ink }]} numberOfLines={1}>Web Dashboard</Text>
                  <View style={[styles.miniBadge, { backgroundColor: colors.primaryLight }]}>
                    <Text style={[styles.miniBadgeText, { color: colors.primary }]}>OPEN ↗</Text>
                  </View>
                </View>
              </View>
              <Ionicons name="arrow-forward-circle-outline" size={24} color={colors.primary} />
            </Pressable>
          )}
        </View>

        {/* Recent Enquiries Section */}
        {canAccessEnquiries && enquiries.length > 0 && (
          <View style={styles.recentSection}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: colors.ink }]}>Recent Quotations</Text>
              <Pressable onPress={() => router.push("/enquiries")}>
                <Text style={[styles.viewAllText, { color: colors.primary }]}>View All →</Text>
              </Pressable>
            </View>

            <View style={styles.recentList}>
              {enquiries.length === 0 ? (
                <View style={[styles.recentCard, { backgroundColor: colors.surface, borderColor: colors.border, paddingVertical: 20, alignItems: "center", justifyContent: "center" }]}>
                  <Ionicons name="document-text-outline" size={28} color={colors.muted} />
                  <Text style={{ color: colors.ink, fontWeight: "600", fontSize: 14, marginTop: 6 }}>
                    No Customer Quotations Yet
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2, textAlign: "center" }}>
                    Create your first estimate in the Estimator to see real-time sync in action.
                  </Text>
                </View>
              ) : (
                enquiries.slice(0, 3).map(item => {
                  const vehicle = vehicleList.find(v => String(v.id) === String(item.vehicleId));
                return (
                  <Pressable
                    key={item.id}
                    style={[
                      styles.recentCard,
                      { backgroundColor: colors.surface, borderColor: colors.border }
                    ]}
                    onPress={() =>
                      router.push({
                        pathname: "/enquiry-review",
                        params: { id: item.id }
                      })
                    }
                  >
                    <View style={styles.recentInfo}>
                      <Text style={[styles.recentCustomerName, { color: colors.ink }]}>
                        {item.customerName}
                      </Text>
                      <Text style={[styles.recentMeta, { color: colors.muted }]}>
                        {vehicle ? `${vehicle.model} ${vehicle.variant}` : "Vehicle"} • {item.phone}
                      </Text>
                    </View>
                    <View style={styles.recentRight}>
                      <Text style={[styles.recentTotal, { color: colors.primary }]}>
                        {formatINR(item.total)}
                      </Text>
                      <View
                        style={[
                          styles.statusTag,
                          item.status === "follow_up"
                            ? { backgroundColor: colors.warningLight }
                            : item.status === "contacted"
                            ? { backgroundColor: colors.infoLight }
                            : { backgroundColor: colors.softPrimary }
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusTagText,
                            item.status === "follow_up"
                              ? { color: colors.warning }
                              : item.status === "contacted"
                              ? { color: colors.info }
                              : { color: colors.primary }
                          ]}
                        >
                          {item.status.replace("_", " ").toUpperCase()}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                );
              }))}
            </View>
          </View>
        )}
      </Animated.ScrollView>

      <BottomBar user={user} enquiriesBadge={dueFollowUps.length} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40
  },
  desktopScrollContent: {
    maxWidth: 1200,
    width: "100%",
    alignSelf: "center",
    padding: 24,
    paddingBottom: 60
  },
  welcomeBanner: {
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    marginBottom: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 16
  },
  /* ── NEW: Hero Banner with Logo ── */
  heroBanner: {
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 20,
  },
  heroLogoSection: {
    backgroundColor: "#18181D",
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: "center",
    gap: 10,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    // subtle red bottom glow
    ...Platform.select({
      web: { boxShadow: "inset 0 -2px 20px rgba(220, 38, 38, 0.15)" },
      default: {}
    })
  },
  heroBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 2
  },
  heroDealerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(220, 38, 38, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(220, 38, 38, 0.3)",
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 10
  },
  heroDealerBadgeText: {
    color: "#D96B43",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2
  },
  heroLogoWrap: {
    marginVertical: 4,
    alignItems: "center"
  },
  heroTagline: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.5,
    textAlign: "center",
    marginTop: 2
  },
  heroInfoSection: {
    padding: 20,
    borderWidth: 1,
    borderTopWidth: 0,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16
  },
  heroInfoSectionMobile: {
    flexDirection: "column",
    alignItems: "stretch"
  },
  welcomeTextCol: {
    flex: 1,
    minWidth: 260
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
    flexWrap: "wrap"
  },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3
  },
  liveText: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5
  },
  branchText: {
    fontSize: 12,
    fontWeight: "600"
  },
  greeting: {
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: -0.4
  },
  subGreeting: {
    fontSize: 14,
    marginTop: 4,
    lineHeight: 20,
    maxWidth: 580
  },
  primaryEstimateBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderRadius: 12,
    shadowColor: "#C25A34",
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3
  },
  primaryEstimateBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800"
  },
  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 20
  },
  alertIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(245, 158, 11, 0.15)",
    alignItems: "center",
    justifyContent: "center"
  },
  alertContent: {
    flex: 1
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: "800"
  },
  alertSub: {
    fontSize: 12,
    marginTop: 2
  },
  statsGrid: {
    flexDirection: "column",
    gap: 12,
    marginBottom: 24
  },
  statsGridDesktop: {
    flexDirection: "row"
  },
  statsRow: {
    flexDirection: "row",
    gap: 12
  },
  statsRowDesktop: {
    flex: 1
  },
  statCard: {
    flex: 1,
    minWidth: 0,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1
  },
  statIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10
  },
  statValue: {
    fontSize: 20,
    fontWeight: "900"
  },
  statLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 14
  },
  actionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 14,
    marginBottom: 32
  },
  actionGridMobile: {
    flexDirection: "column"
  },
  actionCard: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 14
  },
  actionCardMobile: {
    width: "100%",
    minWidth: 0
  },
  actionCardTablet: {
    width: "48.8%",
    minWidth: 0
  },
  actionIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0
  },
  actionCardBody: {
    flex: 1,
    minWidth: 0
  },
  actionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 4
  },
  actionCardTitle: {
    fontSize: 16,
    fontWeight: "800",
    flexShrink: 1
  },
  miniBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6
  },
  miniBadgeText: {
    fontSize: 10,
    fontWeight: "800"
  },
  actionCardDesc: {
    display: "none",
    fontSize: 13,
    lineHeight: 18
  },
  recentSection: {
    marginTop: 8
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800"
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: "700"
  },
  recentList: {
    gap: 10
  },
  recentCard: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  recentInfo: {
    flex: 1
  },
  recentCustomerName: {
    fontSize: 15,
    fontWeight: "800"
  },
  recentMeta: {
    fontSize: 12,
    marginTop: 3
  },
  recentRight: {
    alignItems: "flex-end"
  },
  recentTotal: {
    fontSize: 15,
    fontWeight: "800"
  },
  statusTag: {
    marginTop: 4,
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 5
  },
  statusTagText: {
    fontSize: 9.5,
    fontWeight: "900"
  }
});
