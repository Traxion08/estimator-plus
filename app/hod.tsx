import { useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AppUser,
  Branch,
  CustomerEnquiry,
  StockRecord,
  loadBranches,
  loadEnquiries,
  loadSession,
  loadStock,
  loadUsers,
} from "../data/store";
import { JobCard, loadJobCards } from "../data/jobCards";
import { BottomBar } from "../lib/BottomBar";
import { LoadingScreen } from "../lib/LoadingScreen";
import { formatINR } from "../lib/QuotationPdf";
import { playClickSound } from "../lib/feedback";

type HoDTab = "dashboard" | "enquiries" | "inventory" | "branches" | "transactions";

const NAV_ITEMS: {
  key: HoDTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: "dashboard", label: "Dashboard", icon: "grid-outline" },
  { key: "enquiries", label: "Enquiries", icon: "chatbubbles-outline" },
  { key: "inventory", label: "Inventory", icon: "cube-outline" },
  { key: "branches", label: "Branch Data", icon: "business-outline" },
  { key: "transactions", label: "Transactions", icon: "swap-horizontal-outline" },
];

export default function HoDDashboard() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isDesktop = width >= 900;
  const sidebarWidth = width < 1080 ? 208 : 230;

  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<HoDTab>("dashboard");
  const [enquiries, setEnquiries] = useState<CustomerEnquiry[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [stock, setStock] = useState<StockRecord[]>([]);
  const [jobCards, setJobCards] = useState<JobCard[]>([]);

  const loadAll = async () => {
    const [e, b, u, s, jc] = await Promise.all([
      loadEnquiries(),
      loadBranches(),
      loadUsers(),
      loadStock(),
      loadJobCards(),
    ]);
    setEnquiries(e);
    setBranches(b);
    setUsers(u);
    setStock(s);
    setJobCards(jc);
  };

  useEffect(() => {
    loadSession().then(async (session) => {
      if (!session) {
        router.replace("/login");
        return;
      }
      if (session.role !== "hod" && session.role !== "super_admin") {
        router.replace("/");
        return;
      }
      setUser(session);
      await loadAll();
      setLoading(false);
    });
  }, []);

  const stats = useMemo(() => {
    const closed = enquiries.filter((e) => e.status === "billed" || e.status === "closed");
    const salesVal = closed.reduce((sum, e) => sum + (Number(e.total) || 0), 0);
    const totalStock = stock.reduce((sum, s) => sum + (Number(s.quantity) || 0), 0);
    const conv = enquiries.length > 0 ? Math.round((closed.length / enquiries.length) * 100) : 0;

    const bMap = new Map<string, { enquiries: number; sales: number; value: number }>();
    enquiries.forEach((e) => {
      const key = e.branchName || "Autobahn Q1";
      const prev = bMap.get(key) || { enquiries: 0, sales: 0, value: 0 };
      const isSale = e.status === "billed" || e.status === "closed";
      bMap.set(key, {
        enquiries: prev.enquiries + 1,
        sales: prev.sales + (isSale ? 1 : 0),
        value: prev.value + (Number(e.total) || 0),
      });
    });

    const branchRows = Array.from(bMap.entries())
      .map(([name, v]) => ({
        name,
        enquiries: v.enquiries,
        sales: v.sales,
        conv: v.enquiries > 0 ? Math.round((v.sales / v.enquiries) * 100) : 0,
        value: v.value,
      }))
      .sort((a, b) => b.value - a.value);

    return {
      totalEnquiries: enquiries.length,
      closedCount: closed.length,
      salesVal,
      totalStock,
      conv,
      branchRows,
    };
  }, [enquiries, stock]);

  const exportBranchesCsv = () => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    playClickSound();
    const lines = [
      ["Branch", "Enquiries", "Sales", "Conversion %", "Total Value (INR)"].join(","),
      ...stats.branchRows.map((b) =>
        [`"${b.name}"`, b.enquiries, b.sales, b.conv, b.value].join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `autobahn-hod-branches-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <LoadingScreen message="Loading HoD Dashboard..." />;

  return (
    <View style={[styles.root, isDesktop && { flexDirection: "row" }]}>
      {/* Left Sidebar (Admin-style dark shell — ONLY the 5 HoD modules) */}
      {isDesktop && (
        <View
          style={[
            styles.sidebar,
            {
              width: sidebarWidth,
              paddingTop: Math.max(16, insets.top + 8),
              paddingBottom: Math.max(16, insets.bottom + 8),
              paddingLeft: Math.max(16, insets.left + 8),
            },
          ]}
        >
          <View style={styles.brand}>
            <View style={styles.logoBox}>
              <Ionicons name="shield-checkmark" size={18} color="#FFFFFF" />
            </View>
            <View>
              <Text style={styles.brandTitle}>AUTOBAHN</Text>
              <Text style={styles.brandSub}>HOD CONSOLE</Text>
            </View>
          </View>

          <Text style={styles.navSection}>MAIN MENU</Text>
          <View style={{ gap: 4, flex: 1 }}>
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => {
                    playClickSound();
                    setActiveTab(item.key);
                  }}
                  style={[styles.navItem, active && styles.navItemActive]}
                >
                  <Ionicons
                    name={item.icon}
                    size={17}
                    color={active ? "#D96B43" : "#9CA3AF"}
                  />
                  <Text style={[styles.navText, active && { color: "#FFFFFF", fontWeight: "700" }]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => {
                playClickSound();
                router.push("/parts-edit");
              }}
              style={styles.navItem}
            >
              <Ionicons name="checkmark-done-outline" size={17} color="#F59E0B" />
              <Text style={styles.navText}>Parts Edit Approvals</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                playClickSound();
                router.push("/targets");
              }}
              style={styles.navItem}
            >
              <Ionicons name="trophy-outline" size={17} color="#10B981" />
              <Text style={styles.navText}>Sales Targets</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                playClickSound();
                router.push("/admin-reports");
              }}
              style={styles.navItem}
            >
              <Ionicons name="bar-chart-outline" size={17} color="#60A5FA" />
              <Text style={styles.navText}>Analytics &amp; Reports</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                playClickSound();
                if (typeof window !== "undefined") {
                  window.location.href = "/admin";
                }
              }}
              style={styles.navItem}
            >
              <Ionicons name="desktop-outline" size={17} color="#D96B43" />
              <Text style={styles.navText}>Full Web Dashboard</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                playClickSound();
                router.push("/branch-team");
              }}
              style={styles.navItem}
            >
              <Ionicons name="people-outline" size={17} color="#9CA3AF" />
              <Text style={styles.navText}>Branch &amp; Team</Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() => router.replace("/login")}
            style={styles.logoutBtn}
          >
            <Ionicons name="log-out-outline" size={16} color="#9CA3AF" />
            <Text style={{ color: "#9CA3AF", fontSize: 12.5, fontWeight: "600" }}>
              Switch Account
            </Text>
          </Pressable>
        </View>
      )}

      {/* Main Content Area */}
      <View style={{ flex: 1 }}>
        {/* Top Bar */}
        <View
          style={[
            styles.topBar,
            {
              paddingTop: Math.max(14, insets.top + 8),
              paddingRight: Math.max(20, insets.right + 12),
              paddingLeft: isDesktop ? 20 : Math.max(20, insets.left + 12),
            },
          ]}
        >
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.topTitle}>
              HoD Dashboard &mdash; {NAV_ITEMS.find((n) => n.key === activeTab)?.label}
            </Text>
            <Text style={styles.topSub}>
              {user?.name || "HoD"} &bull; {branches.length} Branches &bull; {users.length} Staff
            </Text>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable onPress={exportBranchesCsv} style={styles.actionBtn}>
              <Ionicons name="download-outline" size={14} color="#E5E7EB" />
              <Text style={styles.actionText}>Export CSV</Text>
            </Pressable>
            <Pressable onPress={loadAll} style={styles.actionBtn}>
              <Ionicons name="refresh" size={14} color="#E5E7EB" />
              <Text style={styles.actionText}>Refresh</Text>
            </Pressable>
          </View>
        </View>

        {/* Mobile Tab Strip */}
        {!isDesktop && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ maxHeight: 48, borderBottomWidth: 1, borderBottomColor: "#1F2937" }}
            contentContainerStyle={{
              paddingLeft: Math.max(12, insets.left + 8),
              paddingRight: Math.max(12, insets.right + 8),
              alignItems: "center",
              gap: 6,
            }}
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setActiveTab(item.key)}
                  style={[styles.mobileTab, active && styles.mobileTabActive]}
                >
                  <Text style={{ fontSize: 12, fontWeight: "700", color: active ? "#FFFFFF" : "#9CA3AF" }}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        <ScrollView
          contentContainerStyle={[
            styles.body,
            {
              paddingRight: Math.max(20, insets.right + 12),
              paddingLeft: isDesktop ? 20 : Math.max(20, insets.left + 12),
              paddingBottom: isDesktop ? Math.max(24, insets.bottom + 16) : 100 + insets.bottom,
            },
          ]}
        >
          {/* 4 KPI Cards (always visible on Dashboard) */}
          {activeTab === "dashboard" && (
            <>
              <View style={styles.kpiGrid}>
                {[
                  { label: "TOTAL ENQUIRIES", value: String(stats.totalEnquiries), color: "#60A5FA" },
                  { label: "CLOSED / BILLED", value: String(stats.closedCount), color: "#34D399" },
                  { label: "CONVERSION RATE", value: `${stats.conv}%`, color: "#FBBF24" },
                  { label: "CLOSED SALES", value: formatINR(stats.salesVal), color: "#D96B43" },
                ].map((k) => (
                  <View key={k.label} style={styles.kpiCard}>
                    <Text style={styles.kpiLabel}>{k.label}</Text>
                    <Text style={[styles.kpiValue, { color: k.color }]}>{k.value}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.panel}>
                <Text style={styles.panelTitle}>Sales by Branch</Text>
                {stats.branchRows.length === 0 ? (
                  <Text style={styles.empty}>No branch sales data yet.</Text>
                ) : (
                  stats.branchRows.map((b) => (
                    <View key={b.name} style={styles.row}>
                      <Text style={styles.rowMain}>{b.name}</Text>
                      <Text style={styles.rowMeta}>{b.enquiries} enq</Text>
                      <Text style={[styles.rowMeta, { color: "#34D399" }]}>{b.sales} sold</Text>
                      <Text style={[styles.rowMeta, { color: "#FBBF24" }]}>{b.conv}%</Text>
                      <Text style={styles.rowVal}>{formatINR(b.value)}</Text>
                    </View>
                  ))
                )}
              </View>
            </>
          )}

          {activeTab === "enquiries" && (
            <View style={styles.panel}>
              <View style={styles.panelHead}>
                <Text style={styles.panelTitle}>Enquiries ({enquiries.length})</Text>
                <Pressable onPress={() => router.push("/enquiries")}>
                  <Text style={styles.linkText}>Open Full View →</Text>
                </Pressable>
              </View>
              {enquiries.map((e) => (
                <Pressable
                  key={e.id}
                  onPress={() => router.push({ pathname: "/enquiry-review", params: { id: e.id } })}
                  style={styles.row}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowMain}>{e.customerName}</Text>
                    <Text style={styles.rowSub}>
                      {e.vehicleName || "Mahindra"} • {e.branchName || "Autobahn Q1"}
                    </Text>
                  </View>
                  <Text style={styles.rowMeta}>{e.status}</Text>
                  <Text style={styles.rowVal}>{formatINR(Number(e.total || 0))}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {activeTab === "inventory" && (
            <View style={styles.panel}>
              <View style={styles.panelHead}>
                <Text style={styles.panelTitle}>Inventory Summary ({stats.totalStock} Units)</Text>
                <Pressable onPress={() => router.push("/admin-assets")}>
                  <Text style={styles.linkText}>Open Stock &amp; Assets →</Text>
                </Pressable>
              </View>
              {stock.slice(0, 25).map((s) => (
                <View key={s.id} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowMain}>{s.accessoryName}</Text>
                    <Text style={styles.rowSub}>{s.supplier} • {s.receivedAt}</Text>
                  </View>
                  <Text style={[styles.rowVal, { color: s.quantity < 0 ? "#F87171" : "#34D399" }]}>
                    {s.quantity > 0 ? `+${s.quantity}` : s.quantity}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {activeTab === "branches" && (
            <View style={styles.panel}>
              <View style={styles.panelHead}>
                <Text style={styles.panelTitle}>Branch Data ({branches.length})</Text>
                <Pressable onPress={() => router.push("/branch-team")}>
                  <Text style={styles.linkText}>View Full Hierarchy →</Text>
                </Pressable>
              </View>
              {branches.map((b) => {
                const mgrs = users.filter((u) => u.branchId === b.id && (u.role === "manager" || u.role === "admin"));
                const staffCount = users.filter((u) => u.branchId === b.id).length;
                return (
                  <View key={b.id} style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowMain}>{b.name}</Text>
                      <Text style={styles.rowSub}>
                        {b.city} • Managers: {mgrs.map((m) => m.name).join(", ") || "Unassigned"}
                      </Text>
                    </View>
                    <Text style={styles.rowVal}>{staffCount} staff</Text>
                  </View>
                );
              })}
            </View>
          )}

          {activeTab === "transactions" && (
            <View style={styles.panel}>
              <Text style={styles.panelTitle}>Transactions &amp; Work Orders ({jobCards.length})</Text>
              {jobCards.length === 0 ? (
                <Text style={styles.empty}>No work order transactions yet.</Text>
              ) : (
                jobCards.map((jc) => (
                  <View key={jc.id} style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowMain}>{jc.customerName} • {jc.id}</Text>
                      <Text style={styles.rowSub}>
                        {jc.vehicleName} • {jc.branchName}
                        {jc.billNumber ? ` • Bill #${jc.billNumber}` : ""}
                      </Text>
                    </View>
                    <Text style={[styles.rowMeta, { color: jc.status === "billed" ? "#34D399" : "#FBBF24", textTransform: "uppercase" }]}>
                      {jc.status.replace("_", " ")}
                    </Text>
                  </View>
                ))
              )}
            </View>
          )}
        </ScrollView>
      </View>

      {!isDesktop && <BottomBar user={user} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#030712" },
  sidebar: {
    width: 230,
    backgroundColor: "#111827",
    borderRightWidth: 1,
    borderRightColor: "#1F2937",
    padding: 16,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 10, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: "#1F2937", marginBottom: 14 },
  logoBox: { width: 32, height: 32, borderRadius: 8, backgroundColor: "#D96B43", alignItems: "center", justifyContent: "center" },
  brandTitle: { color: "#FFFFFF", fontSize: 13.5, fontWeight: "900", letterSpacing: 0.8 },
  brandSub: { color: "#D96B43", fontSize: 9.5, fontWeight: "800", letterSpacing: 1.2 },
  navSection: { color: "#6B7280", fontSize: 10, fontWeight: "800", letterSpacing: 0.8, marginBottom: 8, paddingHorizontal: 8 },
  navItem: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 10, paddingVertical: 10, borderRadius: 10 },
  navItemActive: { backgroundColor: "rgba(217,107,67,0.14)" },
  navText: { color: "#9CA3AF", fontSize: 13, fontWeight: "600" },
  logoutBtn: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#1F2937" },
  topBar: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: "#111827",
    borderBottomWidth: 1,
    borderBottomColor: "#1F2937",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
  },
  topTitle: { color: "#FFFFFF", fontSize: 17, fontWeight: "800" },
  topSub: { color: "#9CA3AF", fontSize: 11.5, marginTop: 2 },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#1F2937",
    borderWidth: 1,
    borderColor: "#374151",
  },
  actionText: { color: "#E5E7EB", fontSize: 12, fontWeight: "700" },
  mobileTab: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: "#111827" },
  mobileTabActive: { backgroundColor: "#D96B43" },
  body: { padding: 20, gap: 16 },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  kpiCard: { flexGrow: 1, flexBasis: 140, minWidth: 140, backgroundColor: "#111827", borderWidth: 1, borderColor: "#1F2937", borderRadius: 14, padding: 16 },
  kpiLabel: { color: "#9CA3AF", fontSize: 10, fontWeight: "800", letterSpacing: 0.6 },
  kpiValue: { fontSize: 24, fontWeight: "900", marginTop: 6 },
  panel: { backgroundColor: "#111827", borderWidth: 1, borderColor: "#1F2937", borderRadius: 14, padding: 16, gap: 8 },
  panelHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 4 },
  panelTitle: { color: "#FFFFFF", fontSize: 14.5, fontWeight: "800" },
  linkText: { color: "#D96B43", fontSize: 12, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: "#1F2937" },
  rowMain: { color: "#F3F4F6", fontSize: 13, fontWeight: "700", flex: 1, minWidth: 120 },
  rowSub: { color: "#9CA3AF", fontSize: 11 },
  rowMeta: { color: "#9CA3AF", fontSize: 11.5, fontWeight: "600", minWidth: 56, textAlign: "right" },
  rowVal: { color: "#FFFFFF", fontSize: 13, fontWeight: "800", minWidth: 80, textAlign: "right" },
  empty: { color: "#6B7280", fontSize: 12.5, paddingVertical: 12 },
});
