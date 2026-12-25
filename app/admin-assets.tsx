import { useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import {
  Alert,
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Asset,
  Location,
  loadAssets,
  saveAsset,
  deleteAsset,
  loadLocations,
  recordTransaction,
  getAssetSummary,
  generateId
} from "../data/stockManagement";
import { AppUser, loadSession } from "../data/store";
import { useTheme } from "../lib/Theme";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { BottomBar } from "../lib/BottomBar";
import { customAlert, showConfirm } from "../lib/CustomAlert";
import { formatINR } from "../lib/QuotationPdf";
import { submitPartsEditRequest } from "../data/partsEditRequests";
import { sendTeamMessage } from "../data/teamHub";

const SEGMENTS = ["All", "Passenger", "Commercial", "EV", "X-MART"] as const;
const CATEGORIES = ["Interior", "Exterior", "Electronics", "Protection", "Styling", "Car Care", "Spare Parts", "Other"];

export default function AdminAssets() {
  const { colors, mode } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();

  const [user, setUser] = useState<AppUser | null>(null);
  const [allowed, setAllowed] = useState(false);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [query, setQuery] = useState("");
  const [selectedSegment, setSelectedSegment] = useState<string>("All");

  // Add / Edit Modal
  const [showModal, setShowModal] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [category, setCategory] = useState("Interior");
  const [segment, setSegment] = useState("Passenger");
  const [quantity, setQuantity] = useState("10");
  const [unitPrice, setUnitPrice] = useState("4500");
  const [gstPercent, setGstPercent] = useState("18");
  const [locationId, setLocationId] = useState("");
  const [description, setDescription] = useState("");

  // Quick Movement Modal
  const [movementModal, setMovementModal] = useState(false);
  const [activeAsset, setActiveAsset] = useState<Asset | null>(null);
  const [movementType, setMovementType] = useState<"IN" | "OUT">("IN");
  const [movementQty, setMovementQty] = useState("5");
  const [movementRef, setMovementRef] = useState("");

  const refreshData = async () => {
    setLoading(true);
    const [loadedAssets, loadedLocations] = await Promise.all([
      loadAssets(),
      loadLocations()
    ]);
    setAssets(loadedAssets);
    setLocations(loadedLocations);
    setLoading(false);
  };

  useEffect(() => {
    loadSession().then(session => {
      const canManage =
        session?.role === "super_admin" ||
        session?.role === "admin" ||
        session?.role === "hod" ||
        session?.role === "manager" ||
        session?.role === "store_incharge" ||
        session?.canManageStock;
      if (!canManage) {
        router.replace("/");
        return;
      }
      setUser(session);
      setAllowed(true);
      refreshData();
    });
  }, []);

  const locationMap = useMemo(() => {
    const map = new Map<string, string>();
    locations.forEach(l => map.set(l.id, l.name));
    return map;
  }, [locations]);

  // Filtered Assets
  const filteredAssets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets.filter(a => {
      const matchesQuery =
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        (a.category || "").toLowerCase().includes(q);
      const matchesSegment =
        selectedSegment === "All" ||
        (a.segment || "").toLowerCase() === selectedSegment.toLowerCase();
      return matchesQuery && matchesSegment;
    });
  }, [assets, query, selectedSegment]);

  // Metrics
  const metrics = useMemo(() => {
    const totalVal = assets.reduce((sum, a) => sum + a.quantity * a.unitPrice, 0);
    const lowCount = assets.filter(a => a.quantity > 0 && a.quantity <= 5).length;
    return {
      totalItems: assets.length,
      totalValuation: totalVal,
      lowStock: lowCount
    };
  }, [assets]);

  const openAddModal = () => {
    setEditingAsset(null);
    setName("");
    setCode(`AST-${Date.now().toString(36).slice(-4).toUpperCase()}`);
    setCategory("Interior");
    setSegment("Passenger");
    setQuantity("10");
    setUnitPrice("4500");
    setGstPercent("18");
    setLocationId(locations[0]?.id || "");
    setDescription("");
    setShowModal(true);
  };

  const openEditModal = (item: Asset) => {
    setEditingAsset(item);
    setName(item.name);
    setCode(item.code);
    setCategory(item.category || "Interior");
    setSegment(item.segment || "Passenger");
    setQuantity(String(item.quantity));
    setUnitPrice(String(item.unitPrice));
    setGstPercent(String(item.gstPercent || 18));
    setLocationId(item.locationId || "");
    setDescription(item.description || "");
    setShowModal(true);
  };

  const handleSaveAsset = async () => {
    if (!name.trim() || !code.trim()) {
      customAlert("Validation Error", "Please provide part description and part number.");
      return;
    }

    const qty = parseInt(quantity, 10) || 0;
    const price = parseFloat(unitPrice) || 0;
    const gst = parseFloat(gstPercent) || 18;
    const isApprover = user?.role === "hod" || user?.role === "super_admin";

    // Edits by non-HoD / non-Super-Admin must go through Manager & HoD approval
    if (editingAsset && !isApprover) {
      const changes: { field: string; oldVal: string; newVal: string }[] = [];
      if (name.trim() !== editingAsset.name)
        changes.push({ field: "Part Description", oldVal: editingAsset.name, newVal: name.trim() });
      if (code.trim() !== editingAsset.code)
        changes.push({ field: "Part Number", oldVal: editingAsset.code, newVal: code.trim() });
      if (category !== editingAsset.category)
        changes.push({ field: "Category", oldVal: editingAsset.category, newVal: category });
      if (segment !== (editingAsset.segment || "Passenger"))
        changes.push({ field: "Segment", oldVal: editingAsset.segment || "Passenger", newVal: segment });
      if (qty !== editingAsset.quantity)
        changes.push({ field: "Quantity", oldVal: String(editingAsset.quantity), newVal: String(qty) });
      if (price !== editingAsset.unitPrice)
        changes.push({ field: "Price", oldVal: String(editingAsset.unitPrice), newVal: String(price) });
      if (gst !== (editingAsset.gstPercent || 18))
        changes.push({ field: "GST %", oldVal: String(editingAsset.gstPercent || 18), newVal: String(gst) });
      if (description.trim() !== (editingAsset.description || ""))
        changes.push({ field: "Description", oldVal: editingAsset.description || "—", newVal: description.trim() || "—" });

      if (changes.length === 0) {
        setShowModal(false);
        return;
      }

      const now = new Date().toISOString();
      const summary = changes.map(c => `${c.field}: ${c.oldVal} → ${c.newVal}`).join(" | ");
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
        title: `Stock Edit Approval: ${editingAsset.name} (${editingAsset.code})`,
        body: `By ${user?.name || "Staff"} (${user?.role || "user"}): ${summary}. Approve/Reject in Parts Edit Approvals.`,
        audience: "manager",
        senderId: user?.id || "staff",
        senderName: user?.name || "Staff",
        senderRole: user?.role || "user",
        priority: "urgent",
        createdAt: now
      });

      setShowModal(false);
      customAlert(
        "Sent for Approval",
        `${changes.length} change(s) sent with full details to Manager & HoD. Live stock updates once approved.`,
        undefined,
        "success"
      );
      return;
    }

    const toSave: Asset = {
      id: editingAsset ? editingAsset.id : generateId("ast"),
      name: name.trim(),
      code: code.trim(),
      category,
      segment,
      quantity: qty,
      unitPrice: price,
      gstPercent: gst,
      locationId: locationId || undefined,
      description: description.trim() || undefined,
      active: true,
      updatedAt: new Date().toISOString()
    };

    await saveAsset(toSave);
    setShowModal(false);
    customAlert("Success", editingAsset ? "Asset updated successfully." : "Asset created successfully.");
    refreshData();
  };

  const handleDelete = (id: string, assetName: string) => {
    const isApprover = user?.role === "hod" || user?.role === "super_admin";
    const targetAsset = assets.find(a => a.id === id);

    if (!isApprover) {
      showConfirm(
        "Request Stock Deletion",
        `Send a delete request for ${assetName} to Manager & HoD for approval? Live stock will only be removed once approved.`,
        async () => {
          const now = new Date().toISOString();
          const snapshot = targetAsset
            ? `Code: ${targetAsset.code}, Cat: ${targetAsset.category}, Qty: ${targetAsset.quantity}, Price: ₹${targetAsset.unitPrice}, GST: ${targetAsset.gstPercent}%`
            : assetName;
          await submitPartsEditRequest({
            id: `DEL-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 5)}`,
            partId: id,
            partNumber: targetAsset?.code || id,
            partDescription: assetName,
            fieldChanged: "DELETE ITEM",
            oldValue: snapshot,
            newValue: "DELETE",
            requestedById: user?.id || "staff",
            requestedByName: user?.name || "Staff",
            requestedByRole: user?.role || "user",
            status: "pending",
            createdAt: now
          });
          await sendTeamMessage({
            id: `MSG-${Date.now().toString().slice(-6)}`,
            title: `Delete Approval Needed: ${assetName}`,
            body: `${user?.name || "Staff"} (${user?.role || "user"}) requested to DELETE ${assetName} [${snapshot}]. Review in Parts Edit Approvals.`,
            audience: "manager",
            senderId: user?.id || "staff",
            senderName: user?.name || "Staff",
            senderRole: user?.role || "user",
            priority: "urgent",
            createdAt: now
          });
          customAlert(
            "Delete Request Sent",
            `Full details for ${assetName} sent to Manager & HoD for approval.`,
            undefined,
            "success"
          );
        },
        undefined,
        "Send Request",
        true
      );
      return;
    }

    showConfirm(
      "Confirm Delete",
      `Are you sure you want to remove ${assetName} from your stock catalogue?`,
      async () => {
        await deleteAsset(id);
        customAlert("Deleted", `Removed ${assetName} from catalogue.`, undefined, "success");
        refreshData();
      },
      undefined,
      "Delete",
      true
    );
  };

  // Quick Movement Inward / Outward
  const openMovement = (item: Asset, type: "IN" | "OUT") => {
    setActiveAsset(item);
    setMovementType(type);
    setMovementQty("5");
    setMovementRef(type === "IN" ? `PO-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}` : `JC-${Math.floor(1000 + Math.random() * 9000)}`);
    setMovementModal(true);
  };

  const handleSaveMovement = async () => {
    if (!activeAsset) return;
    const qty = parseInt(movementQty, 10) || 1;

    await recordTransaction({
      id: generateId("tx"),
      assetId: activeAsset.id,
      type: movementType,
      quantity: qty,
      reference: movementRef.trim() || undefined,
      notes: `${movementType === "IN" ? "Mobile Inward Receipt" : "Mobile Fitment Dispatch"} by ${user?.name || "Manager"}`,
      performedBy: user?.name || user?.email || "Manager",
      performedAt: new Date().toISOString()
    });

    setMovementModal(false);
    customAlert("Recorded", `Updated stock: ${movementType === "IN" ? "+" : "-"}${qty} units.`);
    refreshData();
  };

  const getSegmentColor = (seg?: string) => {
    switch ((seg || "").toLowerCase()) {
      case "passenger": return "#3B82F6";
      case "commercial": return "#F97316";
      case "ev": return "#10B981";
      case "x-mart": return "#8B5CF6";
      default: return colors.muted;
    }
  };

  if (!allowed) return null;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar user={user} title="Asset & Stock Master" showBack scrollY={scrollY} />

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[styles.container, !isDesktop && { paddingTop: headerSpacer, paddingBottom: 108 }, isDesktop && styles.desktopContainer]}
        showsVerticalScrollIndicator={false}
      >
        {/* KPI Summary Cards */}
        <View style={styles.metricsRow}>
          <View style={[styles.metricCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.metricLabel, { color: colors.muted }]}>TOTAL ASSETS</Text>
            <Text style={[styles.metricVal, { color: colors.ink }]}>{metrics.totalItems}</Text>
            <Text style={[styles.metricSub, { color: colors.muted }]}>Active catalogue items</Text>
          </View>
          <View style={[styles.metricCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.metricLabel, { color: colors.muted }]}>VALUATION (MRP)</Text>
            <Text style={[styles.metricVal, { color: colors.primary }]}>{formatINR(metrics.totalValuation)}</Text>
            <Text style={[styles.metricSub, { color: colors.muted }]}>Total stock on hand</Text>
          </View>
          <View style={[styles.metricCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.metricLabel, { color: colors.muted }]}>LOW STOCK ALERTS</Text>
            <Text style={[styles.metricVal, { color: metrics.lowStock > 0 ? "#DC2626" : colors.success }]}>
              {metrics.lowStock}
            </Text>
            <Text style={[styles.metricSub, { color: colors.muted }]}>Items with ≤ 5 units</Text>
          </View>
        </View>

        {/* Action Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.heading, { color: colors.ink }]}>Stock & Asset Catalog</Text>
            <Text style={[styles.subheading, { color: colors.muted }]}>
              Manage Passenger, Commercial fleet, EV accessories, and X-MART resale parts
            </Text>
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.addBtn,
              { backgroundColor: colors.primary },
              pressed && { opacity: 0.85 }
            ]}
            onPress={openAddModal}
          >
            <Ionicons name="add" size={18} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Add Asset</Text>
          </Pressable>
        </View>

        {/* Search Bar */}
        <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by asset name, code, SKU, or category..."
            placeholderTextColor={colors.muted}
            style={[styles.searchInput, { color: colors.ink }]}
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery("")}>
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </Pressable>
          )}
        </View>

        {/* Dealership Segment Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.segmentScroll}>
          {SEGMENTS.map(s => {
            const active = selectedSegment === s;
            return (
              <Pressable
                key={s}
                onPress={() => setSelectedSegment(s)}
                style={[
                  styles.segmentChip,
                  {
                    backgroundColor: active ? colors.primary : colors.surfaceSubtle,
                    borderColor: active ? colors.primary : colors.border
                  }
                ]}
              >
                <Text
                  style={[
                    styles.segmentChipText,
                    { color: active ? "#FFFFFF" : colors.muted, fontWeight: active ? "700" : "500" }
                  ]}
                >
                  {s}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Asset List */}
        {filteredAssets.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="file-tray-outline" size={44} color={colors.muted} />
            <Text style={[styles.emptyText, { color: colors.ink }]}>No matching assets found</Text>
            <Text style={[styles.emptySub, { color: colors.muted }]}>
              Try adjusting your segment tab or search filters.
            </Text>
          </View>
        ) : (
          filteredAssets.map(item => {
            const isLow = item.quantity <= 5;
            const segColor = getSegmentColor(item.segment);

            return (
              <View
                key={item.id}
                style={[
                  styles.assetCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  isLow && { borderColor: "rgba(220, 38, 38, 0.4)" }
                ]}
              >
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.badgesRow}>
                      <View style={[styles.segBadge, { backgroundColor: `${segColor}20`, borderColor: `${segColor}40` }]}>
                        <Text style={[styles.segBadgeText, { color: segColor }]}>
                          {item.segment || "Passenger"}
                        </Text>
                      </View>
                      <View style={[styles.catBadge, { backgroundColor: colors.surfaceSubtle }]}>
                        <Text style={[styles.catBadgeText, { color: colors.muted }]}>{item.category}</Text>
                      </View>
                      <Text style={[styles.codeText, { color: colors.muted }]}>{item.code}</Text>
                    </View>
                    <Text style={[styles.assetName, { color: colors.ink }]}>{item.name}</Text>
                    {item.description ? (
                      <Text style={[styles.assetDesc, { color: colors.muted }]} numberOfLines={2}>
                        {item.description}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.priceCol}>
                    <Text style={[styles.priceText, { color: colors.primary }]}>{formatINR(item.unitPrice)}</Text>
                    <Text style={[styles.gstSub, { color: colors.muted }]}>+ {item.gstPercent}% GST</Text>
                  </View>
                </View>

                {/* Stock info and quick movement row */}
                <View style={[styles.cardBottom, { borderTopColor: colors.border }]}>
                  <View style={styles.stockInfo}>
                    <View
                      style={[
                        styles.qtyBadge,
                        {
                          backgroundColor: isLow ? "rgba(220, 38, 38, 0.12)" : "rgba(16, 185, 129, 0.12)",
                          borderColor: isLow ? "rgba(220, 38, 38, 0.3)" : "rgba(16, 185, 129, 0.3)"
                        }
                      ]}
                    >
                      <View style={[styles.dot, { backgroundColor: isLow ? "#DC2626" : "#10B981" }]} />
                      <Text style={[styles.qtyText, { color: isLow ? "#DC2626" : "#10B981" }]}>
                        {item.quantity} Units {isLow ? "(Critical)" : "Available"}
                      </Text>
                    </View>
                    {item.locationId && locationMap.has(item.locationId) ? (
                      <View style={styles.locTag}>
                        <Ionicons name="location-outline" size={13} color={colors.muted} />
                        <Text style={[styles.locTagText, { color: colors.muted }]}>
                          {locationMap.get(item.locationId)}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.actionsRow}>
                    <Pressable
                      style={[styles.quickMoveBtn, { backgroundColor: "rgba(16, 185, 129, 0.12)" }]}
                      onPress={() => openMovement(item, "IN")}
                    >
                      <Ionicons name="arrow-down" size={14} color="#10B981" />
                      <Text style={[styles.quickMoveText, { color: "#10B981" }]}>+ Inward</Text>
                    </Pressable>

                    <Pressable
                      style={[styles.quickMoveBtn, { backgroundColor: "rgba(220, 38, 38, 0.1)" }]}
                      onPress={() => openMovement(item, "OUT")}
                    >
                      <Ionicons name="arrow-up" size={14} color="#DC2626" />
                      <Text style={[styles.quickMoveText, { color: "#DC2626" }]}>- Issue</Text>
                    </Pressable>

                    <Pressable
                      style={[styles.iconBtn, { backgroundColor: colors.surfaceSubtle }]}
                      onPress={() => openEditModal(item)}
                    >
                      <Ionicons name="pencil-outline" size={15} color={colors.ink} />
                    </Pressable>

                    <Pressable
                      style={[styles.iconBtn, { backgroundColor: "rgba(220, 38, 38, 0.08)" }]}
                      onPress={() => handleDelete(item.id, item.name)}
                    >
                      <Ionicons name="trash-outline" size={15} color="#DC2626" />
                    </Pressable>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </Animated.ScrollView>

      {/* Add / Edit Modal */}
      <Modal visible={showModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.ink }]}>
                {editingAsset ? "Edit Stock Asset" : "New Stock Asset"}
              </Text>
              <Pressable onPress={() => setShowModal(false)}>
                <Ionicons name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              <Text style={[styles.fieldLabel, { color: colors.muted }]}>ASSET NAME</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g. 7D All-Weather Floor Mats"
                placeholderTextColor={colors.muted}
                style={[styles.input, { backgroundColor: colors.surfaceSubtle, color: colors.ink, borderColor: colors.border }]}
              />

              <Text style={[styles.fieldLabel, { color: colors.muted }]}>SKU / CODE</Text>
              <TextInput
                value={code}
                onChangeText={setCode}
                placeholder="e.g. MAT-7D-01"
                placeholderTextColor={colors.muted}
                style={[styles.input, { backgroundColor: colors.surfaceSubtle, color: colors.ink, borderColor: colors.border }]}
              />

              <View style={styles.rowFields}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, { color: colors.muted }]}>SEGMENT</Text>
                  <View style={styles.segmentPickerRow}>
                    {["Passenger", "Commercial", "EV", "X-MART"].map(s => (
                      <Pressable
                        key={s}
                        onPress={() => setSegment(s)}
                        style={[
                          styles.miniChip,
                          {
                            backgroundColor: segment === s ? colors.primary : colors.surfaceSubtle,
                            borderColor: segment === s ? colors.primary : colors.border
                          }
                        ]}
                      >
                        <Text style={{ fontSize: 11, fontWeight: "600", color: segment === s ? "#FFF" : colors.muted }}>
                          {s}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </View>

              <View style={styles.rowFields}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={[styles.fieldLabel, { color: colors.muted }]}>QUANTITY</Text>
                  <TextInput
                    value={quantity}
                    onChangeText={setQuantity}
                    keyboardType="number-pad"
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, color: colors.ink, borderColor: colors.border }]}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.fieldLabel, { color: colors.muted }]}>PRICE (₹)</Text>
                  <TextInput
                    value={unitPrice}
                    onChangeText={setUnitPrice}
                    keyboardType="numeric"
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, color: colors.ink, borderColor: colors.border }]}
                  />
                </View>
              </View>

              <Text style={[styles.fieldLabel, { color: colors.muted }]}>DESCRIPTION (OPTIONAL)</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Specifications, fitment warranty, or pack count..."
                placeholderTextColor={colors.muted}
                multiline
                numberOfLines={2}
                style={[styles.inputArea, { backgroundColor: colors.surfaceSubtle, color: colors.ink, borderColor: colors.border }]}
              />
            </ScrollView>

            <View style={styles.modalBtns}>
              <Pressable
                style={[styles.cancelBtn, { borderColor: colors.border }]}
                onPress={() => setShowModal(false)}
              >
                <Text style={[styles.cancelBtnText, { color: colors.muted }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.saveBtn, { backgroundColor: colors.primary }]}
                onPress={handleSaveAsset}
              >
                <Text style={styles.saveBtnText}>{editingAsset ? "Update Asset" : "Create Asset"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Quick Movement Modal */}
      <Modal visible={movementModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border, maxWidth: 400 }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.ink }]}>
                {movementType === "IN" ? "Record Stock Inward" : "Record Fitment Dispatch"}
              </Text>
              <Pressable onPress={() => setMovementModal(false)}>
                <Ionicons name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>

            <Text style={[styles.targetName, { color: colors.primary }]}>{activeAsset?.name}</Text>
            <Text style={[styles.targetSub, { color: colors.muted }]}>Current on-hand: {activeAsset?.quantity} units</Text>

            <Text style={[styles.fieldLabel, { color: colors.muted, marginTop: 12 }]}>UNITS COUNT</Text>
            <TextInput
              value={movementQty}
              onChangeText={setMovementQty}
              keyboardType="number-pad"
              style={[styles.input, { backgroundColor: colors.surfaceSubtle, color: colors.ink, borderColor: colors.border }]}
            />

            <Text style={[styles.fieldLabel, { color: colors.muted }]}>REFERENCE / DOCUMENT #</Text>
            <TextInput
              value={movementRef}
              onChangeText={setMovementRef}
              placeholder="e.g. PO-2026-092 or JobCard-410"
              placeholderTextColor={colors.muted}
              style={[styles.input, { backgroundColor: colors.surfaceSubtle, color: colors.ink, borderColor: colors.border }]}
            />

            <View style={styles.modalBtns}>
              <Pressable
                style={[styles.cancelBtn, { borderColor: colors.border }]}
                onPress={() => setMovementModal(false)}
              >
                <Text style={[styles.cancelBtnText, { color: colors.muted }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.saveBtn, { backgroundColor: movementType === "IN" ? "#10B981" : colors.primary }]}
                onPress={handleSaveMovement}
              >
                <Text style={styles.saveBtnText}>
                  {movementType === "IN" ? "Confirm Inward (+)" : "Confirm Issue (-)"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <BottomBar user={user} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: { padding: 16, paddingBottom: 100 },
  desktopContainer: { maxWidth: 1000, alignSelf: "center", width: "100%" },
  metricsRow: { flexDirection: "row", gap: 10, marginBottom: 16 },
  metricCard: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1
  },
  metricLabel: { fontSize: 9.5, fontWeight: "700", letterSpacing: 0.5 },
  metricVal: { fontSize: 18, fontWeight: "800", marginTop: 4 },
  metricSub: { fontSize: 10, marginTop: 2 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12
  },
  heading: { fontSize: 20, fontWeight: "800" },
  subheading: { fontSize: 11.5, marginTop: 2 },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10
  },
  addBtnText: { color: "#FFFFFF", fontSize: 12.5, fontWeight: "700" },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    ...Platform.select({
      web: { outlineStyle: "none" as any }
    })
  },
  segmentScroll: { flexDirection: "row", marginBottom: 14 },
  segmentChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8
  },
  segmentChipText: { fontSize: 11.5 },
  emptyBox: {
    alignItems: "center",
    padding: 36,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 10
  },
  emptyText: { fontSize: 15, fontWeight: "700", marginTop: 10 },
  emptySub: { fontSize: 12, marginTop: 4 },
  assetCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10
  },
  cardTop: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  badgesRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4, flexWrap: "wrap" },
  segBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, borderWidth: 1 },
  segBadgeText: { fontSize: 10, fontWeight: "700" },
  catBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  catBadgeText: { fontSize: 10, fontWeight: "600" },
  codeText: { fontSize: 10.5, fontFamily: Platform.OS === "ios" ? "Courier" : "monospace" },
  assetName: { fontSize: 14, fontWeight: "700" },
  assetDesc: { fontSize: 11, marginTop: 2 },
  priceCol: { alignItems: "flex-end" },
  priceText: { fontSize: 15, fontWeight: "800" },
  gstSub: { fontSize: 9.5, marginTop: 1 },
  cardBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    marginTop: 10,
    paddingTop: 10,
    flexWrap: "wrap",
    gap: 8
  },
  stockInfo: { flexDirection: "row", alignItems: "center", gap: 8 },
  qtyBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  qtyText: { fontSize: 11, fontWeight: "700" },
  locTag: { flexDirection: "row", alignItems: "center", gap: 3 },
  locTagText: { fontSize: 10.5 },
  actionsRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  quickMoveBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8
  },
  quickMoveText: { fontSize: 11, fontWeight: "700" },
  iconBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16
  },
  modalCard: {
    width: "100%",
    maxWidth: 480,
    borderRadius: 18,
    borderWidth: 1,
    padding: 18
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12
  },
  modalTitle: { fontSize: 16, fontWeight: "800" },
  fieldLabel: { fontSize: 10, fontWeight: "700", marginTop: 8, marginBottom: 4, letterSpacing: 0.5 },
  input: {
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13
  },
  inputArea: {
    height: 60,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    textAlignVertical: "top"
  },
  rowFields: { flexDirection: "row", alignItems: "center" },
  segmentPickerRow: { flexDirection: "row", gap: 6, flexWrap: "wrap", marginTop: 4 },
  miniChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1
  },
  modalBtns: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    marginTop: 16
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1
  },
  cancelBtnText: { fontSize: 12, fontWeight: "600" },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10
  },
  saveBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  targetName: { fontSize: 14, fontWeight: "700", marginTop: 4 },
  targetSub: { fontSize: 11, marginTop: 1 }
});
