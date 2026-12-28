import { useEffect, useState } from "react";
import { router } from "expo-router";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppUser, loadEnquiries, loadSession, loadStock, saveEnquiry, saveStock } from "../data/store";
import { generateId, loadAssets, recordTransaction } from "../data/stockManagement";
import { JobCard, loadJobCards, saveJobCard } from "../data/jobCards";
import { useTheme } from "../lib/Theme";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { BottomBar } from "../lib/BottomBar";
import { LoadingScreen } from "../lib/LoadingScreen";
import { customAlert } from "../lib/CustomAlert";
import { playClickSound } from "../lib/feedback";

export default function StoreInChargeDashboard() {
  const { colors } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();

  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [cards, setCards] = useState<JobCard[]>([]);
  const [stockUnits, setStockUnits] = useState(0);
  const [billInputs, setBillInputs] = useState<Record<string, string>>({});
  const [vinInputs, setVinInputs] = useState<Record<string, string>>({});

  const refresh = async (session?: AppUser | null) => {
    const active = session ?? user;
    const [cList, sList] = await Promise.all([loadJobCards(), loadStock()]);
    const isScoped =
      Boolean(active?.branchId) &&
      active?.role !== "hod" &&
      active?.role !== "super_admin";
    const scopedCards = isScoped
      ? cList.filter(
          (c) =>
            String(c.branchId || "") === String(active?.branchId)
        )
      : cList;
    setCards(scopedCards);
    setStockUnits(sList.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0));
  };

  useEffect(() => {
    loadSession().then(async (s) => {
      if (!s) {
        router.replace("/login");
        return;
      }
      const allowed =
        s.role === "store_incharge" ||
        s.role === "manager" ||
        s.role === "admin" ||
        s.role === "hod" ||
        s.role === "super_admin";
      if (!allowed) {
        router.replace("/");
        return;
      }
      setUser(s);
      await refresh(s);
      setLoading(false);
    });
  }, []);

  const pendingBilling = cards.filter((c) => c.status === "pending_billing");
  const billedCards = cards.filter((c) => c.status === "billed");

  const handleBillAndDeduct = async (card: JobCard) => {
    const billNo = (billInputs[card.id] || "").trim();
    const vinNo = (vinInputs[card.id] || "").trim().toUpperCase();
    if (!billNo) {
      customAlert("Bill Number Required", "Please enter the bill number before submitting.", undefined, "warning");
      return;
    }
    if (!vinNo) {
      customAlert("VIN Number Required", "Please enter the VIN number of the billed vehicle before closing this work order.", undefined, "warning");
      return;
    }

    playClickSound();
    const now = new Date().toISOString();
    const dateOnly = now.slice(0, 10);

    // Deduct installed quantities from stock_records AND matching assets
    const allAssets = await loadAssets().catch(() => []);
    for (const item of card.items) {
      const qty = Math.max(1, Number(item.quantity) || 1);
      await saveStock({
        id: `JC-OUT-${card.id}-${String(item.accessoryId)}-${Math.random().toString(36).slice(2, 5)}`,
        accessoryId: item.accessoryId,
        accessoryName: item.accessoryName,
        quantity: -qty,
        supplier: `Billed (${card.customerName})`,
        receivedAt: dateOnly,
        reference: billNo,
        notes: `Store In-Charge billed Job Card ${card.id} • Bill #${billNo} by ${user?.name || "Store In-Charge"}`,
      });
      const matchedAsset = allAssets.find(
        (a) =>
          (item.code && a.code.toLowerCase() === item.code.toLowerCase()) ||
          a.name.toLowerCase() === item.accessoryName.toLowerCase()
      );
      if (matchedAsset) {
        await recordTransaction({
          id: generateId("tx"),
          assetId: matchedAsset.id,
          type: "OUT",
          quantity: qty,
          reference: billNo,
          notes: `Job Card ${card.id} billed by ${user?.name || "Store In-Charge"}`,
          performedBy: user?.name || "Store In-Charge",
          performedAt: now,
        }).catch(() => {});
      }
    }

    // Mark linked enquiry as billed
    try {
      const enquiries = await loadEnquiries();
      const linked = enquiries.find((e) => String(e.id) === String(card.enquiryId));
      if (linked) {
        await saveEnquiry({
          ...linked,
          status: "billed",
          followUpNotes: `${linked.followUpNotes ? `${linked.followUpNotes}\n` : ""}Billed via Store In-Charge (Job Card ${card.id} • Bill #${billNo}) on ${dateOnly}.`,
        });
      }
    } catch {}

    const updated: JobCard = {
      ...card,
      status: "billed",
      billNumber: billNo,
      billedAt: now,
      billedBy: user?.name || "Store In-Charge",
    };
    await saveJobCard(updated);
    setCards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    customAlert(
      "Billed & Stock Deducted",
      `Bill #${billNo} saved for ${card.customerName}. Stock deducted for ${card.items.length} item(s).`,
      undefined,
      "success"
    );
  };

  if (loading) return <LoadingScreen message="Loading Store In-Charge..." />;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar user={user} title="Store In-Charge" showBack scrollY={scrollY} />

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.content,
          !isDesktop && { paddingTop: headerSpacer, paddingBottom: 108 },
          isDesktop && styles.desktopContent,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, gap: 4 }]}>
          <Text style={{ fontSize: 11, fontWeight: "700", letterSpacing: 0.8, color: colors.primary, textTransform: "uppercase" }}>
            Store In-Charge Dashboard
          </Text>
          <Text style={{ fontSize: 22, fontWeight: "800", color: colors.ink }}>
            Welcome, {user?.name || "Store In-Charge"}
          </Text>
          <Text style={{ fontSize: 12.5, color: colors.muted }}>
            Manage stock, review finalized work orders, and complete billing with VIN verification.
          </Text>
        </View>

        <View style={styles.kpiRow}>
          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.kpiLabel, { color: colors.muted }]}>STOCK UNITS</Text>
            <Text style={[styles.kpiValue, { color: colors.primary }]}>{stockUnits}</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.kpiLabel, { color: colors.muted }]}>WORK ORDERS</Text>
            <Text style={[styles.kpiValue, { color: colors.ink }]}>{cards.length}</Text>
          </View>
        </View>
        <View style={styles.kpiRow}>
          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.kpiLabel, { color: colors.muted }]}>PENDING FOR BILLING</Text>
            <Text style={[styles.kpiValue, { color: "#F59E0B" }]}>{pendingBilling.length}</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.kpiLabel, { color: colors.muted }]}>BILLED &amp; DEDUCTED</Text>
            <Text style={[styles.kpiValue, { color: "#10B981" }]}>{billedCards.length}</Text>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>Quick Access</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Pressable
              onPress={() => {
                playClickSound();
                router.push("/admin-assets");
              }}
              style={[styles.orderCard, { flex: 1, minWidth: 110, backgroundColor: colors.surfaceSubtle, borderColor: colors.border, alignItems: "center", flexDirection: "row", gap: 8 }]}
            >
              <Ionicons name="cube-outline" size={18} color={colors.primary} />
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.ink }}>Stock &amp; Assets</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                playClickSound();
                router.push("/parts-edit");
              }}
              style={[styles.orderCard, { flex: 1, minWidth: 110, backgroundColor: colors.surfaceSubtle, borderColor: colors.border, alignItems: "center", flexDirection: "row", gap: 8 }]}
            >
              <Ionicons name="create-outline" size={18} color="#F59E0B" />
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.ink }}>Parts Edits</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                playClickSound();
                router.push("/notifications");
              }}
              style={[styles.orderCard, { flex: 1, minWidth: 110, backgroundColor: colors.surfaceSubtle, borderColor: colors.border, alignItems: "center", flexDirection: "row", gap: 8 }]}
            >
              <Ionicons name="notifications-outline" size={18} color="#10B981" />
              <Text style={{ fontSize: 13, fontWeight: "700", color: colors.ink }}>Alerts</Text>
            </Pressable>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>
            QC Work Order Progress
          </Text>
          {cards.filter((c) => c.status === "open" || c.status === "in_progress").length === 0 ? (
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              No active work orders currently in QC.
            </Text>
          ) : (
            cards
              .filter((c) => c.status === "open" || c.status === "in_progress")
              .map((card) => {
                const totalItems = Math.max(1, card.items.length);
                const doneItems = card.items.filter((it: any) => Boolean(it.done || it.completedAt)).length;
                const pct = card.items.length === 0 ? 0 : Math.round((doneItems / totalItems) * 100);
                return (
                  <View
                    key={`qc-prog-${card.id}`}
                    style={[styles.orderCard, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                  >
                    <Text style={{ fontSize: 14, fontWeight: "800", color: colors.ink }}>
                      {card.customerName} &bull; {card.id}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.muted }}>
                      {card.vehicleName} &bull; {doneItems}/{card.items.length} done ({pct}%)
                    </Text>
                    <View style={{ height: 8, borderRadius: 999, backgroundColor: colors.surface, overflow: "hidden", marginTop: 4 }}>
                      <View style={{ height: "100%", width: `${pct}%`, backgroundColor: pct === 100 ? "#10B981" : colors.primary, borderRadius: 999 }} />
                    </View>
                  </View>
                );
              })
          )}
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>
            Finalized Work Orders &mdash; Pending Billing
          </Text>
          {pendingBilling.length === 0 ? (
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              No work orders awaiting billing.
            </Text>
          ) : (
            pendingBilling.map((card) => (
              <View
                key={card.id}
                style={[styles.orderCard, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
              >
                <Text style={{ fontSize: 14, fontWeight: "800", color: colors.ink }}>
                  {card.customerName} &bull; {card.id}
                </Text>
                <Text style={{ fontSize: 12, color: colors.muted }}>
                  {card.vehicleName} &bull; {card.branchName} &bull; {card.items.length} item(s)
                </Text>
                {card.finalizedAt && (
                  <Text style={{ fontSize: 11, color: "#10B981" }}>
                    QC finalized {new Date(card.finalizedAt).toLocaleString("en-IN")} by {card.finalizedBy}
                  </Text>
                )}
                {card.items.length > 0 && (
                  <View style={{ marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.border, gap: 3 }}>
                    {card.items.map((it, idx) => (
                      <Text key={`${card.id}-it-${idx}`} style={{ fontSize: 12, color: colors.inkSecondary }}>
                        • {it.accessoryName} &times; {Math.max(1, Number(it.quantity) || 1)}
                      </Text>
                    ))}
                  </View>
                )}
                {Boolean(card.enquiryId) && (
                  <Pressable
                    onPress={() => {
                      playClickSound();
                      router.push(`/enquiry-review?id=${encodeURIComponent(card.enquiryId)}`);
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      paddingVertical: 8,
                      paddingHorizontal: 12,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: colors.border,
                      backgroundColor: colors.surface,
                      marginTop: 6,
                    }}
                  >
                    <Ionicons name="document-text-outline" size={15} color={colors.primary} />
                    <Text style={{ fontSize: 12.5, fontWeight: "700", color: colors.primary }}>
                      View Full Quotation &amp; Bill Details
                    </Text>
                  </Pressable>
                )}
                <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        flex: 1,
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        color: colors.ink,
                        marginBottom: 8,
                      },
                    ]}
                    placeholder="Enter VIN Number (required)..."
                    placeholderTextColor={colors.muted}
                    autoCapitalize="characters"
                    value={vinInputs[card.id] || ""}
                    onChangeText={(v) => setVinInputs((p) => ({ ...p, [card.id]: v }))}
                  />
                </View>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TextInput
                    style={[
                      styles.input,
                      {
                        flex: 1,
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        color: colors.ink,
                      },
                    ]}
                    placeholder="Enter Bill Number..."
                    placeholderTextColor={colors.muted}
                    value={billInputs[card.id] || ""}
                    onChangeText={(v) => setBillInputs((p) => ({ ...p, [card.id]: v }))}
                  />
                  <Pressable
                    onPress={() => handleBillAndDeduct(card)}
                    style={[styles.submitBtn, { backgroundColor: colors.primary }]}
                  >
                    <Ionicons name="checkmark-done" size={16} color="#FFFFFF" />
                    <Text style={styles.submitText}>Submit &amp; Deduct</Text>
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </View>

        {billedCards.length > 0 && (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>Billed History</Text>
            {billedCards.map((card) => (
              <View
                key={card.id}
                style={[styles.orderCard, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
              >
                <Text style={{ fontSize: 13.5, fontWeight: "800", color: colors.ink }}>
                  {card.customerName} &bull; Bill #{card.billNumber}
                </Text>
                <Text style={{ fontSize: 11.5, color: colors.muted }}>
                  {card.id} &bull; {card.vehicleName} &bull; {card.branchName}
                </Text>
                {card.billedAt && (
                  <Text style={{ fontSize: 11, color: "#10B981" }}>
                    Billed {new Date(card.billedAt).toLocaleString("en-IN")} by {card.billedBy}
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}
      </Animated.ScrollView>

      <BottomBar user={user} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 80 },
  desktopContent: { maxWidth: 1000, width: "100%", alignSelf: "center", padding: 24 },
  kpiRow: { flexDirection: "row", gap: 10 },
  kpiCard: { flex: 1, borderRadius: 16, borderWidth: 1, padding: 16 },
  kpiLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 0.5 },
  kpiValue: { fontSize: 26, fontWeight: "900", marginTop: 4 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 12 },
  sectionTitle: { fontSize: 15.5, fontWeight: "800" },
  orderCard: { borderRadius: 12, borderWidth: 1, padding: 12, gap: 4 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    ...Platform.select({ web: { outlineStyle: "none" as any } }),
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    borderRadius: 10,
    justifyContent: "center",
  },
  submitText: { color: "#FFFFFF", fontWeight: "800", fontSize: 12.5 },
});
