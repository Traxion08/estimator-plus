import { useLocalSearchParams, router } from "expo-router";
import { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  ScrollView,
  TextInput,
  Platform
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Accessory,
  Vehicle,
  CustomerEnquiry,
  loadAccessories,
  loadSession,
  loadVehicles,
  saveEnquiry,
  AppUser
} from "../data/store";
import { useTheme } from "../lib/Theme";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { customAlert } from "../lib/CustomAlert";
import { BottomBar } from "../lib/BottomBar";
import { formatINR } from "../lib/QuotationPdf";
import { calculateEstimate, TaxMode } from "../services/pricing/estimateCalculator";

export default function Enquiry() {
  const { colors, mode } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();

  const params = useLocalSearchParams<{
    vehicle?: string;
    accessories?: string;
    quantities?: string;
    variants?: string;
    discount?: string;
    taxMode?: string;
    gstRateOverride?: string;
    customerName?: string;
    phone?: string;
    email?: string;
    notes?: string;
    vinNumber?: string;
  }>();

  const [user, setUser] = useState<AppUser | null>(null);
  const [vehiclesList, setVehiclesList] = useState<Vehicle[]>([]);
  const [accessoriesList, setAccessoriesList] = useState<Accessory[]>([]);

  const rawAccessories = useMemo(() => {
    if (Array.isArray(params.accessories)) return params.accessories.join(",");
    return typeof params.accessories === "string" ? params.accessories : "";
  }, [params.accessories]);

  const hasPreselectedAccessories = rawAccessories.split(",").filter(Boolean).length > 0;

  const rawVehicle = useMemo(() => {
    const v = Array.isArray(params.vehicle) ? params.vehicle[0] : params.vehicle;
    return v || "";
  }, [params.vehicle]);

  const paramStr = (val?: string | string[]) =>
    Array.isArray(val) ? val[0] || "" : val || "";

  const [customerName, setCustomerName] = useState(() => paramStr(params.customerName));
  const [phone, setPhone] = useState(() => paramStr(params.phone));
  const [email, setEmail] = useState(() => paramStr(params.email));
  const [notes, setNotes] = useState(() => paramStr(params.notes));
  const [vinNumber, setVinNumber] = useState(() => paramStr(params.vinNumber));
  const [needsAccessory, setNeedsAccessory] = useState<"yes" | "no" | null>(null);
  const [noAccessoryRemark, setNoAccessoryRemark] = useState("");
  const [vehicleId, setVehicleId] = useState<string | number>(rawVehicle);
  const [selectedIds, setSelectedIds] = useState<string[]>(
    rawAccessories.split(",").filter(Boolean).map(String)
  );
  const [discountVal, setDiscountVal] = useState<number>(
    Number(Array.isArray(params.discount) ? params.discount[0] : params.discount) || 0
  );

  useEffect(() => {
    loadSession().then(setUser);
    loadVehicles().then(items => {
      setVehiclesList(items);
      if (rawVehicle) setVehicleId(rawVehicle);
      else if (items.length > 0) setVehicleId(items[0].id);
    });
    loadAccessories().then(setAccessoriesList);
  }, [rawVehicle]);

  const vehicle = useMemo(
    () => vehiclesList.find(v => String(v.id) === String(vehicleId)) || vehiclesList[0],
    [vehiclesList, vehicleId]
  );

  const availableAccessories = useMemo(() => {
    return accessoriesList.filter(
      a => !a.vehicleIds || a.vehicleIds.length === 0 || a.vehicleIds.map(String).includes(String(vehicleId))
    );
  }, [accessoriesList, vehicleId]);

  const chosenAccessories = useMemo(() => {
    return availableAccessories.filter(a => selectedIds.includes(String(a.id)));
  }, [availableAccessories, selectedIds]);

  const qtyMap = useMemo(() => {
    const rawQ = Array.isArray(params.quantities) ? params.quantities.join(",") : params.quantities || "";
    const map: Record<string, number> = {};
    rawQ.split(",").filter(Boolean).forEach(pair => {
      const [id, q] = pair.split(":");
      if (id) map[String(id)] = Math.max(1, Number(q) || 1);
    });
    return map;
  }, [params.quantities]);

  const variantMap = useMemo(() => {
    const rawV = Array.isArray(params.variants) ? params.variants.join(",") : params.variants || "";
    const map: Record<string, string> = {};
    rawV.split(",").filter(Boolean).forEach(pair => {
      const idx = pair.indexOf(":");
      if (idx > 0) map[String(pair.slice(0, idx))] = pair.slice(idx + 1);
    });
    return map;
  }, [params.variants]);

  const taxMode: TaxMode =
    (Array.isArray(params.taxMode) ? params.taxMode[0] : params.taxMode) === "interstate"
      ? "interstate"
      : "intrastate";

  const gstRateOverride = useMemo(() => {
    const raw = Array.isArray(params.gstRateOverride) ? params.gstRateOverride[0] : params.gstRateOverride;
    if (!raw || raw.trim() === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }, [params.gstRateOverride]);

  const getQty = (id: string | number) => qtyMap[String(id)] || 1;

  const estimateResult = useMemo(() => {
    const lineInputs = chosenAccessories.map(a => {
      const sku = variantMap[String(a.id)];
      const selectedVariant = sku ? a.variants?.find(v => v.sku === sku) : undefined;
      return { accessory: a, quantity: getQty(a.id), selectedVariant };
    });
    return calculateEstimate(lineInputs, discountVal, { taxMode, gstRateOverride });
  }, [chosenAccessories, qtyMap, variantMap, discountVal, taxMode, gstRateOverride]);

  const partsSubtotal = estimateResult.partsSubtotal;
  const labourSubtotal = estimateResult.labourSubtotal;
  const appliedDiscount = estimateResult.approvedDiscount;
  const gst = estimateResult.gstTotal;
  const grandTotal = estimateResult.grandTotal;

  const toggleAccessory = (id: string | number) => {
    const key = String(id);
    setSelectedIds(ids =>
      ids.includes(key) ? ids.filter(item => item !== key) : [...ids, key]
    );
  };

  const submit = async () => {
    if (!customerName.trim() || !phone.trim()) {
      customAlert("Required Information", "Please enter the customer name and contact phone number.", undefined, "warning");
      return;
    }
    const phoneDigits = phone.replace(/\D/g, "");
    if (phoneDigits.length < 10) {
      customAlert("Invalid Phone Number", "Please enter a valid phone number (at least 10 digits).", undefined, "warning");
      return;
    }

    const cleanVin = vinNumber.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    if (cleanVin.length > 0 && cleanVin.length !== 16) {
      customAlert(
        "Invalid VIN Length",
        `VIN Number is optional, or must be 16 characters if entered (currently ${cleanVin.length}/16).`,
        undefined,
        "warning"
      );
      return;
    }

    // Punch Enquiry flow (no pre-selected accessories yet)
    if (!hasPreselectedAccessories) {
      if (!needsAccessory) {
        customAlert(
          "Select Accessory Option",
          "Please choose whether the customer needs accessories (Yes) or does not need accessories (No).",
          undefined,
          "warning"
        );
        return;
      }

      if (needsAccessory === "yes") {
        router.push({
          pathname: "/estimate",
          params: {
            vehicle: String(vehicleId || ""),
            customerName: customerName.trim(),
            phone: phone.trim(),
            email: email.trim(),
            vinNumber: cleanVin,
            notes: notes.trim()
          }
        });
        return;
      }

      // needsAccessory === "no"
      if (!noAccessoryRemark.trim()) {
        customAlert(
          "Remark Required",
          "Please enter the reason why the customer does not need accessories.",
          undefined,
          "warning"
        );
        return;
      }

      try {
        const session = await loadSession();
        const combinedNotes = [
          cleanVin ? `VIN: ${cleanVin}` : "",
          notes.trim(),
          `No accessory required — Reason: ${noAccessoryRemark.trim()}`
        ]
          .filter(Boolean)
          .join("\n");

        const enquiry: CustomerEnquiry = {
          id: `ENQ-${Date.now().toString().slice(-6)}`,
          customerName: customerName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          notes: combinedNotes,
          vinNumber: cleanVin,
          vehicleId,
          vehicleName: vehicle ? `${vehicle.model} ${vehicle.variant}` : "Mahindra",
          accessoryIds: [],
          items: [],
          subtotal: 0,
          gst: 0,
          total: 0,
          discount: 0,
          createdAt: new Date().toISOString(),
          status: "new",
          followUpAt: null,
          followUpNotes: `No accessory needed: ${noAccessoryRemark.trim()}`,
          createdByUserId: session?.id || "unknown",
          createdByName: session?.name || "Dealership Executive",
          branchName:
            session?.branchId === "b2"
              ? "Autobahn Mahindra Kottayam"
              : session?.branchId === "b3"
              ? "Autobahn Mahindra CV Ambattkavu"
              : "Autobahn Q1"
        };

        await saveEnquiry(enquiry);
        customAlert(
          "Enquiry Saved",
          `Enquiry for ${customerName.trim()}${cleanVin ? ` (VIN: ${cleanVin})` : ""} has been saved.`,
          [
            {
              text: "View Enquiries",
              onPress: () => router.replace("/enquiries")
            },
            {
              text: "Punch Another",
              onPress: () => {
                setCustomerName("");
                setPhone("");
                setEmail("");
                setVinNumber("");
                setNotes("");
                setNeedsAccessory(null);
                setNoAccessoryRemark("");
              }
            }
          ],
          "success"
        );
      } catch {
        customAlert("Save Error", "Unable to save enquiry right now. Please try again.", undefined, "error");
      }
      return;
    }

    try {
      const session = await loadSession();
      const notesWithVin = [cleanVin ? `VIN: ${cleanVin}` : "", notes.trim()].filter(Boolean).join("\n");
      const enquiry: CustomerEnquiry = {
        id: `ENQ-${Date.now().toString().slice(-6)}`,
        customerName: customerName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        notes: notesWithVin,
        vinNumber: cleanVin,
        vehicleId,
        vehicleName: vehicle ? `${vehicle.model} ${vehicle.variant}` : "Mahindra",
        accessoryIds: selectedIds,
        items: chosenAccessories.map(a => ({
          accessoryId: a.id,
          accessoryName: a.name,
          code: a.code,
          quantity: getQty(a.id)
        })),
        subtotal: partsSubtotal + labourSubtotal,
        gst,
        total: grandTotal,
        discount: discountVal,
        createdAt: new Date().toISOString(),
        status: "new",
        followUpAt: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
        followUpNotes: "Initial quote follow-up scheduled.",
        createdByUserId: session?.id || "unknown",
        createdByName: session?.name || "Dealership Executive",
        branchName: session?.branchId === "b2" ? "Autobahn Mahindra Kottayam" : session?.branchId === "b3" ? "Autobahn Mahindra CV Ambattkavu" : "Autobahn Q1"
      };

      await saveEnquiry(enquiry);
      customAlert(
        "Enquiry Saved Successfully",
        `Customer enquiry for ${customerName} has been recorded into the CRM pipeline.`,
        [
          {
            text: "View All Enquiries",
            onPress: () => router.replace("/enquiries")
          },
          {
            text: "Back to Estimator",
            onPress: () => router.replace("/estimate")
          }
        ],
        "success"
      );
    } catch (err) {
      customAlert("Save Error", "Unable to save enquiry right now. Please try again.", undefined, "error");
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar
        user={user}
        title={hasPreselectedAccessories ? "Save Customer Enquiry" : "Punch Enquiry"}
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
        <View style={[styles.formLayout, isDesktop && styles.desktopFormLayout]}>
          {/* Left: Customer Input Form */}
          <View style={[styles.leftCol, isDesktop && styles.desktopLeftCol]}>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.cardHeader}>
                <Ionicons name="person-circle-outline" size={24} color={colors.primary} />
                <View>
                  <Text style={[styles.cardTitle, { color: colors.ink }]}>Customer Information</Text>
                  <Text style={[styles.cardSub, { color: colors.muted }]}>
                    Details for quotation follow-up and CRM tracking
                  </Text>
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.ink }]}>Customer Full Name *</Text>
                <View style={[styles.inputBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                  <Ionicons name="person-outline" size={18} color={colors.muted} />
                  <TextInput
                    style={[styles.input, { color: colors.ink }]}
                    placeholder="e.g. Ramesh Patel"
                    placeholderTextColor={colors.muted}
                    value={customerName}
                    onChangeText={setCustomerName}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.ink }]}>Phone Number (10 digits) *</Text>
                <View style={[styles.inputBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                  <Ionicons name="call-outline" size={18} color={colors.muted} />
                  <TextInput
                    style={[styles.input, { color: colors.ink }]}
                    placeholder="e.g. +91 98200 12345"
                    placeholderTextColor={colors.muted}
                    keyboardType="phone-pad"
                    value={phone}
                    onChangeText={setPhone}
                  />
                </View>
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.ink }]}>Email Address (Optional)</Text>
                <View style={[styles.inputBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                  <Ionicons name="mail-outline" size={18} color={colors.muted} />
                  <TextInput
                    style={[styles.input, { color: colors.ink }]}
                    placeholder="e.g. ramesh.patel@gmail.com"
                    placeholderTextColor={colors.muted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={email}
                    onChangeText={setEmail}
                  />
                </View>
              </View>

              {/* Car Model Selection (moved inside Customer Information — single place only) */}
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.ink }]}>Car Model Selection *</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.vScroll}>
                  {vehiclesList.length === 0 ? (
                    <Text style={{ color: colors.muted, fontSize: 13, padding: 8 }}>
                      No vehicles available in master catalog.
                    </Text>
                  ) : (
                    vehiclesList.map(v => {
                      const isSelected = String(v.id) === String(vehicleId);
                      return (
                        <Pressable
                          key={String(v.id)}
                          style={[
                            styles.vOption,
                            { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                            isSelected && {
                              borderColor: colors.primary,
                              backgroundColor: colors.softPrimary,
                              borderWidth: 2
                            }
                          ]}
                          onPress={() => {
                            setVehicleId(v.id);
                            setSelectedIds([]);
                          }}
                        >
                          <Text style={[styles.vModel, { color: isSelected ? colors.primary : colors.ink }]}>
                            {v.model}
                          </Text>
                          <Text style={[styles.vVariant, { color: colors.muted }]}>{v.variant}</Text>
                        </Pressable>
                      );
                    })
                  )}
                </ScrollView>
              </View>

              {/* Mandatory 16-digit VIN Number */}
              <View style={styles.inputGroup}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={[styles.label, { color: colors.ink }]}>VIN Number (Optional)</Text>
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: "700",
                      color: vinNumber.length === 16 ? "#059669" : colors.muted
                    }}
                  >
                    {vinNumber.length} / 16
                  </Text>
                </View>
                <View
                  style={[
                    styles.inputBox,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor:
                        vinNumber.length === 16
                          ? "#059669"
                          : vinNumber.length > 0
                          ? "#F59E0B"
                          : colors.border
                    }
                  ]}
                >
                  <Ionicons name="barcode-outline" size={18} color={colors.muted} />
                  <TextInput
                    style={[styles.input, { color: colors.ink }]}
                    placeholder="Enter 16-character VIN number"
                    placeholderTextColor={colors.muted}
                    autoCapitalize="characters"
                    maxLength={16}
                    value={vinNumber}
                    onChangeText={v => setVinNumber(v.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 16))}
                  />
                </View>
              </View>

              {/* Remarks at the end */}
              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.ink }]}>Remarks</Text>
                <TextInput
                  style={[
                    styles.textArea,
                    { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }
                  ]}
                  placeholder="Any customer remarks, delivery notes, or preferences..."
                  placeholderTextColor={colors.muted}
                  multiline
                  numberOfLines={3}
                  value={notes}
                  onChangeText={setNotes}
                />
              </View>
            </View>
          </View>

          {/* Right: Accessory Choice (Punch Enquiry) OR Quotation Summary (from Estimator) */}
          <View style={[styles.rightCol, isDesktop && styles.desktopRightCol]}>
            {!hasPreselectedAccessories ? (
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.cardHeader}>
                  <Ionicons name="help-circle-outline" size={24} color={colors.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.ink }]}>Need Accessories?</Text>
                    <Text style={[styles.cardSub, { color: colors.muted }]}>
                      Choose whether {customerName.trim() || "this customer"} wants an accessory quote
                    </Text>
                  </View>
                </View>

                <View style={{ gap: 10, marginTop: 4 }}>
                  <Pressable
                    onPress={() => setNeedsAccessory("yes")}
                    style={[
                      styles.choiceCard,
                      {
                        backgroundColor: needsAccessory === "yes" ? "rgba(5,150,105,0.12)" : colors.surfaceSubtle,
                        borderColor: needsAccessory === "yes" ? "#059669" : colors.border
                      }
                    ]}
                  >
                    <Ionicons
                      name={needsAccessory === "yes" ? "checkmark-circle" : "checkmark-circle-outline"}
                      size={22}
                      color={needsAccessory === "yes" ? "#059669" : colors.muted}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.choiceTitle, { color: needsAccessory === "yes" ? "#059669" : colors.ink }]}>
                        Yes, Needs Accessory
                      </Text>
                      <Text style={[styles.choiceSub, { color: colors.muted }]}>
                        Opens the Estimate page with this customer &amp; vehicle pre-filled
                      </Text>
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={() => setNeedsAccessory("no")}
                    style={[
                      styles.choiceCard,
                      {
                        backgroundColor: needsAccessory === "no" ? "rgba(220,38,38,0.10)" : colors.surfaceSubtle,
                        borderColor: needsAccessory === "no" ? "#DC2626" : colors.border
                      }
                    ]}
                  >
                    <Ionicons
                      name={needsAccessory === "no" ? "close-circle" : "close-circle-outline"}
                      size={22}
                      color={needsAccessory === "no" ? "#DC2626" : colors.muted}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.choiceTitle, { color: needsAccessory === "no" ? "#DC2626" : colors.ink }]}>
                        No, Doesn&apos;t Need Accessory
                      </Text>
                      <Text style={[styles.choiceSub, { color: colors.muted }]}>
                        Record the reason in remarks and save this customer enquiry
                      </Text>
                    </View>
                  </Pressable>
                </View>

                {needsAccessory === "no" && (
                  <View style={[styles.inputGroup, { marginTop: 14 }]}>
                    <Text style={[styles.label, { color: colors.ink }]}>
                      Remark — Why doesn&apos;t the customer need accessories? *
                    </Text>
                    <TextInput
                      style={[
                        styles.textArea,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }
                      ]}
                      placeholder="e.g. Budget constraints, already purchasing outside, prefers standard vehicle, will decide after delivery..."
                      placeholderTextColor={colors.muted}
                      multiline
                      numberOfLines={4}
                      value={noAccessoryRemark}
                      onChangeText={setNoAccessoryRemark}
                    />
                  </View>
                )}

                <Pressable
                  style={({ pressed }) => [
                    styles.saveBtn,
                    {
                      backgroundColor:
                        needsAccessory === "yes"
                          ? "#059669"
                          : needsAccessory === "no"
                          ? colors.primary
                          : colors.primary
                    },
                    pressed && { opacity: 0.9 }
                  ]}
                  onPress={submit}
                >
                  <Ionicons
                    name={needsAccessory === "yes" ? "calculator-outline" : "checkmark-done"}
                    size={20}
                    color="#FFFFFF"
                  />
                  <Text style={styles.saveBtnText}>
                    {needsAccessory === "yes"
                      ? "Submit & Open Estimate"
                      : needsAccessory === "no"
                      ? "Submit & Save Enquiry"
                      : "Submit Enquiry"}
                  </Text>
                </Pressable>
              </View>
            ) : (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.cardHeader}>
                <Ionicons name="receipt-outline" size={24} color={colors.primary} />
                <View>
                  <Text style={[styles.cardTitle, { color: colors.ink }]}>Quotation Summary</Text>
                  <Text style={[styles.cardSub, { color: colors.muted }]}>
                    {chosenAccessories.length} items included for {vehicle?.model}
                  </Text>
                </View>
              </View>

              {/* Items List */}
              <ScrollView
                style={styles.accListScroll}
                contentContainerStyle={styles.accList}
                nestedScrollEnabled={true}
                showsVerticalScrollIndicator={true}
              >
                {availableAccessories.map(a => {
                  const isChecked = selectedIds.includes(String(a.id));
                  const qty = getQty(a.id);
                  return (
                    <Pressable
                      key={String(a.id)}
                      style={[
                        styles.accRow,
                        { borderColor: colors.border },
                        isChecked && { backgroundColor: colors.softPrimary, borderColor: colors.primary }
                      ]}
                      onPress={() => toggleAccessory(a.id)}
                    >
                      <View style={styles.checkIcon}>
                        <Ionicons
                          name={isChecked ? "checkbox" : "square-outline"}
                          size={20}
                          color={isChecked ? colors.primary : colors.muted}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.accItemName, { color: colors.ink }]}>{a.name}</Text>
                        <Text style={[styles.accItemMeta, { color: colors.muted }]}>
                          {a.code} • {a.category}{isChecked && qty > 1 ? ` • Qty: ${qty}` : ""}
                        </Text>
                      </View>
                      <Text style={[styles.accItemPrice, { color: colors.ink }]}>
                        {formatINR((a.price + a.install) * (isChecked ? qty : 1))}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Financial Breakdown */}
              <View style={[styles.financials, { borderTopColor: colors.border }]}>
                <View style={styles.finRow}>
                  <Text style={[styles.finLabel, { color: colors.muted }]}>Parts Subtotal:</Text>
                  <Text style={[styles.finVal, { color: colors.ink }]}>{formatINR(partsSubtotal)}</Text>
                </View>
                <View style={styles.finRow}>
                  <Text style={[styles.finLabel, { color: colors.muted }]}>Fitment / Labour:</Text>
                  <Text style={[styles.finVal, { color: colors.ink }]}>{formatINR(labourSubtotal)}</Text>
                </View>
                {appliedDiscount > 0 && (
                  <View style={styles.finRow}>
                    <Text style={[styles.finLabel, { color: colors.muted }]}>Approved Discount:</Text>
                    <Text style={[styles.finVal, { color: colors.success }]}>-{formatINR(appliedDiscount)}</Text>
                  </View>
                )}
                <View style={styles.finRow}>
                  <Text style={[styles.finLabel, { color: colors.muted }]}>
                    {taxMode === "interstate" ? "IGST (Interstate):" : "GST (CGST + SGST):"}
                  </Text>
                  <Text style={[styles.finVal, { color: colors.ink }]}>{formatINR(gst)}</Text>
                </View>
                <View style={[styles.finGrandRow, { borderTopColor: colors.border }]}>
                  <Text style={[styles.finGrandLabel, { color: colors.ink }]}>Grand Total:</Text>
                  <Text style={[styles.finGrandVal, { color: colors.primary }]}>{formatINR(grandTotal)}</Text>
                </View>
              </View>

              {/* Save Button */}
              <Pressable
                style={({ pressed }) => [
                  styles.saveBtn,
                  { backgroundColor: colors.primary },
                  pressed && { opacity: 0.9 }
                ]}
                onPress={submit}
              >
                <Ionicons name="checkmark-done" size={20} color="#FFFFFF" />
                <Text style={styles.saveBtnText}>Save Customer Record</Text>
              </Pressable>
            </View>
            )}
          </View>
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
  formLayout: {
    flexDirection: "column",
    gap: 20
  },
  desktopFormLayout: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 24
  },
  leftCol: {
    width: "100%",
    gap: 20
  },
  desktopLeftCol: {
    flex: 1.1,
    width: undefined
  },
  rightCol: {
    width: "100%"
  },
  desktopRightCol: {
    flex: 1,
    width: undefined
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 22,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 20
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "800"
  },
  cardSub: {
    fontSize: 12,
    marginTop: 2
  },
  inputGroup: {
    marginBottom: 16
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 6
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12
  },
  input: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    fontSize: 14,
    ...Platform.select({
      web: { outlineStyle: "none" as any }
    })
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    minHeight: 90,
    textAlignVertical: "top",
    ...Platform.select({
      web: { outlineStyle: "none" as any }
    })
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 12
  },
  vScroll: {
    gap: 10,
    paddingVertical: 4
  },
  vOption: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    minWidth: 140
  },
  vModel: {
    fontSize: 14,
    fontWeight: "800"
  },
  vVariant: {
    fontSize: 11,
    marginTop: 2
  },
  accListScroll: {
    maxHeight: 280,
    marginBottom: 16
  },
  accList: {
    gap: 8
  },
  accRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    gap: 10
  },
  checkIcon: {
    paddingLeft: 2
  },
  accItemName: {
    fontSize: 13,
    fontWeight: "700"
  },
  accItemMeta: {
    fontSize: 11,
    marginTop: 2
  },
  accItemPrice: {
    fontSize: 13,
    fontWeight: "800"
  },
  financials: {
    borderTopWidth: 1,
    paddingTop: 14,
    gap: 8
  },
  finRow: {
    flexDirection: "row",
    justifyContent: "space-between"
  },
  finLabel: {
    fontSize: 13,
    fontWeight: "600"
  },
  finVal: {
    fontSize: 13,
    fontWeight: "700"
  },
  finGrandRow: {
    borderTopWidth: 2,
    paddingTop: 12,
    marginTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  finGrandLabel: {
    fontSize: 16,
    fontWeight: "900"
  },
  finGrandVal: {
    fontSize: 22,
    fontWeight: "900"
  },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 20,
    shadowColor: "#DC2626",
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800"
  },
  choiceCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1.5
  },
  choiceTitle: {
    fontSize: 14.5,
    fontWeight: "800"
  },
  choiceSub: {
    fontSize: 12,
    marginTop: 2
  }
});
