import { useEffect, useState, useMemo, useCallback } from "react";
import { router, useFocusEffect } from "expo-router";
import { useTheme } from "../lib/Theme";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  ScrollView,
  Platform,
  TextInput,
  useWindowDimensions
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as Linking from "expo-linking";
import {
  Accessory,
  CustomerEnquiry,
  loadAccessories,
  loadEnquiries,
  loadSession,
  loadVehicles,
  Vehicle,
  deleteEnquiry,
  revertBilledOrderStock,
  AppUser,
  subscribeToRealtime
} from "../data/store";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { customAlert, showConfirm } from "../lib/CustomAlert";
import { BottomBar } from "../lib/BottomBar";
import { LoadingScreen } from "../lib/LoadingScreen";
import { SyncRefreshButton } from "../lib/SyncRefreshButton";
import { formatINR, printQuotation } from "../lib/QuotationPdf";

export default function Enquiries() {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();
  const isTablet = width >= 640;

  const [user, setUser] = useState<AppUser | null>(null);
  const [items, setItems] = useState<CustomerEnquiry[]>([]);
  const [vehiclesList, setVehiclesList] = useState<Vehicle[]>([]);
  const [accessoryList, setAccessoryList] = useState<Accessory[]>([]);
  const [allowed, setAllowed] = useState(false);
  const [syncing, setSyncing] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [manualSyncing, setManualSyncing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<
    "all" | "new" | "follow_up" | "contacted" | "closed" | "billed" | "reverted"
  >("all");
  const canRevertStock =
    user?.role === "super_admin" || user?.role === "admin" || user?.canManageStock;

  const refresh = async () => {
    setManualSyncing(true);
    try {
      const [loadedEnquiries, loadedVehicles, loadedAccessories] = await Promise.all([
        loadEnquiries(),
        loadVehicles(),
        loadAccessories(),
        new Promise<void>(resolve => setTimeout(resolve, 450))
      ]);
      setItems(loadedEnquiries);
      setVehiclesList(loadedVehicles);
      setAccessoryList(loadedAccessories);
    } finally {
      setManualSyncing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setSyncing(true);

      Promise.all([
        loadSession(),
        loadEnquiries(),
        loadVehicles(),
        loadAccessories(),
        new Promise<void>(resolve => setTimeout(resolve, 600))
      ]).then(([session, loadedEnquiries, loadedVehicles, loadedAccessories]) => {
        if (!active) return;
        const canAccessEnquiries =
          session?.role === "super_admin" ||
          session?.role === "admin" ||
          session?.role === "hod" ||
          session?.role === "manager" ||
          session?.role === "sales_executive" ||
          session?.canViewEnquiries;
        if (!canAccessEnquiries) {
          router.replace("/");
          return;
        }
        setUser(session);
        setAllowed(true);
        setItems(loadedEnquiries);
        setVehiclesList(loadedVehicles);
        setAccessoryList(loadedAccessories);
        setSyncing(false);
      });

      return () => {
        active = false;
      };
    }, [])
  );

  useEffect(() => {
    // Realtime live sync across devices
    const unsubscribe = subscribeToRealtime((table) => {
      if (table === "enquiries") loadEnquiries().then(setItems);
      if (table === "vehicles") loadVehicles().then(setVehiclesList);
      if (table === "accessories") loadAccessories().then(setAccessoryList);
    });
    return unsubscribe;
  }, []);

  const dueCount = useMemo(() => {
    return items.filter(
      item =>
        item.status === "follow_up" &&
        item.followUpAt &&
        new Date(item.followUpAt).getTime() <= Date.now() + 86400000
    ).length;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter(item => {
      if (user?.role === "sales_executive") {
        const isAssignedToMe =
          (item.assignedToUserId && String(item.assignedToUserId) === String(user.id)) ||
          String(item.createdByUserId) === String(user.id);
        if (!isAssignedToMe) return false;
      }
      const vehicle = vehiclesList.find(v => String(v.id) === String(item.vehicleId));
      const text = `${item.customerName} ${item.phone} ${item.email || ""} ${item.vinNumber || ""} ${item.assignedToName || ""} ${vehicle?.model || ""} ${vehicle?.variant || ""} ${item.notes || ""}`.toLowerCase();
      const matchesSearch = !q || text.includes(q);
      const matchesStatus = statusFilter === "all" || item.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [items, searchQuery, statusFilter, vehiclesList, user?.id, user?.role]);

  if (!allowed || syncing) return <LoadingScreen message="Syncing live enquiries..." />;

  const handlePrint = async (item: CustomerEnquiry) => {
    const vehicle = vehiclesList.find(v => String(v.id) === String(item.vehicleId)) || {
      id: item.vehicleId,
      model: "Mahindra Vehicle",
      variant: "Standard",
      year: 2026
    };
    const selected = accessoryList.filter(a => item.accessoryIds.map(String).includes(String(a.id)));
    const partsSub = selected.reduce((s, a) => s + a.price, 0);
    const labourSub = selected.reduce((s, a) => s + a.install, 0);

    await printQuotation({
      customerName: item.customerName,
      phone: item.phone,
      email: item.email,
      vehicle,
      selectedAccessories: selected,
      subtotal: partsSub,
      labourTotal: labourSub,
      gstTotal: item.gst,
      grandTotal: item.total,
      quoteId: item.id,
      dateString: new Date(item.createdAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
      }),
      salesRepName: item.createdByName || "Sales Consultant",
      branchName: item.branchName || "Autobahn Q1",
      notes: item.notes
    });
  };

  const handleWhatsApp = (item: CustomerEnquiry) => {
    const vehicle = vehiclesList.find(v => String(v.id) === String(item.vehicleId));
    const message = `Hello ${item.customerName}, greeting from Autobahn Mahindra! Here is your official accessories estimate for ${vehicle?.model || "your vehicle"} ${vehicle?.variant || ""}: Grand Total ${formatINR(item.total)}. Please let us know if you would like to proceed with fitment!`;
    const cleanPhone = item.phone.replace(/[^0-9]/g, "");
    const url = cleanPhone.length >= 10
      ? `https://wa.me/${cleanPhone.startsWith("91") ? cleanPhone : "91" + cleanPhone}?text=${encodeURIComponent(message)}`
      : `https://wa.me/?text=${encodeURIComponent(message)}`;
    Linking.openURL(url);
  };

  const handleCall = (phone: string) => {
    Linking.openURL(`tel:${phone}`);
  };

  const exportCsv = async (item: CustomerEnquiry) => {
    const vehicle = vehiclesList.find(v => String(v.id) === String(item.vehicleId));
    const selected = accessoryList.filter(a => item.accessoryIds.map(String).includes(String(a.id)));
    const rows = [
      ["QUOTATION ID", item.id],
      ["Customer Name", item.customerName],
      ["Phone", item.phone],
      ["Email", item.email || "N/A"],
      ["Vehicle", `${vehicle?.model || ""} ${vehicle?.variant || ""}`],
      ["Created Date", new Date(item.createdAt).toLocaleString("en-IN")],
      ["Status", item.status.toUpperCase()],
      ["Follow-up Scheduled", item.followUpAt || "N/A"],
      ["Notes", item.notes || "None"],
      ["", ""],
      ["Accessory SKU", "Description", "Category", "Selling Price", "Installation", "GST %", "Total"]
    ];

    selected.forEach(a => {
      const lineTot = Math.round((a.price + a.install) * (1 + (a.gst || 18) / 100));
      rows.push([a.code, a.name, a.category, String(a.price), String(a.install), `${a.gst}%`, String(lineTot)]);
    });

    rows.push(["", "", "", "", "Subtotal", "", String(Math.round(item.subtotal))]);
    rows.push(["", "", "", "", "GST", "", String(Math.round(item.gst))]);
    rows.push(["", "", "", "", "GRAND TOTAL", "", String(Math.round(item.total))]);

    const csvContent = rows
      .map(r => r.map(val => `"${String(val).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");

    const filename = `quote-${item.id}-${item.customerName.replace(/\s+/g, "_")}.csv`;

    if (Platform.OS === "web") {
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const uri = `${FileSystem.documentDirectory}${filename}`;
    await FileSystem.writeAsStringAsync(uri, csvContent, {
      encoding: FileSystem.EncodingType.UTF8
    });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: "text/csv", dialogTitle: "Export Quote" });
    } else {
      customAlert("Export Saved", `CSV quotation export file saved to device storage:\n${filename}`, undefined, "success");
    }
  };

  const handleDelete = (item: CustomerEnquiry) => {
    customAlert(
      "Delete Customer Enquiry",
      `Are you sure you want to permanently delete the quotation record for ${item.customerName}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Record",
          style: "destructive",
          onPress: async () => {
            await deleteEnquiry(item.id);
            await refresh();
          }
        }
      ],
      "warning"
    );
  };

  const handleRevertBillStock = (item: CustomerEnquiry) => {
    showConfirm(
      "Revert Billed Stock?",
      `Restore all stock quantities deducted for bill #${item.id} (${item.customerName}) back into warehouse inventory?`,
      async () => {
        await revertBilledOrderStock(item, user);
        await refresh();
        customAlert(
          "Stock Restored",
          `All billed items for ${item.customerName} (#${item.id}) have been returned to stock.`,
          undefined,
          "success"
        );
      },
      undefined,
      "Revert Stock",
      true
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar
        user={user}
        title="Customer Enquiries"
        showBack
        scrollY={scrollY}
        rightAction={
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <SyncRefreshButton
              syncing={manualSyncing}
              onPress={refresh}
              compact={!isDesktop}
            />
            <Pressable
              style={({ pressed }) => [
                styles.newEnquiryBtn,
                { backgroundColor: colors.primary },
                pressed && { opacity: 0.85 }
              ]}
              onPress={() => router.push("/estimate")}
            >
              <Ionicons name="add" size={16} color="#FFFFFF" />
              <Text style={styles.newEnquiryBtnText}>{isTablet ? "New Estimate" : "New"}</Text>
            </Pressable>
          </View>
        }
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
        {/* Follow-up Due Banner */}
        {dueCount > 0 && (
          <View style={[styles.dueBanner, { backgroundColor: colors.warningLight, borderColor: colors.warning }]}>
            <Ionicons name="alert-circle" size={24} color={colors.warning} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.dueBannerTitle, { color: colors.ink }]}>
                {dueCount} Follow-up call{dueCount > 1 ? "s" : ""} pending attention
              </Text>
              <Text style={[styles.dueBannerSub, { color: colors.muted }]}>
                Review prospective buyers and follow up on accessory fitment quotations.
              </Text>
            </View>
            <Pressable
              style={[styles.dueFilterBtn, { backgroundColor: colors.warning }]}
              onPress={() => setStatusFilter("follow_up")}
            >
              <Text style={styles.dueFilterBtnText}>Show Follow-ups</Text>
            </Pressable>
          </View>
        )}

        {/* Search & Status Filters */}
        <View style={styles.filterSection}>
          <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="search" size={18} color={colors.muted} />
            <TextInput
              style={[styles.searchInput, { color: colors.ink }]}
              placeholder="Search customer, phone or model..."
              placeholderTextColor={colors.muted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery("")}>
                <Ionicons name="close-circle" size={18} color={colors.muted} />
              </Pressable>
            )}
          </View>

          {/* Status Tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statusTabs}>
            {[
              { key: "all", label: `All (${items.length})` },
              { key: "billed", label: `Billed (${items.filter(i => i.status === "billed").length})` },
              { key: "reverted", label: `Reverted (${items.filter(i => i.status === "reverted").length})` },
              { key: "new", label: `New (${items.filter(i => i.status === "new").length})` },
              { key: "follow_up", label: `Follow-up (${items.filter(i => i.status === "follow_up").length})` },
              { key: "contacted", label: `Contacted (${items.filter(i => i.status === "contacted").length})` },
              { key: "closed", label: `Closed (${items.filter(i => i.status === "closed").length})` }
            ].map(tab => {
              const isActive = statusFilter === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  style={[
                    styles.statusTab,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                    isActive && { backgroundColor: colors.primary, borderColor: colors.primary }
                  ]}
                  onPress={() => setStatusFilter(tab.key as any)}
                >
                  <Text
                    style={[
                      styles.statusTabText,
                      { color: isActive ? "#FFFFFF" : colors.inkSecondary }
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Enquiry Cards List */}
        {filteredItems.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="document-text-outline" size={48} color={colors.muted} />
            <Text style={[styles.emptyTitle, { color: colors.ink }]}>No Enquiries Found</Text>
            <Text style={[styles.emptySub, { color: colors.muted }]}>
              {searchQuery
                ? "No customer enquiries match your search query."
                : "No enquiries have been recorded yet. Start by generating an estimate."}
            </Text>
            <Pressable
              style={[styles.createEstimateBtn, { backgroundColor: colors.primary }]}
              onPress={() => router.push("/estimate")}
            >
              <Text style={styles.createEstimateBtnText}>Create New Estimate</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.enquiryGrid}>
            {filteredItems.map(item => {
              const vehicle = vehiclesList.find(v => String(v.id) === String(item.vehicleId));
              const isFollowUpDue =
                item.status === "follow_up" &&
                item.followUpAt &&
                new Date(item.followUpAt).getTime() <= Date.now() + 86400000;

              return (
                <View
                  key={item.id}
                  style={[
                    styles.enquiryCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                    isFollowUpDue && { borderColor: colors.warning, borderWidth: 1.5 }
                  ]}
                >
                  {/* Card Header */}
                  <View style={styles.cardTop}>
                    <View style={styles.customerCol}>
                      <View style={styles.nameRow}>
                        <Text style={[styles.customerName, { color: colors.ink }]}>
                          {item.customerName}
                        </Text>
                        <View
                          style={[
                            styles.statusBadge,
                            item.status === "follow_up" || item.status === "reverted"
                              ? { backgroundColor: colors.warningLight }
                              : item.status === "contacted"
                              ? { backgroundColor: colors.infoLight }
                              : item.status === "closed" || item.status === "billed"
                              ? { backgroundColor: colors.successLight }
                              : { backgroundColor: colors.softPrimary }
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusBadgeText,
                              item.status === "follow_up" || item.status === "reverted"
                                ? { color: colors.warning }
                                : item.status === "contacted"
                                ? { color: colors.info }
                                : item.status === "closed" || item.status === "billed"
                                ? { color: colors.success }
                                : { color: colors.primary }
                            ]}
                          >
                            {item.status === "billed"
                              ? "BILLED • STOCK DEDUCTED"
                              : item.status === "reverted"
                              ? "REVERTED TO STOCK"
                              : item.status.replace("_", " ").toUpperCase()}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.metaRow}>
                        <Pressable onPress={() => handleCall(item.phone)} style={styles.phoneClickable}>
                          <Ionicons name="call-outline" size={13} color={colors.primary} />
                          <Text style={[styles.phoneText, { color: colors.primary }]}>{item.phone}</Text>
                        </Pressable>
                        {item.email ? (
                          <Text style={[styles.metaText, { color: colors.muted }]}>• {item.email}</Text>
                        ) : null}
                      </View>
                    </View>

                    <View style={styles.priceCol}>
                      <Text style={[styles.priceTag, { color: colors.primary }]}>
                        {formatINR(item.total)}
                      </Text>
                      <Text style={[styles.dateText, { color: colors.muted }]}>
                        {new Date(item.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short"
                        })}
                      </Text>
                    </View>
                  </View>

                  {/* Vehicle & Accessory Info Box */}
                  <View style={[styles.vehicleDetailBox, { backgroundColor: colors.surfaceSubtle }]}>
                    <View style={styles.vehicleLine}>
                      <Ionicons name="car-sport" size={16} color={colors.primary} />
                      <Text style={[styles.vehicleLineText, { color: colors.ink }]}>
                        {vehicle?.model} - {vehicle?.variant} ({vehicle?.year})
                      </Text>
                    </View>
                    <Text style={[styles.accessoriesCount, { color: colors.muted }]}>
                      {item.accessoryIds.length} Accessories Included • Quoted by {item.createdByName}
                    </Text>
                    {item.notes ? (
                      <Text style={[styles.notesExcerpt, { color: colors.inkSecondary }]} numberOfLines={2}>
                        "{item.notes}"
                      </Text>
                    ) : null}
                  </View>

                  {/* Follow-up reminder if set */}
                  {item.followUpAt && (
                    <View style={styles.followUpRow}>
                      <Ionicons
                        name="calendar-outline"
                        size={14}
                        color={isFollowUpDue ? colors.warning : colors.muted}
                      />
                      <Text
                        style={[
                          styles.followUpText,
                          { color: isFollowUpDue ? colors.warning : colors.muted },
                          isFollowUpDue && { fontWeight: "800" }
                        ]}
                      >
                        Follow-up scheduled: {new Date(item.followUpAt).toLocaleDateString("en-IN")}
                        {item.followUpNotes ? ` — ${item.followUpNotes}` : ""}
                      </Text>
                    </View>
                  )}

                  {/* Actions Footer */}
                  <View style={[styles.cardActions, { borderTopColor: colors.border }]}>
                    <Pressable
                      style={({ pressed }) => [
                        styles.reviewBtn,
                        { backgroundColor: colors.primary },
                        pressed && { opacity: 0.85 }
                      ]}
                      onPress={() =>
                        router.push({
                          pathname: "/enquiry-review",
                          params: { id: item.id }
                        })
                      }
                    >
                      <Ionicons name="create-outline" size={15} color="#FFFFFF" />
                      <Text style={styles.reviewBtnText}>Review & Follow-up</Text>
                    </Pressable>

                    <Pressable
                      style={({ pressed }) => [
                        styles.actionIconBtn,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                        pressed && { opacity: 0.7 }
                      ]}
                      onPress={() => handlePrint(item)}
                      accessibilityLabel="Print quotation"
                    >
                      <Ionicons name="print-outline" size={16} color={colors.ink} />
                      <Text style={[styles.actionBtnLabel, { color: colors.ink }]}>Print</Text>
                    </Pressable>

                    <Pressable
                      style={({ pressed }) => [
                        styles.actionBtn,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                        pressed && { opacity: 0.7 }
                      ]}
                      onPress={() => handlePrint(item)}
                      accessibilityLabel="Download as PDF"
                    >
                      <Ionicons name="document-text-outline" size={16} color="#D96B43" />
                      <Text style={[styles.actionBtnLabel, { color: "#D96B43" }]}>PDF</Text>
                    </Pressable>

                    <Pressable
                      style={({ pressed }) => [
                        styles.actionIconBtn,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                        pressed && { opacity: 0.7 }
                      ]}
                      onPress={() => handleWhatsApp(item)}
                      accessibilityLabel="Share on WhatsApp"
                    >
                      <Ionicons name="logo-whatsapp" size={16} color="#059669" />
                      <Text style={[styles.actionBtnLabel, { color: "#059669" }]}>WhatsApp</Text>
                    </Pressable>

                    <Pressable
                      style={({ pressed }) => [
                        styles.actionIconBtn,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                        pressed && { opacity: 0.7 }
                      ]}
                      onPress={() => exportCsv(item)}
                      accessibilityLabel="Export CSV"
                    >
                      <Ionicons name="download-outline" size={16} color={colors.ink} />
                      <Text style={[styles.actionBtnLabel, { color: colors.ink }]}>CSV</Text>
                    </Pressable>

                    {canRevertStock && item.status === "billed" && (
                      <Pressable
                        style={({ pressed }) => [
                          styles.actionIconBtn,
                          { backgroundColor: colors.warningLight, borderColor: colors.warning },
                          pressed && { opacity: 0.75 }
                        ]}
                        onPress={() => handleRevertBillStock(item)}
                        accessibilityLabel="Revert stock deduction"
                      >
                        <Ionicons name="refresh-outline" size={16} color={colors.warning} />
                        <Text style={[styles.actionBtnLabel, { color: colors.warning }]}>Revert Stock</Text>
                      </Pressable>
                    )}

                    <Pressable
                      style={({ pressed }) => [
                        styles.actionIconBtn,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                        pressed && { opacity: 0.7 }
                      ]}
                      onPress={() => handleDelete(item)}
                      accessibilityLabel="Delete enquiry"
                    >
                      <Ionicons name="trash-outline" size={16} color="#DC2626" />
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </Animated.ScrollView>

      <BottomBar user={user} enquiriesBadge={dueCount} />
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
  newEnquiryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8
  },
  newEnquiryBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  dueBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 20
  },
  dueBannerTitle: {
    fontSize: 14,
    fontWeight: "800"
  },
  dueBannerSub: {
    fontSize: 12,
    marginTop: 2
  },
  dueFilterBtn: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8
  },
  dueFilterBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  filterSection: {
    marginBottom: 20,
    gap: 12
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0
  },
  statusTabs: {
    gap: 8,
    paddingVertical: 2
  },
  statusTab: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1
  },
  statusTabText: {
    fontSize: 12,
    fontWeight: "700"
  },
  emptyCard: {
    padding: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    marginTop: 12
  },
  emptySub: {
    fontSize: 13,
    textAlign: "center",
    marginTop: 4,
    marginBottom: 20,
    maxWidth: 400
  },
  createEstimateBtn: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10
  },
  createEstimateBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800"
  },
  enquiryGrid: {
    gap: 16
  },
  enquiryCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 12
  },
  customerCol: {
    flex: 1
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap"
  },
  customerName: {
    fontSize: 17,
    fontWeight: "900"
  },
  statusBadge: {
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderRadius: 6
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: "800"
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
    flexWrap: "wrap"
  },
  phoneClickable: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  phoneText: {
    fontSize: 12,
    fontWeight: "700"
  },
  metaText: {
    fontSize: 12
  },
  priceCol: {
    alignItems: "flex-end"
  },
  priceTag: {
    fontSize: 18,
    fontWeight: "900"
  },
  dateText: {
    fontSize: 11,
    marginTop: 2
  },
  vehicleDetailBox: {
    padding: 12,
    borderRadius: 12,
    marginBottom: 10
  },
  vehicleLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  vehicleLineText: {
    fontSize: 13,
    fontWeight: "800"
  },
  accessoriesCount: {
    fontSize: 11.5,
    marginTop: 4
  },
  notesExcerpt: {
    fontSize: 12,
    fontStyle: "italic",
    marginTop: 6
  },
  followUpRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 12
  },
  followUpText: {
    fontSize: 12
  },
  cardActions: {
    borderTopWidth: 1,
    paddingTop: 12,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8
  },
  reviewBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8
  },
  reviewBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  actionIconBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1
  },
  actionBtnLabel: {
    fontSize: 12,
    fontWeight: "700"
  }
});
