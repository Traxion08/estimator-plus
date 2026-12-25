import { useEffect, useState, useMemo } from "react";
import { useLocalSearchParams, router } from "expo-router";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  TextInput,
  Image
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { customAlert, showConfirm } from "../lib/CustomAlert";
import {
  Accessory,
  CustomerEnquiry,
  loadAccessories,
  loadEnquiries,
  loadSession,
  loadUsers,
  loadVehicles,
  revertBilledOrderStock,
  saveEnquiry,
  Vehicle,
  AppUser
} from "../data/store";
import { scheduleFollowUpNotification } from "../lib/followUpNotifications";
import { useTheme } from "../lib/Theme";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { BottomBar } from "../lib/BottomBar";
import { formatINR, printQuotation, shareQuotationWithPictures } from "../lib/QuotationPdf";
import { saveJobCard } from "../data/jobCards";
import * as Linking from "expo-linking";

export default function EnquiryReview() {
  const { colors, mode } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();

  const { id } = useLocalSearchParams<{ id?: string }>();
  const [user, setUser] = useState<AppUser | null>(null);
  const [item, setItem] = useState<CustomerEnquiry | null>(null);
  const [vehiclesList, setVehiclesList] = useState<Vehicle[]>([]);
  const [accessoriesList, setAccessoriesList] = useState<Accessory[]>([]);
  const [allowed, setAllowed] = useState(false);

  const [followUpAt, setFollowUpAt] = useState("");
  const [followUpNotes, setFollowUpNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [reviewTaxMode, setReviewTaxMode] = useState<"intrastate" | "interstate">("intrastate");
  const [executives, setExecutives] = useState<AppUser[]>([]);

  const canAssignExecutive = Boolean(
    user &&
      (user.role === "super_admin" ||
        user.role === "admin" ||
        user.role === "hod" ||
        user.role === "manager")
  );

  useEffect(() => {
    Promise.all([loadEnquiries(), loadSession(), loadVehicles(), loadAccessories(), loadUsers()]).then(
      ([items, session, loadedVehicles, loadedAccessories, loadedUsers]) => {
        const hasAccess =
          session?.role === "super_admin" ||
          session?.role === "admin" ||
          session?.role === "hod" ||
          session?.role === "manager" ||
          session?.role === "sales_executive" ||
          session?.canViewEnquiries;
        if (!hasAccess) {
          router.replace("/");
          return;
        }
        setUser(session);
        setAllowed(true);
        setVehiclesList(loadedVehicles);
        setAccessoriesList(loadedAccessories);
        setExecutives(
          loadedUsers.filter(
            u => u.active !== false && (u.role === "sales_executive" || u.role === "user")
          )
        );

        const found = items.find(entry => entry.id === id);
        if (found) {
          setItem(found);
          setFollowUpAt(found.followUpAt ? found.followUpAt.slice(0, 10) : "");
          setFollowUpNotes(found.followUpNotes || "");
        }
      }
    );
  }, [id]);

  const vehicle = useMemo(
    () => vehiclesList.find(v => String(v.id) === String(item?.vehicleId)),
    [vehiclesList, item]
  );

  const selectedAccessories = useMemo(
    () => accessoriesList.filter(a => item?.accessoryIds.map(String).includes(String(a.id))),
    [accessoriesList, item]
  );

  if (!allowed) return <View style={[styles.screen, { backgroundColor: colors.background }]} />;

  if (!item) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <Navbar user={user} showBack />
        <View style={styles.notFoundBox}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.muted} />
          <Text style={[styles.notFoundTitle, { color: colors.ink }]}>Enquiry Record Not Found</Text>
          <Pressable
            style={[styles.backBtn, { backgroundColor: colors.primary }]}
            onPress={() => router.replace("/enquiries")}
          >
            <Text style={styles.backBtnText}>Return to Enquiries List</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const canRevertStock =
    user?.role === "super_admin" || user?.role === "admin" || user?.canManageStock;

  const handleRevertStock = () => {
    if (!item || item.status !== "billed") return;
    showConfirm(
      "Revert Billed Stock?",
      `Restore all deducted stock items for #${item.id} (${item.customerName}) back into inventory?`,
      async () => {
        setSaving(true);
        try {
          const updated = await revertBilledOrderStock(item, user);
          setItem(updated);
          customAlert(
            "Stock Restored",
            `Deducted stock quantities for bill #${item.id} have been reverted to inventory.`,
            undefined,
            "success"
          );
        } catch {
          customAlert("Revert Failed", "Unable to revert billed stock right now.", undefined, "error");
        } finally {
          setSaving(false);
        }
      },
      undefined,
      "Revert Stock",
      true
    );
  };

  const setDatePreset = (daysFromNow: number) => {
    const d = new Date(Date.now() + daysFromNow * 86400000);
    setFollowUpAt(d.toISOString().slice(0, 10));
  };

  const updateStatus = async (status: CustomerEnquiry["status"]) => {
    if (status === "follow_up" && !followUpAt) {
      customAlert("Follow-up Date Required", "Please select or type a follow-up date for the reminder.", undefined, "warning");
      return;
    }

    setSaving(true);
    try {
      const scheduledAt = status === "follow_up" ? new Date(followUpAt).toISOString() : item.followUpAt;
      const updated: CustomerEnquiry = {
        ...item,
        status,
        followUpAt: scheduledAt,
        followUpNotes
      };

      await saveEnquiry(updated);
      setItem(updated);

      if (status === "follow_up" && scheduledAt) {
        try {
          await scheduleFollowUpNotification(item.customerName, scheduledAt, followUpNotes);
        } catch (e) {
          // notification permissions handled gracefully
        }
      }

      setSaving(false);
      customAlert(
        "Enquiry Updated",
        status === "follow_up"
          ? "Follow-up has been scheduled with reminder notifications enabled."
          : `Enquiry status successfully updated to ${status.toUpperCase().replace("_", " ")}.`,
        [{ text: "Continue", style: "default" }],
        "success"
      );
    } catch (err) {
      setSaving(false);
      customAlert("Update Error", "Unable to update enquiry status. Please try again.", undefined, "error");
    }
  };

  const handleCreateJobCard = async () => {
    const jobCardItems =
      item.items && item.items.length > 0
        ? item.items.map((it) => ({
            accessoryId: it.accessoryId,
            accessoryName: it.accessoryName || `Accessory #${it.accessoryId}`,
            code: it.code,
            quantity: Math.max(1, Number(it.quantity) || 1),
            installed: false,
          }))
        : selectedAccessories.map((a) => ({
            accessoryId: a.id,
            accessoryName: a.name,
            code: a.code,
            quantity: 1,
            installed: false,
          }));

    const cardId = `JC-${Date.now().toString().slice(-6)}`;
    await saveJobCard({
      id: cardId,
      enquiryId: item.id,
      customerName: item.customerName,
      phone: item.phone,
      vehicleName: vehicle ? `${vehicle.model} ${vehicle.variant}` : item.vehicleName || "Mahindra",
      vinNumber: item.vinNumber,
      branchName: item.branchName || "Autobahn Q1",
      createdByName: user?.name || item.createdByName || "Sales Executive",
      items: jobCardItems,
      status: "open",
      createdAt: new Date().toISOString(),
    });

    customAlert(
      "Job Card Created",
      `Job Card ${cardId} sent to Quality Control (QC) with ${jobCardItems.length} item(s).`,
      [
        { text: "Open QC", onPress: () => router.push("/qc") },
        { text: "Stay Here" },
      ],
      "success"
    );
  };

  const handlePrint = async () => {
    if (!vehicle) return;
    try {
      const getQty = (accId: string | number) =>
        item.items?.find(entry => String(entry.accessoryId) === String(accId))?.quantity ?? 1;
      const partsSub = selectedAccessories.reduce((s, a) => s + a.price * getQty(a.id), 0);
      const labourSub = selectedAccessories.reduce((s, a) => s + a.install * getQty(a.id), 0);

      const cgstVal = reviewTaxMode === "intrastate" ? Math.round((item.gst / 2) * 100) / 100 : 0;
      const sgstVal = reviewTaxMode === "intrastate" ? Math.round((item.gst - cgstVal) * 100) / 100 : 0;
      const igstVal = reviewTaxMode === "interstate" ? item.gst : 0;

      await printQuotation({
        customerName: item.customerName,
        phone: item.phone,
        email: item.email,
        vehicle,
        selectedAccessories,
        subtotal: partsSub,
        labourTotal: labourSub,
        gstTotal: item.gst,
        grandTotal: item.total,
        quoteId: item.id,
        dateString: new Date(item.createdAt).toLocaleDateString("en-IN"),
        salesRepName: item.createdByName,
        branchName: item.branchName || "Autobahn Q1",
        notes: item.notes,
        taxMode: reviewTaxMode,
        cgstTotal: cgstVal,
        sgstTotal: sgstVal,
        igstTotal: igstVal
      });
    } catch (e) {
      customAlert("Print Notice", "Unable to open print preview on this device.", undefined, "warning");
    }
  };

  const handleShareWithPhotos = async () => {
    if (!vehicle) return;
    try {
      const getQty = (accId: string | number) =>
        item.items?.find(entry => String(entry.accessoryId) === String(accId))?.quantity ?? 1;
      const partsSub = selectedAccessories.reduce((s, a) => s + a.price * getQty(a.id), 0);
      const labourSub = selectedAccessories.reduce((s, a) => s + a.install * getQty(a.id), 0);

      const cgstVal = reviewTaxMode === "intrastate" ? Math.round((item.gst / 2) * 100) / 100 : 0;
      const sgstVal = reviewTaxMode === "intrastate" ? Math.round((item.gst - cgstVal) * 100) / 100 : 0;
      const igstVal = reviewTaxMode === "interstate" ? item.gst : 0;

      const outcome = await shareQuotationWithPictures({
        customerName: item.customerName,
        phone: item.phone,
        email: item.email,
        vehicle,
        selectedAccessories,
        subtotal: partsSub,
        labourTotal: labourSub,
        gstTotal: item.gst,
        grandTotal: item.total,
        quoteId: item.id,
        dateString: new Date(item.createdAt).toLocaleDateString("en-IN"),
        salesRepName: item.createdByName,
        branchName: item.branchName || "Autobahn Q1",
        notes: item.notes,
        taxMode: reviewTaxMode,
        cgstTotal: cgstVal,
        sgstTotal: sgstVal,
        igstTotal: igstVal
      });
      if (outcome === "downloaded") {
        customAlert(
          "Quotation Downloaded",
          "Complete quotation with accessory photos has been downloaded so you can send it to the customer.",
          undefined,
          "success"
        );
      }
    } catch {
      customAlert("Share Notice", "Unable to export quotation with photos on this device.", undefined, "warning");
    }
  };

  const handleCall = () => {
    try {
      Linking.openURL(`tel:${item.phone}`).catch(() => {
        customAlert("Call Unavailable", `Could not dial automatically. Customer phone number is: ${item.phone}`, undefined, "info");
      });
    } catch {
      customAlert("Call Unavailable", `Customer phone number is: ${item.phone}`, undefined, "info");
    }
  };

  const handleWhatsApp = () => {
    try {
      const message = `Hello ${item.customerName}, following up regarding your accessories quote for ${vehicle?.model} (${formatINR(item.total)}). When would you like to confirm fitment?`;
      const cleanPhone = item.phone.replace(/[^0-9]/g, "");
      const url = cleanPhone.length >= 10
        ? `https://wa.me/${cleanPhone.startsWith("91") ? cleanPhone : "91" + cleanPhone}?text=${encodeURIComponent(message)}`
        : `https://wa.me/?text=${encodeURIComponent(message)}`;
      Linking.openURL(url).catch(() => {
        customAlert("WhatsApp Unavailable", "Could not open WhatsApp. Please ensure WhatsApp is installed on this device.", undefined, "warning");
      });
    } catch {
      customAlert("Action Unavailable", "Could not launch WhatsApp messenger.", undefined, "warning");
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar user={user} title="Review Quotation" showBack scrollY={scrollY} />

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
        <View style={[styles.mainLayout, isDesktop && styles.desktopLayout]}>
          {/* Left Column: Customer & Quotation Summary */}
          <View style={[styles.leftCol, isDesktop && styles.desktopLeftCol]}>
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {/* Header with status badge */}
              <View style={styles.quoteHeader}>
                <View>
                  <Text style={[styles.quoteId, { color: colors.muted }]}>#{item.id}</Text>
                  <Text style={[styles.customerName, { color: colors.ink }]}>{item.customerName}</Text>
                  <View style={styles.contactRow}>
                    <Pressable onPress={handleCall} style={styles.phoneLink}>
                      <Ionicons name="call" size={14} color={colors.primary} />
                      <Text style={[styles.phoneLinkText, { color: colors.primary }]}>{item.phone}</Text>
                    </Pressable>
                    {item.email ? (
                      <Text style={[styles.contactEmail, { color: colors.muted }]}>• {item.email}</Text>
                    ) : null}
                  </View>
                </View>

                <View
                  style={[
                    styles.statusPill,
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
                      styles.statusPillText,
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

              {/* Vehicle Specs */}
              <View style={[styles.vehicleBox, { backgroundColor: colors.surfaceSubtle }]}>
                <Ionicons name="car-sport" size={22} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.vehicleModel, { color: colors.ink }]}>
                    {vehicle?.model} {vehicle?.variant}
                  </Text>
                  <Text style={[styles.vehicleSub, { color: colors.muted }]}>
                    Model Year: {vehicle?.year} • Quoted by: {item.createdByName}
                  </Text>
                </View>
              </View>

              {/* Special Notes */}
              {item.notes ? (
                <View style={[styles.notesBox, { backgroundColor: colors.surfaceSubtle }]}>
                  <Text style={[styles.notesLabel, { color: colors.muted }]}>CUSTOMER REQUIREMENTS</Text>
                  <Text style={[styles.notesText, { color: colors.ink }]}>{item.notes}</Text>
                </View>
              ) : null}

              {/* Billing / Stock Deduction Status Card */}
              {(item.status === "billed" || item.status === "reverted") && (
                <View
                  style={[
                    styles.notesBox,
                    {
                      backgroundColor: item.status === "billed" ? colors.successLight : colors.warningLight,
                      borderColor: item.status === "billed" ? colors.success : colors.warning,
                      borderWidth: 1
                    }
                  ]}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.notesLabel,
                          { color: item.status === "billed" ? colors.success : colors.warning }
                        ]}
                      >
                        {item.status === "billed" ? "FINALIZED & BILLED — STOCK DEDUCTED" : "MANAGER STOCK REVERTED"}
                      </Text>
                      <Text style={[styles.notesText, { color: colors.ink }]}>
                        {item.status === "billed"
                          ? "All items in this bill have been deducted from showroom stock."
                          : "Deducted stock quantities from this bill were restored to warehouse inventory."}
                      </Text>
                    </View>
                    {canRevertStock && item.status === "billed" && (
                      <Pressable
                        onPress={handleRevertStock}
                        disabled={saving}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                          backgroundColor: colors.warning,
                          paddingHorizontal: 12,
                          paddingVertical: 8,
                          borderRadius: 10
                        }}
                      >
                        <Ionicons name="refresh-outline" size={16} color="#FFFFFF" />
                        <Text style={{ color: "#FFFFFF", fontSize: 12.5, fontWeight: "800" }}>
                          Revert Stock
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              )}

              {/* Itemized Accessories Table */}
              <Text style={[styles.tableHeading, { color: colors.muted }]}>
                ITEMIZED ACCESSORIES ({selectedAccessories.length})
              </Text>

              <View style={styles.itemsTable}>
                {selectedAccessories.map((acc) => {
                  const matchedQty =
                    item.items?.find(i => String(i.accessoryId) === String(acc.id))?.quantity || 1;
                  return (
                    <View key={acc.id} style={[styles.tableRow, { borderBottomColor: colors.border }]}>
                      {acc.imageUrl ? (
                        <Image source={{ uri: acc.imageUrl }} style={styles.reviewAccThumb} />
                      ) : null}
                      <View style={{ flex: 1, paddingRight: 8 }}>
                        <Text style={[styles.itemName, { color: colors.ink }]}>{acc.name}</Text>
                        <Text style={[styles.itemCode, { color: colors.muted }]}>
                          SKU: {acc.code} • {acc.category} • Qty: {matchedQty}
                        </Text>
                      </View>
                      <Text style={[styles.itemPrice, { color: colors.ink }]}>
                        {formatINR((acc.price + acc.install) * matchedQty)}
                      </Text>
                    </View>
                  );
                })}
              </View>

              {/* Totals Summary */}
              <View style={[styles.totalsArea, { borderTopColor: colors.border }]}>
                <View style={{ flexDirection: "row", gap: 6, marginBottom: 10 }}>
                  <Pressable
                    onPress={() => setReviewTaxMode("intrastate")}
                    style={{
                      flex: 1,
                      paddingVertical: 6,
                      borderRadius: 8,
                      borderWidth: 1,
                      alignItems: "center",
                      borderColor: reviewTaxMode === "intrastate" ? colors.primary : colors.border,
                      backgroundColor: reviewTaxMode === "intrastate" ? colors.softPrimary : colors.surfaceSubtle
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: "700", color: reviewTaxMode === "intrastate" ? colors.primary : colors.muted }}>
                      CGST + SGST
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setReviewTaxMode("interstate")}
                    style={{
                      flex: 1,
                      paddingVertical: 6,
                      borderRadius: 8,
                      borderWidth: 1,
                      alignItems: "center",
                      borderColor: reviewTaxMode === "interstate" ? colors.primary : colors.border,
                      backgroundColor: reviewTaxMode === "interstate" ? colors.softPrimary : colors.surfaceSubtle
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: "700", color: reviewTaxMode === "interstate" ? colors.primary : colors.muted }}>
                      IGST (Interstate)
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.totLine}>
                  <Text style={[styles.totLabel, { color: colors.muted }]}>Subtotal (Parts & Labour):</Text>
                  <Text style={[styles.totVal, { color: colors.ink }]}>{formatINR(item.subtotal)}</Text>
                </View>
                {reviewTaxMode === "interstate" ? (
                  <View style={styles.totLine}>
                    <Text style={[styles.totLabel, { color: colors.muted }]}>IGST (Interstate):</Text>
                    <Text style={[styles.totVal, { color: colors.ink }]}>{formatINR(item.gst)}</Text>
                  </View>
                ) : (
                  <>
                    <View style={styles.totLine}>
                      <Text style={[styles.totLabel, { color: colors.muted }]}>CGST (Intrastate):</Text>
                      <Text style={[styles.totVal, { color: colors.ink }]}>
                        {formatINR(Math.round((item.gst / 2) * 100) / 100)}
                      </Text>
                    </View>
                    <View style={styles.totLine}>
                      <Text style={[styles.totLabel, { color: colors.muted }]}>SGST (Intrastate):</Text>
                      <Text style={[styles.totVal, { color: colors.ink }]}>
                        {formatINR(Math.round((item.gst - Math.round((item.gst / 2) * 100) / 100) * 100) / 100)}
                      </Text>
                    </View>
                  </>
                )}
                <View style={[styles.grandLine, { borderTopColor: colors.border }]}>
                  <Text style={[styles.grandLabel, { color: colors.ink }]}>Grand Total:</Text>
                  <Text style={[styles.grandVal, { color: colors.primary }]}>{formatINR(item.total)}</Text>
                </View>
              </View>

              {/* Direct Communication Action Buttons */}
              <View style={styles.directActionsRow}>
                <Pressable
                  style={[styles.commBtn, { backgroundColor: colors.primary }]}
                  onPress={handleCall}
                >
                  <Ionicons name="call" size={16} color="#FFFFFF" />
                  <Text style={styles.commBtnText}>Call</Text>
                </Pressable>

                <Pressable
                  style={[styles.commBtn, { backgroundColor: "#059669" }]}
                  onPress={handleWhatsApp}
                >
                  <Ionicons name="logo-whatsapp" size={16} color="#FFFFFF" />
                  <Text style={styles.commBtnText}>WhatsApp</Text>
                </Pressable>

                <Pressable
                  style={[styles.commBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, borderWidth: 1 }]}
                  onPress={handlePrint}
                >
                  <Ionicons name="print-outline" size={16} color={colors.ink} />
                  <Text style={[styles.commBtnText, { color: colors.ink }]}>Print</Text>
                </Pressable>

                <Pressable
                  style={[styles.commBtn, { backgroundColor: colors.primary }]}
                  onPress={handleCreateJobCard}
                >
                  <Ionicons name="clipboard-outline" size={16} color="#FFFFFF" />
                  <Text style={[styles.commBtnText, { color: "#FFFFFF" }]}>Job Card</Text>
                </Pressable>

                <Pressable
                  style={[styles.commBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, borderWidth: 1 }]}
                  onPress={handleShareWithPhotos}
                >
                  <Ionicons name="share-social-outline" size={16} color={colors.primary} />
                  <Text style={[styles.commBtnText, { color: colors.primary }]}>Share + Photos</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Right Column: CRM Follow-Up Scheduler & Status Workflow */}
          <View style={[styles.rightCol, isDesktop && styles.desktopRightCol]}>
            {canAssignExecutive && (
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, marginBottom: 16 }]}>
                <View style={styles.cardHeader}>
                  <Ionicons name="people-outline" size={22} color={colors.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.ink }]}>Assign to Sales Executive</Text>
                    <Text style={[styles.cardSub, { color: colors.muted }]}>
                      {item.assignedToName
                        ? `Currently assigned to ${item.assignedToName} (tap again or Unassign to deselect)`
                        : "Unassigned — pick a Sales Executive"}
                    </Text>
                  </View>
                  {item.assignedToUserId && (
                    <Pressable
                      disabled={saving}
                      onPress={async () => {
                        setSaving(true);
                        try {
                          const nextNotes = (item.notes || "")
                            .replace(/\s*\[ASSIGNED:[^\]]+\]\s*/g, " ")
                            .trim();
                          const updated: CustomerEnquiry = {
                            ...item,
                            notes: nextNotes,
                            assignedToUserId: undefined,
                            assignedToName: undefined
                          };
                          await saveEnquiry(updated);
                          setItem(updated);
                          customAlert(
                            "Enquiry Unassigned",
                            `${item.customerName}'s enquiry is now unassigned.`,
                            undefined,
                            "info"
                          );
                        } finally {
                          setSaving(false);
                        }
                      }}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: colors.border,
                        backgroundColor: colors.surfaceSubtle
                      }}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: "700", color: colors.muted }}>
                        Unassign
                      </Text>
                    </Pressable>
                  )}
                </View>

                {executives.length === 0 ? (
                  <Text style={{ fontSize: 12.5, color: colors.muted }}>
                    No Sales Executive accounts found. Create one in Admin → Staff &amp; Users.
                  </Text>
                ) : (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 }}>
                    {executives.map(exec => {
                      const isAssigned = String(item.assignedToUserId) === String(exec.id);
                      return (
                        <Pressable
                          key={exec.id}
                          disabled={saving}
                          onPress={async () => {
                            setSaving(true);
                            try {
                              const nextNotes = (item.notes || "")
                                .replace(/\s*\[ASSIGNED:[^\]]+\]\s*/g, " ")
                                .trim();
                              const updated: CustomerEnquiry = isAssigned
                                ? {
                                    ...item,
                                    notes: nextNotes,
                                    assignedToUserId: undefined,
                                    assignedToName: undefined
                                  }
                                : {
                                    ...item,
                                    notes: nextNotes,
                                    assignedToUserId: exec.id,
                                    assignedToName: exec.name
                                  };
                              await saveEnquiry(updated);
                              setItem(updated);
                              customAlert(
                                isAssigned ? "Enquiry Unassigned" : "Enquiry Assigned",
                                isAssigned
                                  ? `Removed ${exec.name} from ${item.customerName}'s enquiry.`
                                  : `Assigned ${item.customerName}'s enquiry to ${exec.name}.`,
                                undefined,
                                isAssigned ? "info" : "success"
                              );
                            } finally {
                              setSaving(false);
                            }
                          }}
                          style={{
                            paddingVertical: 7,
                            paddingHorizontal: 12,
                            borderRadius: 999,
                            borderWidth: 1,
                            borderColor: isAssigned ? "#059669" : colors.border,
                            backgroundColor: isAssigned ? "rgba(5,150,105,0.14)" : colors.surfaceSubtle
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: "700",
                              color: isAssigned ? "#059669" : colors.ink
                            }}
                          >
                            {isAssigned ? `✓ ${exec.name}` : exec.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            )}

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.cardHeader}>
                <Ionicons name="calendar" size={24} color={colors.primary} />
                <View>
                  <Text style={[styles.cardTitle, { color: colors.ink }]}>Follow-up Management</Text>
                  <Text style={[styles.cardSub, { color: colors.muted }]}>
                    Set schedule date & update deal progression
                  </Text>
                </View>
              </View>

              {/* Date Presets */}
              <Text style={[styles.inputLabel, { color: colors.muted }]}>QUICK DATE PRESETS</Text>
              <View style={styles.presetRow}>
                <Pressable
                  style={[styles.presetDateBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                  onPress={() => setDatePreset(0)}
                >
                  <Text style={[styles.presetDateText, { color: colors.ink }]}>Today</Text>
                </Pressable>
                <Pressable
                  style={[styles.presetDateBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                  onPress={() => setDatePreset(1)}
                >
                  <Text style={[styles.presetDateText, { color: colors.ink }]}>Tomorrow</Text>
                </Pressable>
                <Pressable
                  style={[styles.presetDateBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                  onPress={() => setDatePreset(3)}
                >
                  <Text style={[styles.presetDateText, { color: colors.ink }]}>In 3 Days</Text>
                </Pressable>
                <Pressable
                  style={[styles.presetDateBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                  onPress={() => setDatePreset(7)}
                >
                  <Text style={[styles.presetDateText, { color: colors.ink }]}>Next Week</Text>
                </Pressable>
              </View>

              {/* Date Input */}
              <Text style={[styles.inputLabel, { color: colors.muted, marginTop: 14 }]}>
                SCHEDULED FOLLOW-UP DATE (YYYY-MM-DD)
              </Text>
              <View style={[styles.dateInputBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                <Ionicons name="calendar-outline" size={18} color={colors.muted} />
                <TextInput
                  style={[styles.dateInput, { color: colors.ink }]}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={colors.muted}
                  value={followUpAt}
                  onChangeText={setFollowUpAt}
                />
              </View>

              {/* Follow-up Notes */}
              <Text style={[styles.inputLabel, { color: colors.muted, marginTop: 14 }]}>
                FOLLOW-UP NOTES & REMARKS
              </Text>
              <TextInput
                style={[
                  styles.followUpArea,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }
                ]}
                placeholder="Log discussion points, customer feedback, discount agreed..."
                placeholderTextColor={colors.muted}
                multiline
                numberOfLines={4}
                value={followUpNotes}
                onChangeText={setFollowUpNotes}
              />

              {/* Status Update Buttons */}
              <Text style={[styles.inputLabel, { color: colors.muted, marginTop: 20 }]}>
                UPDATE ENQUIRY STATUS
              </Text>

              <View style={styles.statusButtonGroup}>
                <Pressable
                  style={[
                    styles.statusActionBtn,
                    { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                    item.status === "follow_up" && { backgroundColor: colors.warningLight, borderColor: colors.warning }
                  ]}
                  onPress={() => updateStatus("follow_up")}
                >
                  <Ionicons
                    name="alarm-outline"
                    size={18}
                    color={item.status === "follow_up" ? colors.warning : colors.ink}
                  />
                  <Text
                    style={[
                      styles.statusActionBtnText,
                      { color: item.status === "follow_up" ? colors.warning : colors.ink }
                    ]}
                  >
                    Schedule Follow-up Call
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.statusActionBtn,
                    { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                    item.status === "contacted" && { backgroundColor: colors.infoLight, borderColor: colors.info }
                  ]}
                  onPress={() => updateStatus("contacted")}
                >
                  <Ionicons
                    name="chatbubble-ellipses-outline"
                    size={18}
                    color={item.status === "contacted" ? colors.info : colors.ink}
                  />
                  <Text
                    style={[
                      styles.statusActionBtnText,
                      { color: item.status === "contacted" ? colors.info : colors.ink }
                    ]}
                  >
                    Mark as Contacted
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.statusActionBtn,
                    { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                    item.status === "closed" && { backgroundColor: colors.successLight, borderColor: colors.success }
                  ]}
                  onPress={() => updateStatus("closed")}
                >
                  <Ionicons
                    name="checkmark-circle-outline"
                    size={18}
                    color={item.status === "closed" ? colors.success : colors.ink}
                  />
                  <Text
                    style={[
                      styles.statusActionBtnText,
                      { color: item.status === "closed" ? colors.success : colors.ink }
                    ]}
                  >
                    Mark as Closed / Won Deal
                  </Text>
                </Pressable>
              </View>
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
  mainLayout: {
    flexDirection: "column",
    gap: 20
  },
  desktopLayout: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 24
  },
  leftCol: {
    flex: 1.2
  },
  desktopLeftCol: {
    flex: 1.3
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
  quoteHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 16
  },
  quoteId: {
    fontSize: 12,
    fontWeight: "700"
  },
  customerName: {
    fontSize: 20,
    fontWeight: "900",
    marginTop: 2
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
    flexWrap: "wrap"
  },
  phoneLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  phoneLinkText: {
    fontSize: 13,
    fontWeight: "700"
  },
  contactEmail: {
    fontSize: 12
  },
  statusPill: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: "800"
  },
  vehicleBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    marginBottom: 14
  },
  vehicleModel: {
    fontSize: 15,
    fontWeight: "800"
  },
  vehicleSub: {
    fontSize: 12,
    marginTop: 2
  },
  notesBox: {
    padding: 12,
    borderRadius: 12,
    marginBottom: 16
  },
  notesLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    marginBottom: 4
  },
  notesText: {
    fontSize: 13,
    lineHeight: 18
  },
  tableHeading: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
    marginBottom: 8
  },
  itemsTable: {
    marginBottom: 16
  },
  tableRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1
  },
  itemName: {
    fontSize: 13.5,
    fontWeight: "700"
  },
  itemCode: {
    fontSize: 11,
    marginTop: 2
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: "800"
  },
  totalsArea: {
    borderTopWidth: 1,
    paddingTop: 14,
    gap: 6
  },
  totLine: {
    flexDirection: "row",
    justifyContent: "space-between"
  },
  totLabel: {
    fontSize: 13
  },
  totVal: {
    fontSize: 13,
    fontWeight: "700"
  },
  grandLine: {
    borderTopWidth: 2,
    paddingTop: 10,
    marginTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  grandLabel: {
    fontSize: 16,
    fontWeight: "900"
  },
  grandVal: {
    fontSize: 22,
    fontWeight: "900"
  },
  directActionsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 20
  },
  commBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10
  },
  commBtnText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontWeight: "800"
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "800"
  },
  cardSub: {
    fontSize: 12,
    marginTop: 2
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
    marginBottom: 6
  },
  presetRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap"
  },
  presetDateBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1
  },
  presetDateText: {
    fontSize: 12,
    fontWeight: "700"
  },
  dateInputBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1
  },
  dateInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14
  },
  followUpArea: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: "top"
  },
  statusButtonGroup: {
    gap: 10,
    marginTop: 6
  },
  statusActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1
  },
  statusActionBtnText: {
    fontSize: 13.5,
    fontWeight: "700"
  },
  notFoundBox: {
    alignItems: "center",
    justifyContent: "center",
    padding: 40
  },
  notFoundTitle: {
    fontSize: 18,
    fontWeight: "800",
    marginTop: 12,
    marginBottom: 20
  },
  backBtn: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10
  },
  backBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800"
  },
  reviewAccThumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
    marginRight: 10,
    backgroundColor: "#0F172A"
  }
});
