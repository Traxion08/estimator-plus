import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Image
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as FileSystem from "expo-file-system/legacy";
import {
  Accessory,
  Branch,
  StockRecord,
  loadAccessories,
  loadBranches,
  loadSession,
  loadStock,
  saveStock,
  subscribeToRealtime,
  AppUser
} from "../data/store";
import { useTheme } from "../lib/Theme";
import { SyncRefreshButton } from "../lib/SyncRefreshButton";
import { LoadingScreen } from "../lib/LoadingScreen";
import { formatINR } from "../lib/QuotationPdf";
import { submitPartsEditRequest } from "../data/partsEditRequests";
import { sendTeamMessage } from "../data/teamHub";
import {
  Asset,
  PART_BRAND_OPTIONS,
  attachBrandTag,
  generateId,
  loadAssets,
  parseBrandFromText,
  saveAsset,
  stripBrandTag
} from "../data/stockManagement";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { customAlert } from "../lib/CustomAlert";
import { BottomBar } from "../lib/BottomBar";
import { pickAccessoryImage } from "../lib/accessoryImage";
import {
  StockTransferMode,
  encodeTransferNotes,
  parseTransferNotes,
  printStockTransferVoucher
} from "../lib/StockTransferVoucher";
import {
  computeStockTotals,
  validateStockTransfer
} from "../services/inventory/inventoryService";
import {
  DealershipSegment,
  ExcelParseSummary,
  downloadInventoryExcelTemplate,
  executeInventoryExcelImport,
  exportInventoryToExcel,
  getSegmentBadge,
  parseInventoryExcelData
} from "../lib/excelInventory";

export default function AdminStock() {
  const { colors, mode } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();

  const [user, setUser] = useState<AppUser | null>(null);
  const [allowed, setAllowed] = useState(false);
  const [records, setRecords] = useState<StockRecord[]>([]);
  const [accessoryList, setAccessoryList] = useState<Accessory[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [brandFilter, setBrandFilter] = useState<string>("all");
  const [showAddAssetForm, setShowAddAssetForm] = useState(false);
  const [assetName, setAssetName] = useState("");
  const [assetCode, setAssetCode] = useState("");
  const [assetCategory, setAssetCategory] = useState("Interior");
  const [assetBrand, setAssetBrand] = useState<string>("Mahindra Genuine");
  const [customAssetBrand, setCustomAssetBrand] = useState("");
  const [assetQty, setAssetQty] = useState("0");
  const [assetPrice, setAssetPrice] = useState("0");
  const [assetGst, setAssetGst] = useState("18");
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [editAssetName, setEditAssetName] = useState("");
  const [editAssetCode, setEditAssetCode] = useState("");
  const [editAssetCategory, setEditAssetCategory] = useState("");
  const [editAssetBrand, setEditAssetBrand] = useState("");
  const [editAssetQty, setEditAssetQty] = useState("");
  const [editAssetPrice, setEditAssetPrice] = useState("");
  const [editAssetGst, setEditAssetGst] = useState("");

  // Search & Filters
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "low">("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [segmentFilter, setSegmentFilter] = useState<"all" | DealershipSegment>("all");

  // Single Manual Inward Form states
  const [showInwardForm, setShowInwardForm] = useState(false);
  const [selectedAccId, setSelectedAccId] = useState<string | number>("");
  const [quantity, setQuantity] = useState("10");
  const [supplier, setSupplier] = useState("");
  const [receivedAt, setReceivedAt] = useState(new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  // Stock Transfer Form states
  const [showTransferForm, setShowTransferForm] = useState(false);
  const [transferAccId, setTransferAccId] = useState<string | number>("");
  const [transferMode, setTransferMode] = useState<StockTransferMode>("branch");
  const [transferDest, setTransferDest] = useState("");
  const [transferQty, setTransferQty] = useState("1");
  const [transferDate, setTransferDate] = useState(new Date().toISOString().slice(0, 10));
  const [transferRef, setTransferRef] = useState("");
  const [transferRemarks, setTransferRemarks] = useState("");
  const [transferProofUrl, setTransferProofUrl] = useState("");
  const [previewBillProof, setPreviewBillProof] = useState<{ title: string; url: string } | null>(null);

  // Excel Import states & modal
  const fileInputRef = useRef<any>(null);
  const [isParsingExcel, setIsParsingExcel] = useState(false);
  const [importSummary, setImportSummary] = useState<ExcelParseSummary | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [upsertCatalogChecked, setUpsertCatalogChecked] = useState(true);
  const [recordStockChecked, setRecordStockChecked] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncing, setSyncing] = useState(true);

  const refresh = async () => {
    setIsSyncing(true);
    try {
      const [loadedAccessories, loadedRecords, loadedBranches, loadedAssets] = await Promise.all([
        loadAccessories(),
        loadStock(),
        loadBranches(),
        loadAssets(),
        new Promise<void>(resolve => setTimeout(resolve, 450))
      ]);
      setAccessoryList(loadedAccessories);
      setRecords(loadedRecords);
      setBranches(loadedBranches);
      setAssets(loadedAssets);
    } finally {
      setIsSyncing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setSyncing(true);

      Promise.all([
        loadSession(),
        loadAccessories(),
        loadStock(),
        loadBranches(),
        loadAssets(),
        new Promise<void>(resolve => setTimeout(resolve, 600))
      ]).then(([session, loadedAccessories, loadedRecords, loadedBranches, loadedAssets]) => {
        if (!active) return;
        const canManage =
          session?.role === "super_admin" ||
          session?.role === "admin" ||
          session?.role === "hod" ||
          session?.role === "manager" ||
          session?.canManageStock;
        if (!canManage) {
          router.replace("/");
          return;
        }
        setUser(session);
        setAllowed(true);
        setAccessoryList(loadedAccessories);
        setRecords(loadedRecords);
        setBranches(loadedBranches);
        setAssets(loadedAssets);
        if (loadedAccessories.length > 0) {
          setSelectedAccId(prev => prev || loadedAccessories[0].id);
          setTransferAccId(prev => prev || loadedAccessories[0].id);
        }
        if (loadedBranches.length > 0) {
          setTransferDest(prev => prev || loadedBranches[0].name);
        }
        setSyncing(false);
      });

      return () => {
        active = false;
      };
    }, [])
  );

  useEffect(() => {
    const unsubscribe = subscribeToRealtime((table) => {
      if (table === "stock_records") loadStock().then(setRecords);
      if (table === "accessories") loadAccessories().then(setAccessoryList);
      if (table === "branches") loadBranches().then(setBranches);
    });
    return unsubscribe;
  }, []);

  // Compute stock totals per accessory
  const stockTotals = useMemo(() => computeStockTotals(records), [records]);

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
      const seg = (a as any).segment || "passenger";
      const text = `${a.name} ${a.code} ${a.category} ${seg}`.toLowerCase();
      const matchesQuery = !q || text.includes(q);
      const matchesCategory = categoryFilter === "all" || a.category === categoryFilter;
      const matchesSegment = segmentFilter === "all" || seg === segmentFilter;
      const matchesStatus = statusFilter === "all" || stock <= 3;
      return matchesQuery && matchesCategory && matchesSegment && matchesStatus;
    });
  }, [accessoryList, stockTotals, query, categoryFilter, segmentFilter, statusFilter]);

  // Total valuation calculation
  const totalValuation = useMemo(() => {
    return accessoryList.reduce((acc, a) => {
      const stock = stockTotals[String(a.id)] || 0;
      return acc + stock * (Number(a.price) || 0);
    }, 0);
  }, [accessoryList, stockTotals]);

  const totalStockUnits = useMemo(() => {
    return Object.values(stockTotals).reduce((a, b) => a + b, 0);
  }, [stockTotals]);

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

  const saveTransfer = async () => {
    const qty = Number(transferQty);
    if (!transferAccId) {
      customAlert("Invalid Transfer", "Please select an accessory.", undefined, "warning");
      return;
    }
    const available = Math.max(0, stockTotals[String(transferAccId)] || 0);
    const check = validateStockTransfer(available, qty);
    if (!check.ok) {
      customAlert("Invalid Transfer", check.reason, undefined, "warning");
      return;
    }
    const cleanDest = transferDest.trim();
    if (!cleanDest) {
      customAlert(
        "Destination Required",
        `Please specify the target ${transferMode === "dealer" ? "dealer name" : "branch name"}.`,
        undefined,
        "warning"
      );
      return;
    }

    const matchedAcc = accessoryList.find(a => String(a.id) === String(transferAccId));
    const voucherId = `TRF-${Date.now().toString().slice(-6)}`;
    const refCode = transferRef.trim() || voucherId;
    const dateStr = transferDate.trim() || new Date().toISOString().slice(0, 10);

    const record: StockRecord = {
      id: voucherId,
      accessoryId: transferAccId,
      accessoryName: matchedAcc?.name || `Accessory #${transferAccId}`,
      quantity: -Math.abs(qty),
      supplier: `${transferMode === "dealer" ? "Dealer Transfer" : "Branch Transfer"} → ${cleanDest}`,
      receivedAt: dateStr,
      reference: refCode,
      notes: encodeTransferNotes({
        transferMode,
        destination: cleanDest,
        remarks: transferRemarks.trim(),
        proofImageUrl: transferProofUrl.trim() || undefined,
        authorizedBy: user?.name || "Warehouse Admin"
      })
    };

    await saveStock(record);
    setShowTransferForm(false);
    setTransferQty("1");
    setTransferRef("");
    setTransferRemarks("");
    setTransferProofUrl("");
    await refresh();

    customAlert(
      "Stock Transfer Recorded",
      `Transferred ${qty} units to ${cleanDest}. Print the physical Transfer Challan for your dispatch file?`,
      [
        { text: "Done", style: "cancel" },
        {
          text: "Print Physical Copy",
          onPress: () => {
            printStockTransferVoucher({
              voucherId,
              reference: refCode,
              dateString: dateStr,
              accessoryName: matchedAcc?.name || `Accessory #${transferAccId}`,
              accessoryCode: matchedAcc?.code,
              quantity: qty,
              transferMode,
              destination: cleanDest,
              remarks: transferRemarks.trim(),
              authorizedBy: user?.name || "Warehouse Admin",
              proofImageUrl: transferProofUrl.trim() || undefined
            }).catch(() => {});
          }
        }
      ],
      "success"
    );
  };

  const transferRecords = useMemo(
    () =>
      records.filter(
        r => String(r.id).startsWith("TRF-") || Boolean(parseTransferNotes(r.notes))
      ),
    [records]
  );

  const billedDeductionRecords = useMemo(
    () =>
      records.filter(
        r => String(r.id).startsWith("OUT-") && (r.notes || "").includes("| Proof:")
      ),
    [records]
  );

  // Trigger file selection for Excel Import
  const handleTriggerExcelImport = async () => {
    if (Platform.OS === "web") {
      fileInputRef.current?.click();
      return;
    }

    try {
      const DocumentPicker = await import("expo-document-picker");
      const res = await DocumentPicker.getDocumentAsync({
        type: [
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "application/vnd.ms-excel",
          "text/csv"
        ],
        copyToCacheDirectory: true
      });

      if (res.canceled || !res.assets || res.assets.length === 0) return;
      const file = res.assets[0];
      setIsParsingExcel(true);

      const base64 = await FileSystem.readAsStringAsync(file.uri, {
        encoding: FileSystem.EncodingType.Base64
      });
      const binaryString = atob(base64);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const summary = await parseInventoryExcelData(bytes, file.name);
      setImportSummary(summary);
      setShowImportModal(true);
    } catch (err: any) {
      customAlert("Excel Import Error", err.message || "Failed to load document.", undefined, "error");
    } finally {
      setIsParsingExcel(false);
    }
  };

  const handleWebFileChange = async (e: any) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsParsingExcel(true);
      const buffer = await file.arrayBuffer();
      const summary = await parseInventoryExcelData(buffer, file.name);
      setImportSummary(summary);
      setShowImportModal(true);
    } catch (err: any) {
      customAlert("Excel Read Error", err.message || "Failed to parse spreadsheet.", undefined, "error");
    } finally {
      setIsParsingExcel(false);
      if (e.target) e.target.value = "";
    }
  };

  const handleConfirmImport = async () => {
    if (!importSummary || importSummary.validRows === 0) return;
    try {
      setIsImporting(true);
      const res = await executeInventoryExcelImport(importSummary.rows, {
        upsertAccessories: upsertCatalogChecked,
        recordStockInward: recordStockChecked
      });
      await refresh();
      setShowImportModal(false);
      setImportSummary(null);
      const dupLine =
        res.skippedDuplicates > 0
          ? `\n• ${res.skippedDuplicates} duplicate row(s) skipped (can't upload the same data)`
          : "";
      customAlert(
        "Import Completed Successfully!",
        `Processed ${importSummary.validRows} spreadsheet items:\n• ${res.accessoriesUpdated} accessories created/updated in catalog\n• ${res.stockRecordsCreated} stock batches logged${dupLine}`,
        undefined,
        "success"
      );
    } catch (err: any) {
      const msg = err?.message || "Could not complete import.";
      const isDuplicateErr = msg.toLowerCase().includes("same data");
      customAlert(
        isDuplicateErr ? "Duplicate Data Blocked" : "Import Failed",
        msg,
        undefined,
        isDuplicateErr ? "warning" : "error"
      );
    } finally {
      setIsImporting(false);
    }
  };

  if (!allowed || syncing) return <LoadingScreen message="Syncing live stock..." />;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Hidden file input for Web */}
      {Platform.OS === "web" && (
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
          style={{ display: "none" }}
          onChange={handleWebFileChange}
        />
      )}

      <Navbar
        user={user}
        title="Stock & Asset Master"
        showBack
        scrollY={scrollY}
        rightAction={
          isDesktop ? (
            <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", justifyContent: "flex-end", alignItems: "center" }}>
              {/* Live Sync / Refresh */}
              <SyncRefreshButton syncing={isSyncing} onPress={refresh} />
              {/* Download Excel Template */}
              <Pressable
                style={[styles.actionBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                onPress={downloadInventoryExcelTemplate}
              >
                <Ionicons name="document-text-outline" size={14} color={colors.ink} />
                <Text style={[styles.actionBtnText, { color: colors.ink }]}>Template</Text>
              </Pressable>

              {/* Import Excel */}
              <Pressable
                style={[styles.actionBtn, { backgroundColor: "#10B981", borderColor: "#059669" }]}
                onPress={handleTriggerExcelImport}
                disabled={isParsingExcel}
              >
                {isParsingExcel ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="cloud-upload-outline" size={14} color="#FFFFFF" />
                    <Text style={[styles.actionBtnText, { color: "#FFFFFF" }]}>Import Excel</Text>
                  </>
                )}
              </Pressable>

              {/* Export Excel */}
              <Pressable
                style={[styles.actionBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                onPress={() => exportInventoryToExcel(accessoryList, stockTotals)}
              >
                <Ionicons name="download-outline" size={14} color={colors.ink} />
                <Text style={[styles.actionBtnText, { color: colors.ink }]}>Export</Text>
              </Pressable>

              {/* Transfer Form Toggle */}
              <Pressable
                style={[styles.inwardBtn, { backgroundColor: "#0EA5E9" }]}
                onPress={() => {
                  setShowInwardForm(false);
                  setShowTransferForm(v => !v);
                }}
              >
                <Ionicons name={showTransferForm ? "close" : "swap-horizontal-outline"} size={16} color="#FFFFFF" />
                <Text style={styles.inwardBtnText}>{showTransferForm ? "Cancel" : "Transfer Stock"}</Text>
              </Pressable>

              {/* Inward Form Toggle */}
              <Pressable
                style={[styles.inwardBtn, { backgroundColor: colors.primary }]}
                onPress={() => {
                  setShowTransferForm(false);
                  setShowInwardForm(v => !v);
                }}
              >
                <Ionicons name={showInwardForm ? "close" : "add"} size={16} color="#FFFFFF" />
                <Text style={styles.inwardBtnText}>{showInwardForm ? "Cancel" : "Receive Stock"}</Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ flexDirection: "row", gap: 6 }}>
              <Pressable
                style={[styles.inwardBtn, { backgroundColor: "#0EA5E9", paddingHorizontal: 9, paddingVertical: 6 }]}
                onPress={() => {
                  setShowInwardForm(false);
                  setShowTransferForm(v => !v);
                }}
                hitSlop={6}
              >
                <Ionicons name={showTransferForm ? "close" : "swap-horizontal-outline"} size={15} color="#FFFFFF" />
                <Text style={[styles.inwardBtnText, { fontSize: 11.5 }]}>{showTransferForm ? "Close" : "Transfer"}</Text>
              </Pressable>
              <Pressable
                style={[styles.inwardBtn, { backgroundColor: colors.primary, paddingHorizontal: 10, paddingVertical: 6 }]}
                onPress={() => {
                  setShowTransferForm(false);
                  setShowInwardForm(v => !v);
                }}
                hitSlop={6}
              >
                <Ionicons name={showInwardForm ? "close" : "add"} size={16} color="#FFFFFF" />
                <Text style={[styles.inwardBtnText, { fontSize: 11.5 }]}>{showInwardForm ? "Close" : "Inward"}</Text>
              </Pressable>
            </View>
          )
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
        {/* Unified Stock & Asset Master (single-page view, no separate tabs) */}
          <View style={{ gap: 14, marginBottom: 16 }}>
            <View
              style={{
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: 1,
                borderRadius: 16,
                padding: 16,
                gap: 12
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <View>
                  <Text style={{ fontSize: 15, fontWeight: "800", color: colors.ink }}>
                    Asset Master &amp; Brands
                  </Text>
                  <Text style={{ fontSize: 11.5, color: colors.muted }}>
                    Manage parts by brand, SKU, quantity &amp; unit price
                  </Text>
                </View>
                <Pressable
                  onPress={() => setShowAddAssetForm(v => !v)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 10,
                    backgroundColor: colors.primary
                  }}
                >
                  <Ionicons name={showAddAssetForm ? "close" : "add"} size={15} color="#FFFFFF" />
                  <Text style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "800" }}>
                    {showAddAssetForm ? "Cancel" : "Add Asset"}
                  </Text>
                </Pressable>
              </View>

              {showAddAssetForm && (
                <View
                  style={{
                    borderTopWidth: 1,
                    borderTopColor: colors.border,
                    paddingTop: 12,
                    gap: 10
                  }}
                >
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="Part Description *"
                    placeholderTextColor={colors.muted}
                    value={assetName}
                    onChangeText={setAssetName}
                  />
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <TextInput
                      style={[styles.input, { flex: 1, backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                      placeholder="Part Number *"
                      placeholderTextColor={colors.muted}
                      value={assetCode}
                      onChangeText={setAssetCode}
                    />
                    <TextInput
                      style={[styles.input, { flex: 1, backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                      placeholder="Category (e.g. Interior)"
                      placeholderTextColor={colors.muted}
                      value={assetCategory}
                      onChangeText={setAssetCategory}
                    />
                  </View>

                  <Text style={{ fontSize: 11, fontWeight: "800", color: colors.muted, letterSpacing: 0.5 }}>
                    BRAND OPTION
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {[...PART_BRAND_OPTIONS, "Custom"].map(b => {
                      const active = assetBrand === b;
                      return (
                        <Pressable
                          key={b}
                          onPress={() => setAssetBrand(b)}
                          style={{
                            paddingHorizontal: 11,
                            paddingVertical: 6,
                            borderRadius: 999,
                            borderWidth: 1,
                            backgroundColor: active ? colors.primary : colors.surfaceSubtle,
                            borderColor: active ? colors.primary : colors.border
                          }}
                        >
                          <Text style={{ fontSize: 11.5, fontWeight: "700", color: active ? "#FFFFFF" : colors.ink }}>
                            {b}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                  {assetBrand === "Custom" && (
                    <TextInput
                      style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                      placeholder="Enter custom brand name..."
                      placeholderTextColor={colors.muted}
                      value={customAssetBrand}
                      onChangeText={setCustomAssetBrand}
                    />
                  )}

                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <TextInput
                      style={[styles.input, { flex: 1, backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                      placeholder="Qty"
                      placeholderTextColor={colors.muted}
                      keyboardType="numeric"
                      value={assetQty}
                      onChangeText={setAssetQty}
                    />
                    <TextInput
                      style={[styles.input, { flex: 1, backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                      placeholder="Unit Price (₹)"
                      placeholderTextColor={colors.muted}
                      keyboardType="numeric"
                      value={assetPrice}
                      onChangeText={setAssetPrice}
                    />
                    <TextInput
                      style={[styles.input, { flex: 1, backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                      placeholder="GST %"
                      placeholderTextColor={colors.muted}
                      keyboardType="numeric"
                      value={assetGst}
                      onChangeText={setAssetGst}
                    />
                  </View>

                  <Pressable
                    onPress={async () => {
                      if (!assetName.trim() || !assetCode.trim()) {
                        customAlert("Required", "Enter part name and SKU/code.", undefined, "warning");
                        return;
                      }
                      const chosenBrand =
                        assetBrand === "Custom" ? customAssetBrand.trim() || "Custom" : assetBrand;
                      const created: Asset = {
                        id: generateId("ast"),
                        name: assetName.trim(),
                        code: assetCode.trim().toUpperCase(),
                        category: assetCategory.trim() || "General",
                        brand: chosenBrand,
                        description: attachBrandTag("", chosenBrand),
                        quantity: Math.max(0, Number(assetQty) || 0),
                        unitPrice: Math.max(0, Number(assetPrice) || 0),
                        gstPercent: Math.max(0, Number(assetGst) || 18),
                        active: true
                      };
                      await saveAsset(created);
                      setAssets(prev => [created, ...prev]);
                      setAssetName("");
                      setAssetCode("");
                      setCustomAssetBrand("");
                      setAssetQty("0");
                      setAssetPrice("0");
                      setShowAddAssetForm(false);
                      customAlert("Asset Saved", `${created.name} (${chosenBrand}) added to Stock & Asset Master.`, undefined, "success");
                    }}
                    style={{
                      paddingVertical: 11,
                      borderRadius: 10,
                      backgroundColor: colors.primary,
                      alignItems: "center"
                    }}
                  >
                    <Text style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 13 }}>
                      Save Asset with Brand
                    </Text>
                  </Pressable>
                </View>
              )}

              {/* Brand Filter Chips */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {["all", ...Array.from(new Set(assets.map(a => a.brand || parseBrandFromText(a.description) || "Unspecified")))].map(b => {
                  const active = brandFilter === b;
                  return (
                    <Pressable
                      key={b}
                      onPress={() => setBrandFilter(b)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 999,
                        borderWidth: 1,
                        backgroundColor: active ? colors.softPrimary : colors.surfaceSubtle,
                        borderColor: active ? colors.primary : colors.border
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: "700", color: active ? colors.primary : colors.muted }}>
                        {b === "all" ? "All Brands" : b}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Asset Rows */}
              <View style={{ gap: 8 }}>
                {assets
                  .filter(a => {
                    const b = a.brand || parseBrandFromText(a.description) || "Unspecified";
                    return brandFilter === "all" || b === brandFilter;
                  })
                  .map(a => {
                    const b = a.brand || parseBrandFromText(a.description) || "Unspecified";
                    const cleanDesc = stripBrandTag(a.description);
                    return (
                      <View
                        key={a.id}
                        style={{
                          padding: 12,
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: colors.border,
                          backgroundColor: colors.surfaceSubtle,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 10
                        }}
                      >
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={{ fontSize: 13.5, fontWeight: "800", color: colors.ink }}>
                            {a.name}
                          </Text>
                          <Text style={{ fontSize: 11, color: colors.muted }}>
                            {a.code} • {a.category}{cleanDesc ? ` • ${cleanDesc}` : ""}
                          </Text>
                          <View style={{ flexDirection: "row", marginTop: 3 }}>
                            <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: colors.softPrimary, borderWidth: 1, borderColor: colors.primary }}>
                              <Text style={{ fontSize: 10, fontWeight: "800", color: colors.primary }}>
                                {b}
                              </Text>
                            </View>
                          </View>
                        </View>
                        <View style={{ alignItems: "flex-end", gap: 2 }}>
                          <Text style={{ fontSize: 13, fontWeight: "900", color: colors.ink }}>
                            Qty: {a.quantity}
                          </Text>
                          <Text style={{ fontSize: 11.5, color: colors.muted }}>
                            {formatINR(a.unitPrice)} + {a.gstPercent}% GST
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => {
                            setEditingAsset(a);
                            setEditAssetName(a.name);
                            setEditAssetCode(a.code);
                            setEditAssetCategory(a.category);
                            setEditAssetBrand(b);
                            setEditAssetQty(String(a.quantity));
                            setEditAssetPrice(String(a.unitPrice));
                            setEditAssetGst(String(a.gstPercent));
                          }}
                          accessibilityLabel={`Edit ${a.name}`}
                          style={{
                            padding: 8,
                            borderRadius: 9,
                            borderWidth: 1,
                            borderColor: colors.border,
                            backgroundColor: colors.surface
                          }}
                        >
                          <Ionicons name="pencil-outline" size={16} color={colors.primary} />
                        </Pressable>
                      </View>
                    );
                  })}
              </View>
            </View>
          </View>

        {/* Inline Edit Modal — sends changes for Manager & HoD approval */}
        <Modal
          visible={Boolean(editingAsset)}
          transparent
          animationType="fade"
          onRequestClose={() => setEditingAsset(null)}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: "rgba(0,0,0,0.55)",
              justifyContent: "center",
              padding: 18
            }}
          >
            <View
              style={{
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: 1,
                borderRadius: 18,
                padding: 18,
                gap: 10,
                maxWidth: 460,
                width: "100%",
                alignSelf: "center"
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: "800", color: colors.ink }}>
                Edit Part (Send for Approval)
              </Text>
              <Text style={{ fontSize: 11.5, color: colors.muted }}>
                Changes will be sent to Manager &amp; HoD in Parts Edit Approvals before updating the live product.
              </Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                placeholder="Part Description"
                placeholderTextColor={colors.muted}
                value={editAssetName}
                onChangeText={setEditAssetName}
              />
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput
                  style={[styles.input, { flex: 1, backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="Part Number"
                  placeholderTextColor={colors.muted}
                  value={editAssetCode}
                  onChangeText={setEditAssetCode}
                />
                <TextInput
                  style={[styles.input, { flex: 1, backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="Brand"
                  placeholderTextColor={colors.muted}
                  value={editAssetBrand}
                  onChangeText={setEditAssetBrand}
                />
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput
                  style={[styles.input, { flex: 1, backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="Qty"
                  placeholderTextColor={colors.muted}
                  keyboardType="numeric"
                  value={editAssetQty}
                  onChangeText={setEditAssetQty}
                />
                <TextInput
                  style={[styles.input, { flex: 1, backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="Price (₹)"
                  placeholderTextColor={colors.muted}
                  keyboardType="numeric"
                  value={editAssetPrice}
                  onChangeText={setEditAssetPrice}
                />
                <TextInput
                  style={[styles.input, { flex: 1, backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="GST %"
                  placeholderTextColor={colors.muted}
                  keyboardType="numeric"
                  value={editAssetGst}
                  onChangeText={setEditAssetGst}
                />
              </View>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
                <Pressable
                  onPress={() => setEditingAsset(null)}
                  style={{
                    flex: 1,
                    paddingVertical: 11,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: colors.border,
                    alignItems: "center"
                  }}
                >
                  <Text style={{ fontWeight: "700", color: colors.muted }}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={async () => {
                    if (!editingAsset) return;
                    const changes: { field: string; oldVal: string; newVal: string }[] = [];
                    const origBrand = editingAsset.brand || parseBrandFromText(editingAsset.description) || "";
                    if (editAssetName.trim() !== editingAsset.name)
                      changes.push({ field: "Part Description", oldVal: editingAsset.name, newVal: editAssetName.trim() });
                    if (editAssetCode.trim().toUpperCase() !== editingAsset.code)
                      changes.push({ field: "Part Number", oldVal: editingAsset.code, newVal: editAssetCode.trim().toUpperCase() });
                    if (editAssetBrand.trim() !== origBrand)
                      changes.push({ field: "Brand", oldVal: origBrand || "Unspecified", newVal: editAssetBrand.trim() });
                    if (String(Number(editAssetQty) || 0) !== String(editingAsset.quantity))
                      changes.push({ field: "Quantity", oldVal: String(editingAsset.quantity), newVal: String(Number(editAssetQty) || 0) });
                    if (String(Number(editAssetPrice) || 0) !== String(editingAsset.unitPrice))
                      changes.push({ field: "Price", oldVal: String(editingAsset.unitPrice), newVal: String(Number(editAssetPrice) || 0) });
                    if (String(Number(editAssetGst) || 0) !== String(editingAsset.gstPercent))
                      changes.push({ field: "GST %", oldVal: String(editingAsset.gstPercent), newVal: String(Number(editAssetGst) || 0) });

                    if (changes.length === 0) {
                      setEditingAsset(null);
                      return;
                    }

                    const now = new Date().toISOString();
                    for (const ch of changes) {
                      await submitPartsEditRequest({
                        id: `PER-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 5)}`,
                        partId: editingAsset.id,
                        partNumber: editingAsset.code,
                        partDescription: editingAsset.name,
                        fieldChanged: ch.field,
                        oldValue: ch.oldVal,
                        newValue: ch.newVal,
                        requestedById: user?.id || "staff",
                        requestedByName: user?.name || "Staff",
                        requestedByRole: user?.role || "user",
                        status: "pending",
                        createdAt: now
                      });
                    }

                    await sendTeamMessage({
                      id: `MSG-${Date.now().toString().slice(-6)}`,
                      title: `Part Edit Approval Needed: ${editingAsset.name}`,
                      body: `${user?.name || "Staff"} requested ${changes.map(c => `${c.field}: ${c.oldVal} → ${c.newVal}`).join(", ")} for ${editingAsset.code}. Review in Parts Edit Approvals.`,
                      audience: "manager",
                      senderId: user?.id || "staff",
                      senderName: user?.name || "Staff",
                      senderRole: user?.role || "user",
                      priority: "urgent",
                      createdAt: now
                    });

                    setEditingAsset(null);
                    customAlert(
                      "Sent for Approval",
                      `${changes.length} change(s) sent to Manager & HoD for approval.`,
                      undefined,
                      "success"
                    );
                  }}
                  style={{
                    flex: 1.4,
                    paddingVertical: 11,
                    borderRadius: 10,
                    backgroundColor: colors.primary,
                    alignItems: "center"
                  }}
                >
                  <Text style={{ fontWeight: "800", color: "#FFFFFF" }}>Send for Approval</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
        {!isDesktop && (
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
            <Pressable
              style={[styles.actionBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={downloadInventoryExcelTemplate}
            >
              <Ionicons name="document-text-outline" size={14} color={colors.ink} />
              <Text style={[styles.actionBtnText, { color: colors.ink }]}>Template</Text>
            </Pressable>
            <Pressable
              style={[styles.actionBtn, { backgroundColor: "#10B981", borderColor: "#059669" }]}
              onPress={handleTriggerExcelImport}
              disabled={isParsingExcel}
            >
              {isParsingExcel ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="cloud-upload-outline" size={14} color="#FFFFFF" />
                  <Text style={[styles.actionBtnText, { color: "#FFFFFF" }]}>Import Excel</Text>
                </>
              )}
            </Pressable>
            <Pressable
              style={[styles.actionBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => exportInventoryToExcel(accessoryList, stockTotals)}
            >
              <Ionicons name="download-outline" size={14} color={colors.ink} />
              <Text style={[styles.actionBtnText, { color: colors.ink }]}>Export</Text>
            </Pressable>
          </View>
        )}
        {/* Inventory High-Level KPI Header */}
        <View style={styles.kpiRow}>
          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.kpiLabel, { color: colors.muted }]}>TOTAL INVENTORY VALUE</Text>
            <Text style={[styles.kpiValue, { color: colors.ink }]}>
              ₹{totalValuation.toLocaleString("en-IN")}
            </Text>
            <Text style={[styles.kpiSub, { color: colors.muted }]}>Current warehouse stock</Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.kpiLabel, { color: colors.muted }]}>TOTAL STOCK UNITS</Text>
            <Text style={[styles.kpiValue, { color: colors.primary }]}>
              {totalStockUnits.toLocaleString("en-IN")}
            </Text>
            <Text style={[styles.kpiSub, { color: colors.muted }]}>Across {accessoryList.length} accessories</Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.kpiLabel, { color: colors.muted }]}>LOW STOCK ALERTS</Text>
            <Text style={[styles.kpiValue, { color: "#F59E0B" }]}>
              {accessoryList.filter(a => (stockTotals[String(a.id)] || 0) <= 3).length}
            </Text>
            <Text style={[styles.kpiSub, { color: colors.muted }]}>Requires restock order</Text>
          </View>
        </View>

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
                          {a.name} ({Math.max(0, stockTotals[String(a.id)] || 0)} left)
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

        {/* Stock Transfer Form (Branch / Dealer + Remarks + Physical Copy Proof) */}
        {showTransferForm && (
          <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.formHeader}>
              <Ionicons name="swap-horizontal" size={20} color="#0EA5E9" />
              <Text style={[styles.formTitle, { color: colors.ink }]}>Stock Transfer & Dispatch Challan</Text>
            </View>

            <View style={styles.formGrid}>
              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Choose Accessory *</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.accChoiceScroll}>
                  {accessoryList.map(a => {
                    const isSelected = String(transferAccId) === String(a.id);
                    return (
                      <Pressable
                        key={`trf-${String(a.id)}`}
                        style={[
                          styles.accChoiceChip,
                          { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                          isSelected && { backgroundColor: "#0EA5E9", borderColor: "#0EA5E9" }
                        ]}
                        onPress={() => setTransferAccId(a.id)}
                      >
                        <Text
                          style={[
                            styles.accChoiceChipText,
                            { color: isSelected ? "#FFFFFF" : colors.ink }
                          ]}
                        >
                          {a.name} ({Math.max(0, stockTotals[String(a.id)] || 0)} left)
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Transfer Module *</Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Pressable
                    style={[
                      styles.transferModePill,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                      transferMode === "branch" && { backgroundColor: "#0EA5E9", borderColor: "#0EA5E9" }
                    ]}
                    onPress={() => {
                      setTransferMode("branch");
                      if (branches.length > 0 && !transferDest) setTransferDest(branches[0].name);
                    }}
                  >
                    <Ionicons
                      name="business-outline"
                      size={15}
                      color={transferMode === "branch" ? "#FFFFFF" : colors.ink}
                    />
                    <Text
                      style={[
                        styles.transferModeText,
                        { color: transferMode === "branch" ? "#FFFFFF" : colors.ink }
                      ]}
                    >
                      To Branch
                    </Text>
                  </Pressable>

                  <Pressable
                    style={[
                      styles.transferModePill,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                      transferMode === "dealer" && { backgroundColor: "#8B5CF6", borderColor: "#8B5CF6" }
                    ]}
                    onPress={() => {
                      setTransferMode("dealer");
                      setTransferDest("");
                    }}
                  >
                    <Ionicons
                      name="storefront-outline"
                      size={15}
                      color={transferMode === "dealer" ? "#FFFFFF" : colors.ink}
                    />
                    <Text
                      style={[
                        styles.transferModeText,
                        { color: transferMode === "dealer" ? "#FFFFFF" : colors.ink }
                      ]}
                    >
                      To External Dealer
                    </Text>
                  </Pressable>
                </View>
              </View>

              {transferMode === "branch" && branches.length > 0 && (
                <View style={styles.formField}>
                  <Text style={[styles.fieldLabel, { color: colors.muted }]}>Quick-Pick Branch</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.accChoiceScroll}>
                    {branches.map(b => {
                      const active = transferDest === b.name;
                      return (
                        <Pressable
                          key={b.id}
                          style={[
                            styles.accChoiceChip,
                            { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                            active && { backgroundColor: "#0EA5E9", borderColor: "#0EA5E9" }
                          ]}
                          onPress={() => setTransferDest(b.name)}
                        >
                          <Text style={[styles.accChoiceChipText, { color: active ? "#FFFFFF" : colors.ink }]}>
                            {b.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              <View style={styles.rowFields}>
                <View style={[styles.formField, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>
                    {transferMode === "dealer" ? "Dealer Name *" : "Target Branch *"}
                  </Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder={transferMode === "dealer" ? "e.g. Apex Mahindra Thrissur" : "e.g. Autobahn Q1 Calicut"}
                    placeholderTextColor={colors.muted}
                    value={transferDest}
                    onChangeText={setTransferDest}
                  />
                </View>

                <View style={[styles.formField, { width: 110 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>Qty *</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="1"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    value={transferQty}
                    onChangeText={setTransferQty}
                  />
                </View>
              </View>

              <View style={styles.rowFields}>
                <View style={[styles.formField, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>Challan / Ref No.</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="Auto-generated if blank"
                    placeholderTextColor={colors.muted}
                    value={transferRef}
                    onChangeText={setTransferRef}
                  />
                </View>
                <View style={[styles.formField, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>Transfer Date</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={colors.muted}
                    value={transferDate}
                    onChangeText={setTransferDate}
                  />
                </View>
              </View>

              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Remarks (Branch / Dealer / Dispatch Notes)</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="e.g. Urgent customer delivery, driver Rajan, VIN #1234..."
                  placeholderTextColor={colors.muted}
                  value={transferRemarks}
                  onChangeText={setTransferRemarks}
                />
              </View>

              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Physical Copy Proof (Challan / Gate Pass Photo)</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  {transferProofUrl ? (
                    <Image source={{ uri: transferProofUrl }} style={styles.proofThumb} />
                  ) : null}
                  <Pressable
                    style={[styles.actionBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                    onPress={async () => {
                      const picked = await pickAccessoryImage();
                      if (picked) setTransferProofUrl(picked);
                    }}
                  >
                    <Ionicons name="camera-outline" size={15} color="#0EA5E9" />
                    <Text style={[styles.actionBtnText, { color: "#0EA5E9" }]}>
                      {transferProofUrl ? "Change Proof Photo" : "Attach Physical Copy Photo"}
                    </Text>
                  </Pressable>
                  {transferProofUrl ? (
                    <Pressable
                      style={[styles.actionBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                      onPress={() => setTransferProofUrl("")}
                    >
                      <Ionicons name="trash-outline" size={15} color="#DC2626" />
                      <Text style={[styles.actionBtnText, { color: "#DC2626" }]}>Remove</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>

            <Pressable
              style={[styles.saveBtn, { backgroundColor: "#0EA5E9" }]}
              onPress={saveTransfer}
            >
              <Ionicons name="swap-horizontal" size={18} color="#FFFFFF" />
              <Text style={styles.saveBtnText}>Confirm Stock Transfer & Generate Challan</Text>
            </Pressable>
          </View>
        )}

        {/* Toolbar: Search, Segment Filter & Status Filter */}
        <View style={styles.toolbar}>
          {/* Search Box */}
          <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="search" size={18} color={colors.muted} />
            <TextInput
              style={[styles.searchInput, { color: colors.ink }]}
              placeholder="Search accessories or SKU..."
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

          {/* Dealership Segments Filter Row */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segmentsRow}>
            {[
              { id: "all", label: "All Segments", icon: "grid-outline" },
              { id: "passenger", label: "Passenger (PV)", icon: "car-sport-outline" },
              { id: "commercial", label: "Commercial (CV)", icon: "bus-outline" },
              { id: "ev", label: "Electric (EV)", icon: "flash-outline" },
              { id: "xmart", label: "X-MART Pre-Owned", icon: "repeat-outline" }
            ].map(seg => {
              const isSelected = segmentFilter === seg.id;
              return (
                <Pressable
                  key={seg.id}
                  style={[
                    styles.segmentChip,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                    isSelected && { backgroundColor: colors.primary, borderColor: colors.primary }
                  ]}
                  onPress={() => setSegmentFilter(seg.id as any)}
                >
                  <Ionicons
                    name={seg.icon as any}
                    size={14}
                    color={isSelected ? "#FFFFFF" : colors.ink}
                  />
                  <Text
                    style={[
                      styles.segmentChipText,
                      { color: isSelected ? "#FFFFFF" : colors.ink }
                    ]}
                  >
                    {seg.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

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
                All Filtered ({visibleAccessories.length})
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
            const seg = (item as any).segment || "passenger";
            const segBadge = getSegmentBadge(seg);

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
                    {/* Segment Badge */}
                    <View style={[styles.segBadge, { backgroundColor: segBadge.bg }]}>
                      <Text style={[styles.segBadgeText, { color: segBadge.color }]}>
                        {segBadge.label}
                      </Text>
                    </View>

                    <View style={[styles.catBadge, { backgroundColor: colors.surfaceSubtle }]}>
                      <Text style={[styles.catBadgeText, { color: colors.inkSecondary }]}>
                        {item.category}
                      </Text>
                    </View>
                    <Text style={[styles.codeBadge, { color: colors.muted }]}>{item.code}</Text>
                  </View>

                  <Text style={[styles.accName, { color: colors.ink }]}>{item.name}</Text>
                  <Text style={[styles.accMeta, { color: colors.muted }]}>
                    Selling Price: ₹{Number(item.price).toLocaleString("en-IN")} • Fitment: {item.install > 0 ? `₹${item.install}` : "Free"}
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
                      {Math.max(0, currentStock)} UNITS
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

        {/* Recent Stock Transfers & Physical Copy Proofs */}
        {transferRecords.length > 0 && (
          <View style={[styles.transferHistorySection, { borderTopColor: colors.border }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <Ionicons name="swap-horizontal-outline" size={18} color="#0EA5E9" />
              <Text style={[styles.transferHistoryTitle, { color: colors.ink }]}>
                Recent Stock Transfers ({transferRecords.length})
              </Text>
            </View>

            <View style={{ gap: 12 }}>
              {transferRecords.slice(0, 12).map(trf => {
                const meta = parseTransferNotes(trf.notes);
                const matchedAcc = accessoryList.find(a => String(a.id) === String(trf.accessoryId));
                const qtyMoved = Math.abs(trf.quantity);
                const dest = meta?.destination || trf.supplier;
                const modeLabel = meta?.transferMode === "dealer" ? "Dealer Transfer" : "Branch Transfer";

                return (
                  <View
                    key={trf.id}
                    style={[styles.stockCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  >
                    {meta?.proofImageUrl ? (
                      <Image source={{ uri: meta.proofImageUrl }} style={styles.proofThumb} />
                    ) : null}
                    <View style={styles.stockCardLeft}>
                      <View style={styles.tagHeader}>
                        <View
                          style={[
                            styles.catBadge,
                            { backgroundColor: meta?.transferMode === "dealer" ? "rgba(139,92,246,0.14)" : "rgba(14,165,233,0.14)" }
                          ]}
                        >
                          <Text
                            style={[
                              styles.catBadgeText,
                              { color: meta?.transferMode === "dealer" ? "#8B5CF6" : "#0EA5E9" }
                            ]}
                          >
                            {modeLabel}
                          </Text>
                        </View>
                        <Text style={[styles.codeBadge, { color: colors.muted }]}>
                          {trf.reference} • {String(trf.receivedAt).slice(0, 10)}
                        </Text>
                      </View>
                      <Text style={[styles.accName, { color: colors.ink }]}>
                        {matchedAcc?.name || trf.accessoryName} → {dest}
                      </Text>
                      {meta?.remarks ? (
                        <Text style={[styles.accMeta, { color: colors.muted }]}>
                          Remarks: {meta.remarks}
                        </Text>
                      ) : null}
                    </View>

                    <View style={{ alignItems: "flex-end", gap: 6 }}>
                      <Text style={{ color: "#EF4444", fontWeight: "800", fontSize: 13 }}>
                        -{qtyMoved} Units
                      </Text>
                      <Pressable
                        style={[styles.actionBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                        onPress={() => {
                          printStockTransferVoucher({
                            voucherId: trf.id,
                            reference: trf.reference || trf.id,
                            dateString: String(trf.receivedAt).slice(0, 10),
                            accessoryName: matchedAcc?.name || trf.accessoryName || "Accessory",
                            accessoryCode: matchedAcc?.code,
                            quantity: qtyMoved,
                            transferMode: meta?.transferMode || "branch",
                            destination: dest,
                            remarks: meta?.remarks || "",
                            authorizedBy: meta?.authorizedBy || user?.name || "Warehouse Admin",
                            proofImageUrl: meta?.proofImageUrl
                          }).catch(() => {
                            customAlert("Print Notice", "Allow browser popups to print the transfer challan.", undefined, "warning");
                          });
                        }}
                      >
                        <Ionicons name="print-outline" size={14} color={colors.ink} />
                        <Text style={[styles.actionBtnText, { color: colors.ink }]}>Physical Copy</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {/* Recent Billed Deductions with Uploaded Bill Copy */}
        {billedDeductionRecords.length > 0 && (
          <View style={[styles.transferHistorySection, { borderTopColor: colors.border }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <Ionicons name="receipt-outline" size={18} color="#059669" />
              <Text style={[styles.transferHistoryTitle, { color: colors.ink }]}>
                Billed Stock Deductions &amp; Uploaded Bills ({billedDeductionRecords.length})
              </Text>
            </View>

            <View style={{ gap: 12 }}>
              {billedDeductionRecords.slice(0, 12).map(rec => {
                const proofSplit = (rec.notes || "").split("| Proof:");
                const cleanNote = proofSplit[0]?.trim() || "";
                const proofUrl = proofSplit[1]?.trim() || "";
                const matchedAcc = accessoryList.find(a => String(a.id) === String(rec.accessoryId));

                return (
                  <View
                    key={rec.id}
                    style={[styles.stockCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  >
                    {proofUrl ? (
                      <Pressable
                        onPress={() =>
                          setPreviewBillProof({
                            title: `${rec.reference || rec.id} • ${matchedAcc?.name || rec.accessoryName}`,
                            url: proofUrl
                          })
                        }
                      >
                        <Image source={{ uri: proofUrl }} style={styles.proofThumb} />
                      </Pressable>
                    ) : null}

                    <View style={styles.stockCardLeft}>
                      <View style={styles.tagHeader}>
                        <View style={[styles.catBadge, { backgroundColor: "rgba(5,150,105,0.14)" }]}>
                          <Text style={[styles.catBadgeText, { color: "#059669" }]}>Billed OUT</Text>
                        </View>
                        <Text style={[styles.codeBadge, { color: colors.muted }]}>
                          {rec.reference} • {String(rec.receivedAt).slice(0, 10)}
                        </Text>
                      </View>
                      <Text style={[styles.accName, { color: colors.ink }]}>
                        {matchedAcc?.name || rec.accessoryName}
                      </Text>
                      <Text style={[styles.accMeta, { color: colors.muted }]}>
                        {rec.supplier} {cleanNote ? `• ${cleanNote}` : ""}
                      </Text>
                    </View>

                    <View style={{ alignItems: "flex-end", gap: 6 }}>
                      <Text style={{ color: "#EF4444", fontWeight: "800", fontSize: 13 }}>
                        -{Math.abs(rec.quantity)} Units
                      </Text>
                      {proofUrl ? (
                        <Pressable
                          style={[styles.actionBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                          onPress={() =>
                            setPreviewBillProof({
                              title: `${rec.reference || rec.id} • ${matchedAcc?.name || rec.accessoryName}`,
                              url: proofUrl
                            })
                          }
                        >
                          <Ionicons name="eye-outline" size={14} color={colors.ink} />
                          <Text style={[styles.actionBtnText, { color: colors.ink }]}>View Bill</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </Animated.ScrollView>

      {/* Excel Import Preview & Confirmation Modal */}
      <Modal
        visible={showImportModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowImportModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: colors.ink }]}>Excel Inventory Import</Text>
                <Text style={[styles.modalSub, { color: colors.muted }]}>
                  {importSummary?.fileName} • {importSummary?.validRows} valid rows found
                </Text>
              </View>
              <Pressable onPress={() => setShowImportModal(false)}>
                <Ionicons name="close" size={24} color={colors.ink} />
              </Pressable>
            </View>

            {/* Metrics Row */}
            {importSummary && (
              <View style={styles.modalKpis}>
                <View style={[styles.modalKpiBox, { backgroundColor: colors.surfaceSubtle }]}>
                  <Text style={[styles.modalKpiVal, { color: "#10B981" }]}>
                    {importSummary.validRows}
                  </Text>
                  <Text style={[styles.modalKpiLbl, { color: colors.muted }]}>Ready Items</Text>
                </View>

                <View style={[styles.modalKpiBox, { backgroundColor: colors.surfaceSubtle }]}>
                  <Text style={[styles.modalKpiVal, { color: colors.primary }]}>
                    +{importSummary.totalStockUnits}
                  </Text>
                  <Text style={[styles.modalKpiLbl, { color: colors.muted }]}>Inward Units</Text>
                </View>

                <View style={[styles.modalKpiBox, { backgroundColor: colors.surfaceSubtle }]}>
                  <Text style={[styles.modalKpiVal, { color: colors.ink }]}>
                    ₹{(importSummary.totalInventoryValue / 1000).toFixed(1)}k
                  </Text>
                  <Text style={[styles.modalKpiLbl, { color: colors.muted }]}>Stock Value</Text>
                </View>

                {importSummary.invalidRows > 0 && (
                  <View style={[styles.modalKpiBox, { backgroundColor: "rgba(239, 68, 68, 0.1)" }]}>
                    <Text style={[styles.modalKpiVal, { color: "#EF4444" }]}>
                      {importSummary.invalidRows}
                    </Text>
                    <Text style={[styles.modalKpiLbl, { color: "#EF4444" }]}>Errors</Text>
                  </View>
                )}
              </View>
            )}

            {/* Segment Breakdown Pills */}
            {importSummary && (
              <View style={styles.segBreakdownRow}>
                <Text style={[styles.segBreakdownTitle, { color: colors.muted }]}>Segments:</Text>
                <View style={[styles.segMiniPill, { backgroundColor: "rgba(59, 130, 246, 0.12)" }]}>
                  <Text style={{ color: "#3B82F6", fontSize: 11, fontWeight: "700" }}>
                    🚗 PV: {importSummary.segmentCounts.passenger}
                  </Text>
                </View>
                <View style={[styles.segMiniPill, { backgroundColor: "rgba(245, 158, 11, 0.12)" }]}>
                  <Text style={{ color: "#F59E0B", fontSize: 11, fontWeight: "700" }}>
                    🚚 CV: {importSummary.segmentCounts.commercial}
                  </Text>
                </View>
                <View style={[styles.segMiniPill, { backgroundColor: "rgba(16, 185, 129, 0.12)" }]}>
                  <Text style={{ color: "#10B981", fontSize: 11, fontWeight: "700" }}>
                    ⚡ EV: {importSummary.segmentCounts.ev}
                  </Text>
                </View>
                <View style={[styles.segMiniPill, { backgroundColor: "rgba(139, 92, 246, 0.12)" }]}>
                  <Text style={{ color: "#8B5CF6", fontSize: 11, fontWeight: "700" }}>
                    🔁 X-MART: {importSummary.segmentCounts.xmart}
                  </Text>
                </View>
              </View>
            )}

            {/* Options Toggle */}
            <View style={styles.importOptionsRow}>
              <Pressable
                style={styles.optionCheck}
                onPress={() => setUpsertCatalogChecked(v => !v)}
              >
                <Ionicons
                  name={upsertCatalogChecked ? "checkbox" : "square-outline"}
                  size={18}
                  color={colors.primary}
                />
                <Text style={[styles.optionText, { color: colors.ink }]}>
                  Upsert / Add to Accessory Catalog
                </Text>
              </Pressable>

              <Pressable
                style={styles.optionCheck}
                onPress={() => setRecordStockChecked(v => !v)}
              >
                <Ionicons
                  name={recordStockChecked ? "checkbox" : "square-outline"}
                  size={18}
                  color={colors.primary}
                />
                <Text style={[styles.optionText, { color: colors.ink }]}>
                  Record Inward Stock into Warehouse
                </Text>
              </Pressable>
            </View>

            {/* Preview Table */}
            <ScrollView style={styles.previewScroll} showsVerticalScrollIndicator>
              {importSummary?.rows.map((row, idx) => {
                const segBdg = getSegmentBadge(row.segment);
                return (
                  <View
                    key={idx}
                    style={[
                      styles.previewRow,
                      { borderBottomColor: colors.border },
                      !row.isValid && { backgroundColor: "rgba(239, 68, 68, 0.05)" }
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 }}>
                        <Ionicons
                          name={row.isValid ? "checkmark-circle" : "alert-circle"}
                          size={14}
                          color={row.isValid ? "#10B981" : "#EF4444"}
                        />
                        <Text style={[styles.previewSku, { color: colors.primary }]}>{row.code || "NO SKU"}</Text>
                        <View style={[styles.segBadge, { backgroundColor: segBdg.bg }]}>
                          <Text style={[styles.segBadgeText, { color: segBdg.color }]}>
                            {segBdg.label}
                          </Text>
                        </View>
                      </View>
                      <Text style={[styles.previewName, { color: colors.ink }]}>{row.name || "Untitled Item"}</Text>
                      {row.validationError && (
                        <Text style={{ color: "#EF4444", fontSize: 11, fontWeight: "600", marginTop: 2 }}>
                          {row.validationError}
                        </Text>
                      )}
                    </View>

                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={[styles.previewQty, { color: colors.ink }]}>
                        +{row.stockQuantity} Units
                      </Text>
                      <Text style={[styles.previewPrice, { color: colors.muted }]}>
                        ₹{row.price.toLocaleString("en-IN")}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            {/* Action Buttons */}
            <View style={styles.modalActions}>
              <Pressable
                style={[styles.modalCancelBtn, { borderColor: colors.border }]}
                onPress={() => setShowImportModal(false)}
                disabled={isImporting}
              >
                <Text style={[styles.modalCancelBtnText, { color: colors.ink }]}>Cancel</Text>
              </Pressable>

              <Pressable
                style={[styles.modalConfirmBtn, { backgroundColor: "#10B981" }]}
                onPress={handleConfirmImport}
                disabled={isImporting || !importSummary || importSummary.validRows === 0}
              >
                {isImporting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="cloud-done" size={16} color="#FFFFFF" />
                    <Text style={styles.modalConfirmBtnText}>
                      Confirm & Import ({importSummary?.validRows || 0} Items)
                    </Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <BottomBar user={user} />

      {/* Bill Copy Proof Preview Modal */}
      <Modal
        visible={Boolean(previewBillProof)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewBillProof(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPreviewBillProof(null)} />
          {previewBillProof ? (
            <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: colors.ink, flex: 1 }]} numberOfLines={1}>
                  {previewBillProof.title}
                </Text>
                <Pressable onPress={() => setPreviewBillProof(null)}>
                  <Ionicons name="close" size={22} color={colors.ink} />
                </Pressable>
              </View>
              <Image
                source={{ uri: previewBillProof.url }}
                style={{ width: "100%", height: 320, borderRadius: 12, backgroundColor: "#0F172A", marginTop: 8 }}
                resizeMode="contain"
              />
            </View>
          ) : null}
        </View>
      </Modal>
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
    maxWidth: 1060,
    width: "100%",
    alignSelf: "center",
    padding: 24
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1
  },
  actionBtnText: {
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
  kpiRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 18,
    flexWrap: "wrap"
  },
  kpiCard: {
    flex: 1,
    minWidth: 150,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
    marginBottom: 4
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: "900"
  },
  kpiSub: {
    fontSize: 11,
    marginTop: 2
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
  segmentsRow: {
    gap: 8,
    paddingVertical: 2
  },
  segmentChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1
  },
  segmentChipText: {
    fontSize: 12,
    fontWeight: "700"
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
    gap: 6,
    marginBottom: 4,
    flexWrap: "wrap"
  },
  segBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  segBadgeText: {
    fontSize: 10,
    fontWeight: "800"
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
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16
  },
  modalCard: {
    width: "100%",
    maxWidth: 720,
    maxHeight: "90%",
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800"
  },
  modalSub: {
    fontSize: 12,
    marginTop: 2
  },
  modalKpis: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 12
  },
  modalKpiBox: {
    flex: 1,
    padding: 10,
    borderRadius: 10,
    alignItems: "center"
  },
  modalKpiVal: {
    fontSize: 17,
    fontWeight: "900"
  },
  modalKpiLbl: {
    fontSize: 10,
    fontWeight: "700",
    marginTop: 2
  },
  segBreakdownRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 14,
    flexWrap: "wrap"
  },
  segBreakdownTitle: {
    fontSize: 11,
    fontWeight: "700"
  },
  segMiniPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  importOptionsRow: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 14,
    flexWrap: "wrap"
  },
  optionCheck: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  optionText: {
    fontSize: 12,
    fontWeight: "700"
  },
  previewScroll: {
    maxHeight: 280,
    marginVertical: 4
  },
  previewRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 12
  },
  previewSku: {
    fontSize: 11,
    fontWeight: "800"
  },
  previewName: {
    fontSize: 13,
    fontWeight: "700"
  },
  previewQty: {
    fontSize: 13,
    fontWeight: "800"
  },
  previewPrice: {
    fontSize: 11
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 18
  },
  modalCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1
  },
  modalCancelBtnText: {
    fontSize: 13,
    fontWeight: "700"
  },
  modalConfirmBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10
  },
  modalConfirmBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800"
  },
  transferModePill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1
  },
  transferModeText: {
    fontSize: 12.5,
    fontWeight: "700"
  },
  proofThumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: "#0F172A"
  },
  transferHistorySection: {
    marginTop: 28,
    paddingTop: 20,
    borderTopWidth: 1
  },
  transferHistoryTitle: {
    fontSize: 16,
    fontWeight: "800"
  }
});
