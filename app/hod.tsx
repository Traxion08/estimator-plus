import { useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Accessory,
  AppUser,
  Branch,
  CustomerEnquiry,
  StockRecord,
  Vehicle,
  loadAccessories,
  loadBranches,
  loadEnquiries,
  loadSession,
  loadStock,
  loadUsers,
  loadVehicles,
  subscribeToRealtime,
} from "../data/store";
import { useTheme } from "../lib/Theme";
import { playClickSound } from "../lib/feedback";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { BottomBar } from "../lib/BottomBar";
import { LoadingScreen } from "../lib/LoadingScreen";
import { formatINR } from "../lib/QuotationPdf";
import { customAlert } from "../lib/CustomAlert";

type DateRangeKey = "all" | "today" | "7d" | "30d";

interface BranchStatRow {
  branchName: string;
  enquiries: number;
  billedCount: number;
  conversionRate: number;
  totalValue: number;
}

interface ExecutiveStatRow {
  executiveName: string;
  enquiries: number;
  billedCount: number;
  totalValue: number;
}

interface StatusStatRow {
  status: string;
  label: string;
  count: number;
  pct: number;
  color: string;
}

const STATUS_META: Record<string, { label: string; color: string }> = {
  new: { label: "New", color: "#3B82F6" },
  follow_up: { label: "Follow Up", color: "#F59E0B" },
  contacted: { label: "Contacted", color: "#8B5CF6" },
  billed: { label: "Billed", color: "#10B981" },
  closed: { label: "Closed", color: "#059669" },
  reverted: { label: "Reverted", color: "#EF4444" },
};

const HOD_MODULES: {
  key: string;
  label: string;
  sub: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
  color: string;
}[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    sub: "Sales & branch KPIs",
    icon: "grid-outline",
    route: "/hod",
    color: "#334155",
  },
  {
    key: "enquiries",
    label: "Enquiries",
    sub: "Customer pipeline",
    icon: "chatbubbles-outline",
    route: "/enquiries",
    color: "#3B82F6",
  },
  {
    key: "users",
    label: "Users",
    sub: "Team directory",
    icon: "people-outline",
    route: "/admin-users",
    color: "#10B981",
  },
  {
    key: "branches",
    label: "Branches",
    sub: "Showroom hubs",
    icon: "location-outline",
    route: "/admin-branches",
    color: "#8B5CF6",
  },
  {
    key: "inventory",
    label: "Inventory",
    sub: "Asset & stock master",
    icon: "cube-outline",
    route: "/admin-assets",
    color: "#F59E0B",
  },
  {
    key: "assets",
    label: "Assets",
    sub: "Stock & asset master",
    icon: "layers-outline",
    route: "/admin-assets",
    color: "#06B6D4",
  },
  {
    key: "locations",
    label: "Locations",
    sub: "Storage & branches",
    icon: "business-outline",
    route: "/admin-branches",
    color: "#EC4899",
  },
  {
    key: "transactions",
    label: "Transactions",
    sub: "Reports & billing",
    icon: "swap-horizontal-outline",
    route: "/admin-reports",
    color: "#14B8A6",
  },
  {
    key: "vehicles",
    label: "Vehicles",
    sub: "Model catalog",
    icon: "car-sport-outline",
    route: "/admin-vehicles",
    color: "#6366F1",
  },
  {
    key: "parts-edit",
    label: "Parts Edit",
    sub: "Approve / reject edits",
    icon: "create-outline",
    route: "/parts-edit",
    color: "#D96B43",
  },
  {
    key: "qc",
    label: "QC Work Orders",
    sub: "Checklist & finalize",
    icon: "checkmark-done-circle-outline",
    route: "/qc",
    color: "#10B981",
  },
  {
    key: "store-incharge",
    label: "Store In-Charge",
    sub: "Billing & stock deduct",
    icon: "receipt-outline",
    route: "/store-incharge",
    color: "#F59E0B",
  },
];

export default function HoDDashboard() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();
  const isTablet = width >= 640;

  const [user, setUser] = useState<AppUser | null>(null);
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [enquiries, setEnquiries] = useState<CustomerEnquiry[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [stockRecords, setStockRecords] = useState<StockRecord[]>([]);
  const [accessories, setAccessories] = useState<Accessory[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [stockTotal, setStockTotal] = useState(0);
  const [dateRange, setDateRange] = useState<DateRangeKey>("all");
  const [selectedBranch, setSelectedBranch] = useState<string>("all");
  const [wsTab, setWsTab] = useState<"overview" | "branches" | "executives" | "enquiries" | "downloads">("overview");
  const [stageFilter, setStageFilter] = useState<string>("all");

  const loadAll = async () => {
    try {
      const [enq, usr, br, stk, acc, veh] = await Promise.all([
        loadEnquiries(),
        loadUsers(),
        loadBranches(),
        loadStock(),
        loadAccessories(),
        loadVehicles(),
      ]);
      setEnquiries(enq);
      setUsers(usr);
      setBranches(br);
      setStockRecords(stk);
      setAccessories(acc);
      setVehicles(veh);
      setStockTotal(stk.reduce((sum, s) => sum + (s.quantity || 0), 0));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSession().then((session) => {
      if (!session) {
        router.replace("/login");
        return;
      }
      if (session.role !== "hod" && session.role !== "super_admin") {
        router.replace("/");
        return;
      }
      setUser(session);
      setAuthorized(true);
      loadAll();
    });

    const unsubscribe = subscribeToRealtime((table) => {
      if (table === "enquiries") loadEnquiries().then(setEnquiries);
      if (table === "stock_records")
        loadStock().then((stk) =>
          setStockTotal(stk.reduce((sum, s) => sum + (s.quantity || 0), 0))
        );
      if (table === "branches") loadBranches().then(setBranches);
      if (table === "app_users") loadUsers().then(setUsers);
    });
    return unsubscribe;
  }, []);

  const userNameMap = useMemo(() => {
    const map = new Map<string, string>();
    users.forEach((u) => {
      if (u.id && u.name) map.set(String(u.id), u.name);
    });
    return map;
  }, [users]);

  const filteredEnquiries = useMemo(() => {
    const byBranch =
      selectedBranch === "all"
        ? enquiries
        : enquiries.filter(
            (e) => (e.branchName || "Autobahn Q1").toLowerCase() === selectedBranch.toLowerCase()
          );
    if (dateRange === "all") return byBranch;
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const cutoff =
      dateRange === "today"
        ? startOfToday.getTime()
        : dateRange === "7d"
        ? now - 7 * 86400000
        : now - 30 * 86400000;
    return byBranch.filter((e) => {
      const ts = new Date(e.createdAt || 0).getTime();
      return !isNaN(ts) && ts >= cutoff;
    });
  }, [enquiries, dateRange, selectedBranch]);

  const {
    billedCount,
    conversionRate,
    closedSalesValue,
    branchStats,
    executiveStats,
    statusStats,
    maxBranchValue,
    maxExecValue,
    recentEnquiries,
  } =
    useMemo(() => {
      const bMap = new Map<string, { enquiries: number; billedCount: number; totalValue: number }>();
      const eMap = new Map<string, { enquiries: number; billedCount: number; totalValue: number }>();
      const sMap = new Map<string, number>();
      let billed = 0;
      let salesTotal = 0;

      filteredEnquiries.forEach((enq) => {
        const st = String(enq.status || "new").toLowerCase();
        sMap.set(st, (sMap.get(st) || 0) + 1);

        const isClosed = st === "closed" || st === "billed";
        const val = Number(enq.total || 0);
        if (isClosed) {
          billed += 1;
          salesTotal += val;
        }

        const bKey = enq.branchName || "Autobahn Q1";
        const bPrev = bMap.get(bKey) || { enquiries: 0, billedCount: 0, totalValue: 0 };
        bMap.set(bKey, {
          enquiries: bPrev.enquiries + 1,
          billedCount: bPrev.billedCount + (isClosed ? 1 : 0),
          totalValue: bPrev.totalValue + val,
        });

        const execKey =
          enq.assignedToName ||
          userNameMap.get(String(enq.createdByUserId || "")) ||
          enq.createdByName ||
          "Unassigned";
        const ePrev = eMap.get(execKey) || { enquiries: 0, billedCount: 0, totalValue: 0 };
        eMap.set(execKey, {
          enquiries: ePrev.enquiries + 1,
          billedCount: ePrev.billedCount + (isClosed ? 1 : 0),
          totalValue: ePrev.totalValue + val,
        });
      });

      const bRows: BranchStatRow[] = Array.from(bMap.entries())
        .map(([branchName, row]) => ({
          branchName,
          enquiries: row.enquiries,
          billedCount: row.billedCount,
          conversionRate: row.enquiries > 0 ? Math.round((row.billedCount / row.enquiries) * 100) : 0,
          totalValue: row.totalValue,
        }))
        .sort((a, b) => b.totalValue - a.totalValue || b.enquiries - a.enquiries);

      const eRows: ExecutiveStatRow[] = Array.from(eMap.entries())
        .map(([executiveName, row]) => ({
          executiveName,
          enquiries: row.enquiries,
          billedCount: row.billedCount,
          totalValue: row.totalValue,
        }))
        .sort((a, b) => b.totalValue - a.totalValue || b.enquiries - a.enquiries);

      const statusOrder = ["new", "follow_up", "contacted", "billed", "closed", "reverted"];
      const sRows: StatusStatRow[] = statusOrder.map((st) => {
        const count = sMap.get(st) || 0;
        const meta = STATUS_META[st] || { label: st, color: "#64748B" };
        return {
          status: st,
          label: meta.label,
          count,
          pct: filteredEnquiries.length > 0 ? Math.round((count / filteredEnquiries.length) * 100) : 0,
          color: meta.color,
        };
      });

      const conv = filteredEnquiries.length > 0 ? Math.round((billed / filteredEnquiries.length) * 100) : 0;

      const sortedRecent = [...filteredEnquiries]
        .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
        .slice(0, 6);

      return {
        billedCount: billed,
        conversionRate: conv,
        closedSalesValue: salesTotal,
        branchStats: bRows,
        executiveStats: eRows,
        statusStats: sRows,
        maxBranchValue: Math.max(1, ...bRows.map((r) => r.totalValue)),
        maxExecValue: Math.max(1, ...eRows.map((r) => r.totalValue)),
        recentEnquiries: sortedRecent,
      };
    }, [filteredEnquiries, userNameMap]);

  const downloadCsvFile = (filename: string, headers: string[], rows: unknown[][]) => {
    playClickSound();
    if (Platform.OS !== "web" || typeof document === "undefined") {
      customAlert("Export Report", "CSV export is available on the web dashboard.", undefined, "info");
      return;
    }
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [headers.join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const scopeSlug =
    selectedBranch === "all"
      ? "all-branches"
      : selectedBranch.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  const handleExportCsv = () => {
    downloadCsvFile(
      `autobahn-hod-enquiries-${scopeSlug}-${dateRange}`,
      ["ID", "Customer", "Phone", "Email", "Vehicle", "VIN", "Branch", "Executive", "Status", "Subtotal", "Discount", "GST", "Total", "Notes", "Date"],
      filteredEnquiries.map((e) => {
        const execLabel =
          e.assignedToName ||
          userNameMap.get(String(e.createdByUserId || "")) ||
          e.createdByName ||
          "Unassigned";
        return [
          e.id,
          e.customerName,
          e.phone,
          e.email || "",
          e.vehicleName || "Mahindra",
          e.vinNumber || "",
          e.branchName || "Autobahn Q1",
          execLabel,
          e.status || "new",
          Number(e.subtotal || 0),
          Number(e.discount || 0),
          Number(e.gst || 0),
          Number(e.total || 0),
          e.notes || "",
          e.createdAt ? e.createdAt.slice(0, 10) : "",
        ];
      })
    );
  };

  const handleExportStockCsv = () => {
    downloadCsvFile(
      `autobahn-hod-stock-${scopeSlug}`,
      ["ID", "Accessory ID", "Accessory Name", "Quantity", "Supplier", "Reference", "Received Date", "Notes"],
      stockRecords.map((s) => [
        s.id,
        s.accessoryId,
        s.accessoryName,
        s.quantity,
        s.supplier,
        s.reference || "",
        s.receivedAt || "",
        s.notes || "",
      ])
    );
  };

  const handleExportAccessoriesCsv = () => {
    downloadCsvFile(
      "autobahn-hod-accessories-catalog",
      ["ID", "Code", "Name", "Category", "Price (INR)", "Install Cost (INR)", "GST %"],
      accessories.map((a) => [
        a.id,
        a.code,
        a.name,
        a.category,
        a.price,
        a.install,
        a.gst,
      ])
    );
  };

  const handleExportVehiclesCsv = () => {
    downloadCsvFile(
      "autobahn-hod-vehicles-catalog",
      ["ID", "Model", "Variant", "Year", "Fuel", "Transmission"],
      vehicles.map((v) => [
        v.id,
        v.model,
        v.variant,
        v.year || "",
        v.fuel || "",
        v.transmission || "",
      ])
    );
  };

  const handleExportBranchSummaryCsv = () => {
    downloadCsvFile(
      `autobahn-hod-branch-summary-${scopeSlug}`,
      ["Branch", "Enquiries", "Closed/Billed Sales", "Conversion Rate %", "Total Value (INR)"],
      branchStats.map((b) => [
        b.branchName,
        b.enquiries,
        b.billedCount,
        b.conversionRate,
        b.totalValue,
      ])
    );
  };

  const handleExportStaffCsv = () => {
    downloadCsvFile(
      `autobahn-hod-staff-${scopeSlug}`,
      ["ID", "Name", "Email", "Role", "Branch", "Active"],
      users.map((u) => [
        u.id,
        u.name,
        u.email,
        u.role,
        branches.find((b) => b.id === u.branchId)?.name || "Global / All Branches",
        u.active ? "Yes" : "No",
      ])
    );
  };

  if (!authorized || loading) {
    return <LoadingScreen message="Loading HoD Dashboard..." />;
  }

  // Desktop Web: Creatio-inspired 3-column enterprise HoD workspace (local preview before production push)
  if (Platform.OS === "web" && isDesktop) {
    const pipelineStages = [
      { key: "new", label: "New", color: "#15803D" },
      { key: "follow_up", label: "Follow Up", color: "#16A34A" },
      { key: "contacted", label: "Contacted", color: "#22C55E" },
      { key: "billed", label: "Billed", color: "#1D4ED8" },
      { key: "closed", label: "Closed Won", color: "#0F766E" },
    ];
    const followUpCount = statusStats.find((s) => s.status === "follow_up")?.count || 0;
    const stageEnquiries =
      stageFilter === "all"
        ? filteredEnquiries
        : filteredEnquiries.filter((e) => String(e.status || "new").toLowerCase() === stageFilter);
    const topBranch = branchStats[0];
    const topExec = executiveStats[0];
    const initials = (user?.name || "HD")
      .split(/\s+/)
      .map((p) => p[0]?.toUpperCase() || "")
      .join("")
      .slice(0, 2);

    const downloadActions = [
      { label: `Enquiries (${filteredEnquiries.length})`, sub: "Full customer, VIN & GST rows", onPress: handleExportCsv, icon: "chatbubbles-outline" as const },
      { label: `Branch Summary (${branchStats.length})`, sub: "KPIs & conversion by branch", onPress: handleExportBranchSummaryCsv, icon: "business-outline" as const },
      { label: `Stock Records (${stockRecords.length})`, sub: "All inward/outward stock", onPress: handleExportStockCsv, icon: "cube-outline" as const },
      { label: `Accessories (${accessories.length})`, sub: "Codes, prices, install & GST", onPress: handleExportAccessoriesCsv, icon: "pricetag-outline" as const },
      { label: `Vehicles (${vehicles.length})`, sub: "Models, variants & fuel", onPress: handleExportVehiclesCsv, icon: "car-sport-outline" as const },
      { label: `Staff Roster (${users.length})`, sub: "Roles & branch mapping", onPress: handleExportStaffCsv, icon: "people-outline" as const },
    ];

    return (
      <View style={{ flex: 1, backgroundColor: "#F3F4F6" }}>
        {/* Top Enterprise Action Bar */}
        <View
          style={{
            height: 54,
            backgroundColor: "#FFFFFF",
            borderBottomWidth: 1,
            borderBottomColor: "#E5E7EB",
            paddingHorizontal: 18,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Pressable
              onPress={() => router.push("/")}
              style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingRight: 10, borderRightWidth: 1, borderRightColor: "#E5E7EB" }}
            >
              <Ionicons name="arrow-back" size={16} color="#374151" />
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#111827" }}>Home</Text>
            </Pressable>
            <View style={{ width: 26, height: 26, borderRadius: 6, backgroundColor: "#1E293B", alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="shield-checkmark" size={15} color="#FFFFFF" />
            </View>
            <Text style={{ fontSize: 15, fontWeight: "800", color: "#111827" }}>
              Autobahn HoD Accessories Workspace
            </Text>
            <View style={{ backgroundColor: "#EFF6FF", borderWidth: 1, borderColor: "#BFDBFE", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 }}>
              <Text style={{ fontSize: 11, fontWeight: "700", color: "#1D4ED8" }}>
                {selectedBranch === "all" ? "All Branches" : selectedBranch}
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Pressable
              onPress={loadAll}
              style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: "#D1D5DB", backgroundColor: "#FFFFFF" }}
            >
              <Ionicons name="refresh" size={14} color="#374151" />
              <Text style={{ fontSize: 12, fontWeight: "600", color: "#374151" }}>Refresh</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push("/team-hub")}
              style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: "#FED7AA", backgroundColor: "#FFF7ED" }}
            >
              <Ionicons name="megaphone-outline" size={14} color="#EA580C" />
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#EA580C" }}>Tasks &amp; Alerts</Text>
            </Pressable>
            <Pressable
              onPress={handleExportCsv}
              style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 6, backgroundColor: "#1D4ED8" }}
            >
              <Ionicons name="download-outline" size={14} color="#FFFFFF" />
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>Export CSV</Text>
            </Pressable>
          </View>
        </View>

        {/* Horizontal Pipeline Stage Chevron Bar */}
        <View
          style={{
            backgroundColor: "#FFFFFF",
            borderBottomWidth: 1,
            borderBottomColor: "#E5E7EB",
            paddingHorizontal: 18,
            paddingVertical: 8,
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
          }}
        >
          <Pressable
            onPress={() => setStageFilter("all")}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 4,
              backgroundColor: stageFilter === "all" ? "#111827" : "#F3F4F6",
            }}
          >
            <Text style={{ fontSize: 11.5, fontWeight: "700", color: stageFilter === "all" ? "#FFFFFF" : "#374151" }}>
              All ({filteredEnquiries.length})
            </Text>
          </Pressable>
          {pipelineStages.map((st) => {
            const cnt = statusStats.find((r) => r.status === st.key)?.count || 0;
            const active = stageFilter === st.key;
            const hasItems = cnt > 0;
            return (
              <Pressable
                key={st.key}
                onPress={() => setStageFilter(active ? "all" : st.key)}
                style={{
                  flex: 1,
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 4,
                  backgroundColor: active ? st.color : hasItems ? "#DCFCE7" : "#E5E7EB",
                  borderWidth: active ? 1 : 0,
                  borderColor: "#111827",
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: "700",
                    color: active ? "#FFFFFF" : hasItems ? "#166534" : "#4B5563",
                  }}
                >
                  {st.label}
                </Text>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "800",
                    color: active ? "#FFFFFF" : hasItems ? "#166534" : "#6B7280",
                  }}
                >
                  {cnt}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* 3-Column CRM Workspace Body */}
        <View style={{ flex: 1, flexDirection: "row" }}>
          {/* LEFT RAIL: Modules & HoD Profile */}
          <ScrollView
            style={{ width: 224, maxWidth: 224, backgroundColor: "#FFFFFF", borderRightWidth: 1, borderRightColor: "#E5E7EB" }}
            contentContainerStyle={{ padding: 14, gap: 14 }}
          >
            {/* Profile Card */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: "#F3F4F6" }}>
              <View style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: "#334155", alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 14 }}>{initials}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13, fontWeight: "800", color: "#111827" }} numberOfLines={1}>
                  {user?.name || "HoD"}
                </Text>
                <Text style={{ fontSize: 11, color: "#6B7280" }} numberOfLines={1}>
                  HoD of Accessories
                </Text>
              </View>
            </View>

            {/* Modules */}
            <View style={{ gap: 4 }}>
              <Text style={{ fontSize: 10, fontWeight: "800", letterSpacing: 0.8, color: "#6B7280", marginBottom: 4 }}>
                HOD MODULES
              </Text>
              {HOD_MODULES.map((mod) => {
                const isActive = mod.key === "dashboard";
                return (
                  <Pressable
                    key={mod.key}
                    onPress={() => {
                      if (!isActive) router.push(mod.route as any);
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 9,
                      paddingHorizontal: 10,
                      paddingVertical: 8,
                      borderRadius: 6,
                      backgroundColor: isActive ? "#F1F5F9" : "transparent",
                    }}
                  >
                    <Ionicons name={mod.icon} size={16} color={isActive ? "#0F172A" : "#4B5563"} />
                    <Text style={{ fontSize: 12.5, fontWeight: isActive ? "800" : "600", color: isActive ? "#0F172A" : "#374151" }}>
                      {mod.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Branch Filter */}
            <View style={{ gap: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#F3F4F6" }}>
              <Text style={{ fontSize: 10, fontWeight: "800", letterSpacing: 0.8, color: "#6B7280", marginBottom: 4 }}>
                BRANCH SCOPE
              </Text>
              {["all", ...branches.map((b) => b.name)].map((bName) => {
                const active = selectedBranch === bName;
                return (
                  <Pressable
                    key={bName}
                    onPress={() => setSelectedBranch(bName)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 6,
                      backgroundColor: active ? "#EFF6FF" : "transparent",
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: active ? "700" : "500", color: active ? "#1D4ED8" : "#4B5563" }} numberOfLines={1}>
                      {bName === "all" ? "All Branches" : bName}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          {/* CENTER WORKSPACE */}
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 18, gap: 16 }}>
            {/* Tabs + Date Filter */}
            <View
              style={{
                backgroundColor: "#FFFFFF",
                borderRadius: 8,
                borderWidth: 1,
                borderColor: "#E5E7EB",
                paddingHorizontal: 16,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View style={{ flexDirection: "row", gap: 4 }}>
                {(
                  [
                    { key: "overview", label: "OVERVIEW" },
                    { key: "branches", label: "BRANCHES" },
                    { key: "executives", label: "EXECUTIVES" },
                    { key: "enquiries", label: "ENQUIRIES" },
                    { key: "downloads", label: "DOWNLOADS" },
                  ] as const
                ).map((t) => {
                  const active = wsTab === t.key;
                  return (
                    <Pressable
                      key={t.key}
                      onPress={() => setWsTab(t.key)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 13,
                        borderBottomWidth: 2.5,
                        borderBottomColor: active ? "#1D4ED8" : "transparent",
                      }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: active ? "800" : "600", color: active ? "#1D4ED8" : "#6B7280", letterSpacing: 0.4 }}>
                        {t.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={{ flexDirection: "row", gap: 4 }}>
                {(
                  [
                    { key: "all", label: "All" },
                    { key: "today", label: "Today" },
                    { key: "7d", label: "7D" },
                    { key: "30d", label: "30D" },
                  ] as { key: DateRangeKey; label: string }[]
                ).map((opt) => {
                  const active = dateRange === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => setDateRange(opt.key)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 5,
                        backgroundColor: active ? "#111827" : "#F3F4F6",
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: "700", color: active ? "#FFFFFF" : "#374151" }}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* 4 Solid Color-Blocked KPI Tiles (Creatio-style) */}
            <View style={{ flexDirection: "row", gap: 12 }}>
              {[
                { label: "Total Enquiries", value: String(filteredEnquiries.length), bg: "#1D4ED8" },
                { label: "Active Follow-ups", value: String(followUpCount), bg: "#1E40AF" },
                { label: "Conversion Rate", value: `${conversionRate}%`, bg: "#EA580C" },
                { label: "Closed Sales", value: formatINR(closedSalesValue), bg: "#15803D" },
              ].map((tile) => (
                <View
                  key={tile.label}
                  style={{
                    flex: 1,
                    backgroundColor: tile.bg,
                    borderRadius: 8,
                    paddingHorizontal: 16,
                    paddingVertical: 14,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: "600", color: "rgba(255,255,255,0.88)" }}>
                    {tile.label}
                  </Text>
                  <Text style={{ fontSize: 26, fontWeight: "800", color: "#FFFFFF", marginTop: 4 }}>
                    {tile.value}
                  </Text>
                </View>
              ))}
            </View>

            {/* TAB CONTENT */}
            {(wsTab === "overview" || wsTab === "branches") && (
              <View style={{ backgroundColor: "#FFFFFF", borderRadius: 8, borderWidth: 1, borderColor: "#E5E7EB", padding: 18, gap: 12 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ fontSize: 14, fontWeight: "800", color: "#111827" }}>
                    Sales by Branch
                  </Text>
                  <Pressable
                    onPress={handleExportBranchSummaryCsv}
                    style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 5, borderWidth: 1, borderColor: "#D1D5DB" }}
                  >
                    <Ionicons name="download-outline" size={13} color="#1D4ED8" />
                    <Text style={{ fontSize: 11.5, fontWeight: "700", color: "#1D4ED8" }}>Branch CSV</Text>
                  </Pressable>
                </View>
                <View style={{ borderTopWidth: 1, borderTopColor: "#E5E7EB" }}>
                  {branchStats.length === 0 ? (
                    <Text style={{ paddingVertical: 16, textAlign: "center", color: "#6B7280", fontSize: 12.5 }}>
                      No branch data in selected filter.
                    </Text>
                  ) : (
                    branchStats.map((row) => (
                      <View key={row.branchName} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F3F4F6", gap: 6 }}>
                        <View style={{ flexDirection: "row", alignItems: "center" }}>
                          <Text style={{ flex: 2, fontSize: 13, fontWeight: "700", color: "#111827" }}>{row.branchName}</Text>
                          <Text style={{ width: 65, textAlign: "right", fontSize: 12.5, color: "#4B5563" }}>{row.enquiries} enq</Text>
                          <Text style={{ width: 70, textAlign: "right", fontSize: 12.5, fontWeight: "700", color: "#15803D" }}>{row.billedCount} sold</Text>
                          <Text style={{ width: 55, textAlign: "right", fontSize: 12.5, color: "#EA580C", fontWeight: "700" }}>{row.conversionRate}%</Text>
                          <Text style={{ width: 100, textAlign: "right", fontSize: 13, fontWeight: "800", color: "#111827" }}>{formatINR(row.totalValue)}</Text>
                        </View>
                        <View style={{ height: 5, backgroundColor: "#F3F4F6", borderRadius: 99, overflow: "hidden" }}>
                          <View style={{ height: "100%", width: `${Math.max(4, Math.round((row.totalValue / maxBranchValue) * 100))}%`, backgroundColor: "#1D4ED8", borderRadius: 99 }} />
                        </View>
                      </View>
                    ))
                  )}
                </View>
              </View>
            )}

            {(wsTab === "overview" || wsTab === "executives") && (
              <View style={{ backgroundColor: "#FFFFFF", borderRadius: 8, borderWidth: 1, borderColor: "#E5E7EB", padding: 18, gap: 12 }}>
                <Text style={{ fontSize: 14, fontWeight: "800", color: "#111827" }}>
                  Sales by Executive
                </Text>
                <View style={{ borderTopWidth: 1, borderTopColor: "#E5E7EB" }}>
                  {executiveStats.length === 0 ? (
                    <Text style={{ paddingVertical: 16, textAlign: "center", color: "#6B7280", fontSize: 12.5 }}>
                      No executive data in selected filter.
                    </Text>
                  ) : (
                    executiveStats.map((row) => (
                      <View key={row.executiveName} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F3F4F6", gap: 6 }}>
                        <View style={{ flexDirection: "row", alignItems: "center" }}>
                          <Text style={{ flex: 2, fontSize: 13, fontWeight: "700", color: "#111827" }}>{row.executiveName}</Text>
                          <Text style={{ width: 80, textAlign: "right", fontSize: 12.5, color: "#4B5563" }}>{row.enquiries} enquiries</Text>
                          <Text style={{ width: 80, textAlign: "right", fontSize: 12.5, fontWeight: "700", color: "#15803D" }}>{row.billedCount} closed</Text>
                          <Text style={{ width: 105, textAlign: "right", fontSize: 13, fontWeight: "800", color: "#111827" }}>{formatINR(row.totalValue)}</Text>
                        </View>
                        <View style={{ height: 5, backgroundColor: "#F3F4F6", borderRadius: 99, overflow: "hidden" }}>
                          <View style={{ height: "100%", width: `${Math.max(4, Math.round((row.totalValue / maxExecValue) * 100))}%`, backgroundColor: "#15803D", borderRadius: 99 }} />
                        </View>
                      </View>
                    ))
                  )}
                </View>
              </View>
            )}

            {(wsTab === "overview" || wsTab === "enquiries") && (
              <View style={{ backgroundColor: "#FFFFFF", borderRadius: 8, borderWidth: 1, borderColor: "#E5E7EB", padding: 18, gap: 10 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ fontSize: 14, fontWeight: "800", color: "#111827" }}>
                    {stageFilter === "all" ? "Recent Enquiries" : `Enquiries — ${stageFilter.replace("_", " ").toUpperCase()}`} ({stageEnquiries.length})
                  </Text>
                  <Pressable onPress={() => router.push("/enquiries")}>
                    <Text style={{ fontSize: 12, fontWeight: "700", color: "#1D4ED8" }}>Open Full Pipeline →</Text>
                  </Pressable>
                </View>
                {stageEnquiries.length === 0 ? (
                  <Text style={{ paddingVertical: 16, textAlign: "center", color: "#6B7280", fontSize: 12.5 }}>
                    No enquiries match this filter.
                  </Text>
                ) : (
                  stageEnquiries.slice(0, 8).map((enq) => {
                    const st = String(enq.status || "new").toLowerCase();
                    const meta = STATUS_META[st] || { label: st, color: "#64748B" };
                    const execLabel =
                      enq.assignedToName ||
                      userNameMap.get(String(enq.createdByUserId || "")) ||
                      enq.createdByName ||
                      "Unassigned";
                    return (
                      <Pressable
                        key={enq.id}
                        onPress={() => router.push({ pathname: "/enquiry-review", params: { id: enq.id } })}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          paddingVertical: 10,
                          borderTopWidth: 1,
                          borderTopColor: "#F3F4F6",
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13, fontWeight: "700", color: "#111827" }}>{enq.customerName}</Text>
                          <Text style={{ fontSize: 11.5, color: "#6B7280" }}>
                            {enq.vehicleName || "Mahindra"} • {enq.branchName || "Autobahn Q1"} • {execLabel}
                          </Text>
                        </View>
                        <View style={{ alignItems: "flex-end", gap: 3 }}>
                          <Text style={{ fontSize: 13, fontWeight: "800", color: "#111827" }}>{formatINR(Number(enq.total || 0))}</Text>
                          <View style={{ backgroundColor: `${meta.color}18`, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}>
                            <Text style={{ fontSize: 10, fontWeight: "800", color: meta.color, textTransform: "uppercase" }}>{meta.label}</Text>
                          </View>
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </View>
            )}

            {wsTab === "downloads" && (
              <View style={{ backgroundColor: "#FFFFFF", borderRadius: 8, borderWidth: 1, borderColor: "#E5E7EB", padding: 18, gap: 12 }}>
                <Text style={{ fontSize: 14, fontWeight: "800", color: "#111827" }}>
                  Download Complete Branch Data (CSV)
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                  {downloadActions.map((d) => (
                    <Pressable
                      key={d.label}
                      onPress={d.onPress}
                      style={{
                        width: "48.5%",
                        borderWidth: 1,
                        borderColor: "#E5E7EB",
                        borderRadius: 8,
                        padding: 14,
                        backgroundColor: "#F9FAFB",
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                      }}
                    >
                      <View style={{ width: 34, height: 34, borderRadius: 8, backgroundColor: "#EFF6FF", alignItems: "center", justifyContent: "center" }}>
                        <Ionicons name={d.icon} size={17} color="#1D4ED8" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13, fontWeight: "700", color: "#111827" }}>{d.label}</Text>
                        <Text style={{ fontSize: 11, color: "#6B7280" }}>{d.sub}</Text>
                      </View>
                      <Ionicons name="download-outline" size={16} color="#1D4ED8" />
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </ScrollView>

          {/* RIGHT RAIL: Quick Insights & Exports (like Creatio right panel) */}
          <ScrollView
            style={{ width: 256, maxWidth: 256, backgroundColor: "#FFFFFF", borderLeftWidth: 1, borderLeftColor: "#E5E7EB" }}
            contentContainerStyle={{ padding: 14, gap: 14 }}
          >
            <View style={{ backgroundColor: "#FFF7ED", borderWidth: 1, borderColor: "#FED7AA", borderRadius: 8, padding: 12, gap: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: "800", color: "#C2410C" }}>
                HoD Insights Summary
              </Text>
              <Text style={{ fontSize: 11.5, color: "#7C2D12", lineHeight: 16 }}>
                Top Branch: {topBranch?.branchName || "—"} ({formatINR(topBranch?.totalValue || 0)})
              </Text>
              <Text style={{ fontSize: 11.5, color: "#7C2D12", lineHeight: 16 }}>
                Top Executive: {topExec?.executiveName || "—"} ({formatINR(topExec?.totalValue || 0)})
              </Text>
              <Text style={{ fontSize: 11.5, color: "#7C2D12", lineHeight: 16 }}>
                Stock Units: {stockTotal} • Staff: {users.length}
              </Text>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 10, fontWeight: "800", letterSpacing: 0.8, color: "#6B7280" }}>
                QUICK CSV EXPORTS
              </Text>
              {downloadActions.map((d) => (
                <Pressable
                  key={d.label}
                  onPress={d.onPress}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingVertical: 8,
                    paddingHorizontal: 10,
                    borderRadius: 6,
                    borderWidth: 1,
                    borderColor: "#E5E7EB",
                    backgroundColor: "#F9FAFB",
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: "600", color: "#1F2937" }}>{d.label}</Text>
                  <Ionicons name="download-outline" size={14} color="#1D4ED8" />
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar user={user} title="HoD Dashboard" scrollY={scrollY} />

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.scrollContent,
          !isDesktop && { paddingTop: headerSpacer, paddingBottom: 108 },
          isDesktop && styles.desktopContent,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Banner */}
        <View style={[styles.banner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.bannerTop}>
            <View style={[styles.badge, { backgroundColor: colors.surfaceSubtle, borderWidth: 1, borderColor: colors.border }]}>
              <Ionicons name="shield-checkmark" size={13} color="#475569" />
              <Text style={[styles.badgeText, { color: "#475569" }]}>HOD CONSOLE</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Pressable
                onPress={() => router.push("/team-hub")}
                style={({ pressed }) => [
                  styles.refreshBtn,
                  { backgroundColor: "#1E293B", borderColor: "#334155" },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Ionicons name="megaphone-outline" size={14} color="#FFFFFF" />
                <Text style={[styles.refreshText, { color: "#FFFFFF" }]}>Tasks &amp; Alerts</Text>
              </Pressable>
              <Pressable
                onPress={loadAll}
                style={({ pressed }) => [
                  styles.refreshBtn,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Ionicons name="refresh" size={15} color={colors.ink} />
                <Text style={[styles.refreshText, { color: colors.ink }]}>Refresh</Text>
              </Pressable>
            </View>
          </View>
          <Text style={[styles.bannerTitle, { color: colors.ink }]}>
            HoD Sales &amp; Operations Dashboard
          </Text>
          <Text style={[styles.bannerSub, { color: colors.muted }]}>
            Welcome, {user?.name || "Head of Department"} &bull; {branches.length} Branches &bull;{" "}
            {users.length} Staff &bull; {stockTotal} Stock Units
          </Text>
          <View style={styles.filterRow}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {(
                [
                  { key: "all", label: "All Time" },
                  { key: "today", label: "Today" },
                  { key: "7d", label: "7 Days" },
                  { key: "30d", label: "30 Days" },
                ] as { key: DateRangeKey; label: string }[]
              ).map((opt) => {
                const active = dateRange === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setDateRange(opt.key)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? "#334155" : colors.surfaceSubtle,
                        borderColor: active ? "#475569" : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: "700",
                        color: active ? "#FFFFFF" : colors.ink,
                      }}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              onPress={handleExportCsv}
              style={({ pressed }) => [
                styles.refreshBtn,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Ionicons name="download-outline" size={14} color={colors.ink} />
              <Text style={[styles.refreshText, { color: colors.ink }]}>Export Enquiries</Text>
            </Pressable>
          </View>
          {branches.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginTop: 4 }}>
              {["all", ...branches.map((b) => b.name)].map((bName) => {
                const active = selectedBranch === bName;
                return (
                  <Pressable
                    key={bName}
                    onPress={() => setSelectedBranch(bName)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? "rgba(15, 118, 110, 0.14)" : colors.surfaceSubtle,
                        borderColor: active ? "#0F766E" : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: "700",
                        color: active ? "#0F766E" : colors.muted,
                      }}
                    >
                      {bName === "all" ? "All Branches" : bName}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* KPI Cards */}
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.kpiLabel, { color: colors.muted }]}>TOTAL ENQUIRIES</Text>
            <Text style={[styles.kpiValue, { color: colors.ink }]}>{filteredEnquiries.length}</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.kpiLabel, { color: colors.muted }]}>CLOSED / BILLED</Text>
            <Text style={[styles.kpiValue, { color: "#10B981" }]}>{billedCount}</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.kpiLabel, { color: colors.muted }]}>CONVERSION RATE</Text>
            <Text style={[styles.kpiValue, { color: "#F59E0B" }]}>{conversionRate}%</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.kpiLabel, { color: colors.muted }]}>CLOSED SALES</Text>
            <Text style={[styles.kpiValue, { color: "#0F766E" }]}>
              {formatINR(closedSalesValue)}
            </Text>
          </View>
        </View>

        {/* 9 HoD Modules Launcher */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>HoD Modules</Text>
          <View style={styles.moduleGrid}>
            {HOD_MODULES.map((mod) => {
              const isActive = mod.key === "dashboard";
              return (
                <Pressable
                  key={mod.key}
                  onPress={() => {
                    if (!isActive) router.push(mod.route as any);
                  }}
                  style={({ pressed }) => [
                    styles.moduleTile,
                    isTablet ? { width: "31.5%" } : { width: "47.5%" },
                    {
                      backgroundColor: isActive ? colors.surfaceSubtle : colors.surfaceSubtle,
                      borderColor: isActive ? "#475569" : colors.border,
                    },
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <View style={[styles.moduleIcon, { backgroundColor: `${mod.color}20` }]}>
                    <Ionicons name={mod.icon} size={20} color={mod.color} />
                  </View>
                  <Text style={[styles.moduleLabel, { color: colors.ink }]} numberOfLines={1}>
                    {mod.label}
                  </Text>
                  <Text style={[styles.moduleSub, { color: colors.muted }]} numberOfLines={1}>
                    {mod.sub}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Enquiries by Status (Graphical Bar Chart) */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.tableHeaderRow}>
            <Ionicons name="bar-chart-outline" size={18} color="#475569" />
            <Text style={[styles.sectionTitle, { color: colors.ink, marginBottom: 0 }]}>
              Enquiries by Status
            </Text>
          </View>
          <View style={{ gap: 10 }}>
            {statusStats.map((row) => (
              <View key={row.status} style={{ gap: 4 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                    <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: row.color }} />
                    <Text style={{ fontSize: 12.5, fontWeight: "700", color: colors.ink }}>
                      {row.label}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 12, fontWeight: "700", color: colors.muted }}>
                    {row.count} ({row.pct}%)
                  </Text>
                </View>
                <View style={[styles.barTrack, { backgroundColor: colors.surfaceSubtle }]}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        width: `${row.count > 0 ? Math.max(6, row.pct) : 0}%`,
                        backgroundColor: row.color,
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Analytics Tables */}
        <View style={[styles.tablesWrap, isDesktop && styles.desktopTablesWrap]}>
          {/* Sales by Branch */}
          <View
            style={[
              styles.sectionCard,
              isDesktop && { flex: 1 },
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.tableHeaderRow}>
              <Ionicons name="business-outline" size={18} color="#475569" />
              <Text style={[styles.sectionTitle, { color: colors.ink, marginBottom: 0 }]}>
                Sales by Branch
              </Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ minWidth: 380, width: "100%" }}>
                <View style={[styles.tHead, { borderBottomColor: colors.border }]}>
                  <Text style={[styles.th, { flex: 2, color: colors.muted }]}>BRANCH</Text>
                  <Text style={[styles.th, styles.num, { color: colors.muted }]}>ENQ</Text>
                  <Text style={[styles.th, styles.num, { color: colors.muted }]}>SALES</Text>
                  <Text style={[styles.th, styles.num, { color: colors.muted }]}>CONV.</Text>
                  <Text style={[styles.th, styles.numVal, { color: colors.muted }]}>VALUE</Text>
                </View>
                {branchStats.length === 0 ? (
                  <Text style={[styles.emptyText, { color: colors.muted }]}>
                    No branch sales data yet.
                  </Text>
                ) : (
                  branchStats.map((row) => (
                    <View
                      key={row.branchName}
                      style={[styles.tRowBlock, { borderBottomColor: colors.border }]}
                    >
                      <View style={styles.tRowInner}>
                        <Text
                          style={[styles.td, { flex: 2, fontWeight: "700", color: colors.ink }]}
                          numberOfLines={1}
                        >
                          {row.branchName}
                        </Text>
                        <Text style={[styles.td, styles.num, { color: colors.muted }]}>
                          {row.enquiries}
                        </Text>
                        <Text style={[styles.td, styles.num, { color: "#10B981", fontWeight: "700" }]}>
                          {row.billedCount}
                        </Text>
                        <Text style={[styles.td, styles.num, { color: colors.muted }]}>
                          {row.conversionRate}%
                        </Text>
                        <Text style={[styles.td, styles.numVal, { color: colors.ink, fontWeight: "800" }]}>
                          {formatINR(row.totalValue)}
                        </Text>
                      </View>
                      <View style={[styles.barTrackThin, { backgroundColor: colors.surfaceSubtle }]}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              width: `${Math.max(4, Math.round((row.totalValue / maxBranchValue) * 100))}%`,
                              backgroundColor: "#3B82F6",
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ))
                )}
              </View>
            </ScrollView>
          </View>

          {/* Sales by Executive */}
          <View
            style={[
              styles.sectionCard,
              isDesktop && { flex: 1 },
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.tableHeaderRow}>
              <Ionicons name="person-outline" size={18} color="#475569" />
              <Text style={[styles.sectionTitle, { color: colors.ink, marginBottom: 0 }]}>
                Sales by Executive
              </Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ minWidth: 340, width: "100%" }}>
                <View style={[styles.tHead, { borderBottomColor: colors.border }]}>
                  <Text style={[styles.th, { flex: 2, color: colors.muted }]}>EXECUTIVE</Text>
                  <Text style={[styles.th, styles.num, { color: colors.muted }]}>ENQ</Text>
                  <Text style={[styles.th, styles.num, { color: colors.muted }]}>CLOSED</Text>
                  <Text style={[styles.th, styles.numVal, { color: colors.muted }]}>VALUE</Text>
                </View>
                {executiveStats.length === 0 ? (
                  <Text style={[styles.emptyText, { color: colors.muted }]}>
                    No executive sales data yet.
                  </Text>
                ) : (
                  executiveStats.map((row) => (
                    <View
                      key={row.executiveName}
                      style={[styles.tRowBlock, { borderBottomColor: colors.border }]}
                    >
                      <View style={styles.tRowInner}>
                        <Text
                          style={[styles.td, { flex: 2, fontWeight: "700", color: colors.ink }]}
                          numberOfLines={1}
                        >
                          {row.executiveName}
                        </Text>
                        <Text style={[styles.td, styles.num, { color: colors.muted }]}>
                          {row.enquiries}
                        </Text>
                        <Text style={[styles.td, styles.num, { color: "#10B981", fontWeight: "700" }]}>
                          {row.billedCount}
                        </Text>
                        <Text style={[styles.td, styles.numVal, { color: colors.ink, fontWeight: "800" }]}>
                          {formatINR(row.totalValue)}
                        </Text>
                      </View>
                      <View style={[styles.barTrackThin, { backgroundColor: colors.surfaceSubtle }]}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              width: `${Math.max(4, Math.round((row.totalValue / maxExecValue) * 100))}%`,
                              backgroundColor: "#10B981",
                            },
                          ]}
                        />
                      </View>
                    </View>
                  ))
                )}
              </View>
            </ScrollView>
          </View>
        </View>

        {/* HoD Full Branch Data Downloads (placed below statistics) */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.tableHeaderRow}>
            <Ionicons name="cloud-download-outline" size={18} color="#0F766E" />
            <Text style={[styles.sectionTitle, { color: colors.ink, marginBottom: 0 }]}>
              Download Complete Branch Data (CSV)
            </Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {[
              { label: `Enquiries (${filteredEnquiries.length})`, onPress: handleExportCsv, icon: "chatbubbles-outline" as const },
              { label: `Branch Summary (${branchStats.length})`, onPress: handleExportBranchSummaryCsv, icon: "business-outline" as const },
              { label: `Stock Records (${stockRecords.length})`, onPress: handleExportStockCsv, icon: "cube-outline" as const },
              { label: `Accessories (${accessories.length})`, onPress: handleExportAccessoriesCsv, icon: "pricetag-outline" as const },
              { label: `Vehicles (${vehicles.length})`, onPress: handleExportVehiclesCsv, icon: "car-sport-outline" as const },
              { label: `Staff Roster (${users.length})`, onPress: handleExportStaffCsv, icon: "people-outline" as const },
            ].map((btn) => (
              <Pressable
                key={btn.label}
                onPress={btn.onPress}
                style={({ pressed }) => [
                  styles.refreshBtn,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.border,
                    paddingVertical: 8,
                    paddingHorizontal: 12,
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Ionicons name={btn.icon} size={14} color="#475569" />
                <Text style={[styles.refreshText, { color: colors.ink }]}>{btn.label}</Text>
                <Ionicons name="download-outline" size={13} color={colors.muted} />
              </Pressable>
            ))}
          </View>
        </View>

        {/* Recent Enquiries */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <View style={[styles.tableHeaderRow, { marginBottom: 0 }]}>
              <Ionicons name="time-outline" size={18} color="#475569" />
              <Text style={[styles.sectionTitle, { color: colors.ink, marginBottom: 0 }]}>
                Recent Enquiries
              </Text>
            </View>
            <Pressable onPress={() => router.push("/enquiries")}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#0F766E" }}>
                View All →
              </Text>
            </Pressable>
          </View>
          {recentEnquiries.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.muted }]}>No enquiries recorded yet.</Text>
          ) : (
            <View style={{ gap: 10 }}>
              {recentEnquiries.map((enq) => {
                const st = String(enq.status || "new").toLowerCase();
                const meta = STATUS_META[st] || { label: st, color: "#64748B" };
                const execLabel =
                  enq.assignedToName ||
                  userNameMap.get(String(enq.createdByUserId || "")) ||
                  enq.createdByName ||
                  "Unassigned";
                return (
                  <Pressable
                    key={enq.id}
                    onPress={() => router.push({ pathname: "/enquiry-review", params: { id: enq.id } })}
                    style={({ pressed }) => [
                      styles.recentRow,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ fontSize: 13.5, fontWeight: "800", color: colors.ink }} numberOfLines={1}>
                        {enq.customerName || "Customer"}
                      </Text>
                      <Text style={{ fontSize: 11.5, color: colors.muted }} numberOfLines={1}>
                        {enq.vehicleName || "Mahindra"} • {enq.branchName || "Autobahn Q1"} • {execLabel}
                      </Text>
                    </View>
                    <View style={{ alignItems: "flex-end", gap: 4 }}>
                      <Text style={{ fontSize: 13, fontWeight: "800", color: colors.ink }}>
                        {formatINR(Number(enq.total || 0))}
                      </Text>
                      <View style={{ backgroundColor: `${meta.color}22`, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 }}>
                        <Text style={{ fontSize: 10, fontWeight: "800", color: meta.color, textTransform: "uppercase" }}>
                          {meta.label}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </Animated.ScrollView>

      <BottomBar user={user} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: {
    padding: 16,
    gap: 16,
    paddingBottom: 80,
  },
  desktopContent: {
    maxWidth: 1200,
    width: "100%",
    alignSelf: "center",
    padding: 24,
  },
  banner: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    gap: 8,
  },
  bannerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  refreshBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  refreshText: {
    fontSize: 12,
    fontWeight: "700",
  },
  bannerTitle: {
    fontSize: 22,
    fontWeight: "900",
  },
  bannerSub: {
    fontSize: 13,
  },
  filterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 6,
  },
  filterChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  kpiCard: {
    flexGrow: 1,
    minWidth: 150,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  kpiLabel: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  kpiValue: {
    fontSize: 24,
    fontWeight: "900",
    marginTop: 6,
  },
  sectionCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    marginBottom: 12,
  },
  moduleGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  moduleTile: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  moduleIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  moduleLabel: {
    fontSize: 14,
    fontWeight: "800",
  },
  moduleSub: {
    fontSize: 11.5,
  },
  tablesWrap: {
    flexDirection: "column",
    gap: 16,
  },
  desktopTablesWrap: {
    flexDirection: "row",
  },
  tableHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  tHead: {
    flexDirection: "row",
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  th: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  tRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tRowBlock: {
    paddingVertical: 10,
    gap: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tRowInner: {
    flexDirection: "row",
    alignItems: "center",
  },
  barTrack: {
    height: 8,
    borderRadius: 999,
    overflow: "hidden",
  },
  barTrackThin: {
    height: 5,
    borderRadius: 999,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 999,
  },
  recentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  td: {
    fontSize: 12.5,
  },
  num: {
    width: 58,
    textAlign: "right",
  },
  numVal: {
    width: 96,
    textAlign: "right",
  },
  emptyText: {
    paddingVertical: 18,
    textAlign: "center",
    fontSize: 13,
  },
});
