import { useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import {
  Accessory,
  StockRecord,
  loadAccessories,
  loadSession,
  loadStock,
  saveStock,
  deleteStock,
  AppUser
} from "../data/store";
import { useTheme } from "../lib/Theme";
import { Navbar } from "../lib/Navbar";
import { customAlert } from "../lib/CustomAlert";
import { BottomBar } from "../lib/BottomBar";

export default function AdminStock() {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;

  const [user, setUser] = useState<AppUser | null>(null);
  const [allowed, setAllowed] = useState(false);
  const [records, setRecords] = useState<StockRecord[]>([]);
  const [accessoryList, setAccessoryList] = useState<Accessory[]>([]);

  // Search & Filters
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "low">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Form states
  const [showInwardForm, setShowInwardForm] = useState(false);
  const [selectedAccId, setSelectedAccId] = useState<string | number>("");
  const [quantity, setQuantity] = useState("10");
  const [supplier, setSupplier] = useState("");
  const [receivedAt, setReceivedAt] = useState(new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  const refresh = async () => {
    const loadedRecords = await loadStock();
    setRecords(loadedRecords);
  };

  useEffect(() => {
    Promise.all([loadSession(), loadAccessories(), loadStock()]).then(
      ([session, loadedAccessories, loadedRecords]) => {
        const canManage = session?.role === "super_admin" || session?.canManageStock;
        if (!canManage) {
          router.replace("/");
          return;
        }
        setUser(session);
        setAllowed(true);
        setAccessoryList(loadedAccessories);
        setRecords(loadedRecords);
        if (loadedAccessories.length > 0) setSelectedAccId(loadedAccessories[0].id);
      }
    );
  }, []);

  // Compute stock totals per accessory
  const stockTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    records.forEach(r => {
      const key = String(r.accessoryId);
      totals[key] = (totals[key] || 0) + r.quantity;
    });
    return totals;
  }, [records]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    accessoryList.forEach(a => {
      if (a.category) set.add(a.category);
    });
    return ["all", ...Array.from(set).sort()];
  }, [accessoryList]);

  const visibleAccessories = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accessoryList.filter(a => {
      const stock = stockTotals[String(a.id)] || 0;
      const text = `${a.name} ${a.code} ${a.category}`.toLowerCase();
      const matchesQuery = !q || text.includes(q);
      const matchesCategory = categoryFilter === "all" || a.category === categoryFilter;
      const matchesStatus = statusFilter === "all" || stock <= 3;
      return matchesQuery && matchesCategory && matchesStatus;
    });
  }, [accessoryList, stockTotals, query, categoryFilter, statusFilter]);

  const saveInward = async () => {
    const qty = Number(quantity);
    if (!selectedAccId || !Number.isFinite(qty) || qty <= 0) {
      customAlert("Invalid Input", "Please select an accessory and enter a valid quantity greater than zero.", undefined, "warning");
      return;
    }

    const targetAcc = accessoryList.find(a => String(a.id) === String(selectedAccId));
    const newRecord: StockRecord = {
      id: `STK-${Date.now().toString().slice(-6)}`,
      accessoryId: selectedAccId,
      accessoryName: targetAcc?.name || "Mahindra Genuine Accessory",
      quantity: qty,
      supplier: supplier.trim() || "Mahindra Genuine Logistics",
      receivedAt: receivedAt.trim() || new Date().toISOString().slice(0, 10),
      reference: reference.trim() || `PO-${Date.now().toString().slice(-4)}`,
      notes: notes.trim()
    };

    await saveStock(newRecord);
    setShowInwardForm(false);
    setSupplier("");
    setReference("");
    setNotes("");
    await refresh();
    customAlert("Stock Recorded", `Received ${qty} units of stock into warehouse inventory.`, undefined, "success");
  };

  const quickAdjust = async (accId: string | number, delta: number) => {
    const record: StockRecord = {
      id: `ADJ-${Date.now().toString().slice(-6)}`,
      accessoryId: accId,
      quantity: delta,
      supplier: "Manual Showroom Adjustment",
      receivedAt: new Date().toISOString().slice(0, 10),
      reference: "FITMENT-USE",
      notes: delta > 0 ? "Manual restock" : "Fitting adjustment"
    };
    await saveStock(record);
    await refresh();
  };

  const exportStockCsv = async () => {
    const rows = [
      ["PART SKU", "ACCESSORY NAME", "CATEGORY", "CURRENT STOCK", "SELLING PRICE", "GST %", "STATUS"]
    ];

    accessoryList.forEach(a => {
      const current = stockTotals[String(a.id)] || 0;
      const status = current <= 0 ? "OUT OF STOCK" : current <= 3 ? "LOW STOCK" : "IN STOCK";
      rows.push([a.code, a.name, a.category, String(current), String(a.price), `${a.gst}%`, status]);
    });

    const csvContent = rows
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");

    const filename = `stock-inventory-${new Date().toISOString().slice(0, 10)}.csv`;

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
      await Sharing.shareAsync(uri, { mimeType: "text/csv", dialogTitle: "Export Stock Inventory" });
    } else {
      customAlert("Stock Export Saved", `Inventory CSV file saved to device storage:\n${filename}`, undefined, "success");
    }
  };

  if (!allowed) return <View style={[styles.screen, { backgroundColor: colors.background }]} />;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar
        user={user}
        title="Stock & Inventory"
        showBack
        rightAction={
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable
              style={[styles.exportCsvBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
              onPress={exportStockCsv}
            >
              <Ionicons name="download-outline" size={15} color={colors.ink} />
              <Text style={[styles.exportCsvBtnText, { color: colors.ink }]}>Export</Text>
            </Pressable>

            <Pressable
              style={[styles.inwardBtn, { backgroundColor: colors.primary }]}
              onPress={() => setShowInwardForm(v => !v)}
            >
              <Ionicons name={showInwardForm ? "close" : "add"} size={16} color="#FFFFFF" />
              <Text style={styles.inwardBtnText}>{showInwardForm ? "Cancel" : "Receive Stock"}</Text>
            </Pressable>
          </View>
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContainer,
          isDesktop && styles.desktopContainer
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Log Inward Stock Form */}
        {showInwardForm && (
          <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.formHeader}>
              <Ionicons name="cube" size={20} color={colors.primary} />
              <Text style={[styles.formTitle, { color: colors.ink }]}>Receive Stock Delivery</Text>
            </View>

            <View style={styles.formGrid}>
              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Choose Accessory *</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.accChoiceScroll}>
                  {accessoryList.map(a => {
                    const isSelected = String(selectedAccId) === String(a.id);
                    return (
                      <Pressable
                        key={String(a.id)}
                        style={[
                          styles.accChoiceChip,
                          { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                          isSelected && { backgroundColor: colors.primary, borderColor: colors.primary }
                        ]}
                        onPress={() => setSelectedAccId(a.id)}
                      >
                        <Text
                          style={[
                            styles.accChoiceChipText,
                            { color: isSelected ? "#FFFFFF" : colors.ink }
                          ]}
                        >
                          {a.name} ({stockTotals[String(a.id)] || 0} left)
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View style={styles.rowFields}>
                <View style={[styles.formField, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>Quantity Received *</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="e.g. 10"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    value={quantity}
                    onChangeText={setQuantity}
                  />
                </View>

                <View style={[styles.formField, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>Delivery Date</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={colors.muted}
                    value={receivedAt}
                    onChangeText={setReceivedAt}
                  />
                </View>
              </View>

              <View style={styles.rowFields}>
                <View style={[styles.formField, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>Supplier / Vendor</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="e.g. AutoPlast India, Star Chrome"
                    placeholderTextColor={colors.muted}
                    value={supplier}
                    onChangeText={setSupplier}
                  />
                </View>

                <View style={[styles.formField, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>PO / Invoice Ref</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="e.g. PO-9912"
                    placeholderTextColor={colors.muted}
                    value={reference}
                    onChangeText={setReference}
                  />
                </View>
              </View>

              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Shipment Notes</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="Batch code, box condition..."
                  placeholderTextColor={colors.muted}
                  value={notes}
                  onChangeText={setNotes}
                />
              </View>
            </View>

            <Pressable
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
              onPress={saveInward}
            >
              <Ionicons name="checkmark-done" size={18} color="#FFFFFF" />
              <Text style={styles.saveBtnText}>Record Delivery to Inventory</Text>
            </Pressable>
          </View>
        )}

        {/* Toolbar: Search, Status Filter & Category Tabs */}
        <View style={styles.toolbar}>
          <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="search" size={18} color={colors.muted} />
            <TextInput
              style={[styles.searchInput, { color: colors.ink }]}
              placeholder="Search accessory inventory by name, SKU or category..."
              placeholderTextColor={colors.muted}
              value={query}
              onChangeText={setQuery}
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery("")}>
                <Ionicons name="close-circle" size={18} color={colors.muted} />
              </Pressable>
            )}
          </View>

          {/* Filter Status Pills */}
          <View style={styles.filterPillsRow}>
            <Pressable
              style={[
                styles.statusPillBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
                statusFilter === "all" && { backgroundColor: colors.primary, borderColor: colors.primary }
              ]}
              onPress={() => setStatusFilter("all")}
            >
              <Text
                style={[
                  styles.statusPillText,
                  { color: statusFilter === "all" ? "#FFFFFF" : colors.ink }
                ]}
              >
                All Accessories ({accessoryList.length})
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.statusPillBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
                statusFilter === "low" && { backgroundColor: colors.warning, borderColor: colors.warning }
              ]}
              onPress={() => setStatusFilter("low")}
            >
              <Text
                style={[
                  styles.statusPillText,
                  { color: statusFilter === "low" ? "#FFFFFF" : colors.ink }
                ]}
              >
                Low / Out of Stock (≤ 3 units)
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Inventory Cards List */}
        <View style={styles.inventoryList}>
          {visibleAccessories.map(item => {
            const currentStock = stockTotals[String(item.id)] || 0;
            const isLowStock = currentStock <= 3 && currentStock > 0;
            const isOutOfStock = currentStock <= 0;

            return (
              <View
                key={item.id}
                style={[
                  styles.stockCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  isOutOfStock && { borderColor: "#DC2626" },
                  isLowStock && { borderColor: "#F59E0B" }
                ]}
              >
                <View style={styles.stockCardLeft}>
                  <View style={styles.tagHeader}>
                    <View style={[styles.catBadge, { backgroundColor: colors.surfaceSubtle }]}>
                      <Text style={[styles.catBadgeText, { color: colors.inkSecondary }]}>
                        {item.category}
                      </Text>
                    </View>
                    <Text style={[styles.codeBadge, { color: colors.muted }]}>{item.code}</Text>
                  </View>

                  <Text style={[styles.accName, { color: colors.ink }]}>{item.name}</Text>
                  <Text style={[styles.accMeta, { color: colors.muted }]}>
                    Selling Price: {item.price} • Fitment: {item.install > 0 ? `${item.install}` : "Free"}
                  </Text>
                </View>

                {/* Stock Level Indicator & Quick Adjustment Buttons */}
                <View style={styles.stockCardRight}>
                  <View
                    style={[
                      styles.stockLevelBadge,
                      isOutOfStock
                        ? { backgroundColor: "#FEF2F2", borderColor: "#DC2626" }
                        : isLowStock
                        ? { backgroundColor: "#FFFBEB", borderColor: "#F59E0B" }
                        : { backgroundColor: "#ECFDF5", borderColor: "#10B981" }
                    ]}
                  >
                    <Text
                      style={[
                        styles.stockLevelText,
                        isOutOfStock
                          ? { color: "#DC2626" }
                          : isLowStock
                          ? { color: "#D97706" }
                          : { color: "#059669" }
                      ]}
                    >
                      {currentStock} UNITS
                    </Text>
                  </View>

                  <View style={styles.quickAdjustRow}>
                    <Pressable
                      style={[styles.adjustBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                      onPress={() => quickAdjust(item.id, -1)}
                    >
                      <Ionicons name="remove" size={14} color={colors.ink} />
                    </Pressable>
                    <Pressable
                      style={[styles.adjustBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                      onPress={() => quickAdjust(item.id, 1)}
                    >
                      <Ionicons name="add" size={14} color={colors.ink} />
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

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
    maxWidth: 1000,
    width: "100%",
    alignSelf: "center",
    padding: 24
  },
  exportCsvBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1
  },
  exportCsvBtnText: {
    fontSize: 12,
    fontWeight: "700"
  },
  inwardBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8
  },
  inwardBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  formCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2
  },
  formHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16
  },
  formTitle: {
    fontSize: 17,
    fontWeight: "800"
  },
  formGrid: {
    gap: 14
  },
  formField: {
    gap: 6
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: "700"
  },
  accChoiceScroll: {
    gap: 8,
    paddingVertical: 2
  },
  accChoiceChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1
  },
  accChoiceChipText: {
    fontSize: 12,
    fontWeight: "700"
  },
  rowFields: {
    flexDirection: "row",
    gap: 12
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14
  },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 18
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800"
  },
  toolbar: {
    gap: 12,
    marginBottom: 16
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
  filterPillsRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap"
  },
  statusPillBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: "700"
  },
  inventoryList: {
    gap: 12
  },
  stockCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    shadowColor: "#0F172A",
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1
  },
  stockCardLeft: {
    flex: 1
  },
  tagHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4
  },
  catBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  catBadgeText: {
    fontSize: 10,
    fontWeight: "700"
  },
  codeBadge: {
    fontSize: 11,
    fontWeight: "600"
  },
  accName: {
    fontSize: 15,
    fontWeight: "800"
  },
  accMeta: {
    fontSize: 12,
    marginTop: 3
  },
  stockCardRight: {
    alignItems: "flex-end",
    gap: 8
  },
  stockLevelBadge: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1
  },
  stockLevelText: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5
  },
  quickAdjustRow: {
    flexDirection: "row",
    gap: 6
  },
  adjustBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  }
});
