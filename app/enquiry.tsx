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

export default function Enquiry() {
  const { colors, mode } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();

  const params = useLocalSearchParams<{
    vehicle?: string;
    accessories?: string;
    quantities?: string;
    discount?: string;
  }>();

  const [user, setUser] = useState<AppUser | null>(null);
  const [vehiclesList, setVehiclesList] = useState<Vehicle[]>([]);
  const [accessoriesList, setAccessoriesList] = useState<Accessory[]>([]);

  const rawAccessories = useMemo(() => {
    if (Array.isArray(params.accessories)) return params.accessories.join(",");
    return typeof params.accessories === "string" ? params.accessories : "";
  }, [params.accessories]);

  const rawVehicle = useMemo(() => {
    const v = Array.isArray(params.vehicle) ? params.vehicle[0] : params.vehicle;
    return v || "";
  }, [params.vehicle]);

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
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

  const getQty = (id: string | number) => qtyMap[String(id)] || 1;

  const partsSubtotal = chosenAccessories.reduce((sum, a) => sum + a.price * getQty(a.id), 0);
  const labourSubtotal = chosenAccessories.reduce((sum, a) => sum + a.install * getQty(a.id), 0);
  const taxable = Math.max(0, partsSubtotal + labourSubtotal - discountVal);
  const gst = chosenAccessories.reduce((sum, a) => {
    return sum + ((a.price + a.install) * getQty(a.id) * (a.gst || 18)) / 100;
  }, 0);
  const grandTotal = Math.round(taxable + gst);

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

    try {
      const session = await loadSession();
      const enquiry: CustomerEnquiry = {
        id: `ENQ-${Date.now().toString().slice(-6)}`,
        customerName: customerName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        notes: notes.trim(),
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
      <Navbar user={user} title="New Customer Enquiry" showBack scrollY={scrollY} />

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

              <View style={styles.inputGroup}>
                <Text style={[styles.label, { color: colors.ink }]}>Customer Requirements & Notes</Text>
                <TextInput
                  style={[
                    styles.textArea,
                    { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }
                  ]}
                  placeholder="Expected delivery date, color preferences, custom fitment requests..."
                  placeholderTextColor={colors.muted}
                  multiline
                  numberOfLines={4}
                  value={notes}
                  onChangeText={setNotes}
                />
              </View>
            </View>

            {/* Vehicle Selector Section */}
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.sectionTitle, { color: colors.ink }]}>Selected Vehicle</Text>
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
          </View>

          {/* Right: Quotation & Accessories Review */}
          <View style={[styles.rightCol, isDesktop && styles.desktopRightCol]}>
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
                <View style={styles.finRow}>
                  <Text style={[styles.finLabel, { color: colors.muted }]}>GST (18% Total):</Text>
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
    flex: 1,
    gap: 20
  },
  desktopLeftCol: {
    flex: 1.1
  },
  rightCol: {
    flex: 1
  },
  desktopRightCol: {
    flex: 1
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
  }
});
