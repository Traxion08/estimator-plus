import { useEffect, useState } from "react";
import { router } from "expo-router";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppUser, loadSession } from "../data/store";
import { JobCard, loadJobCards, saveJobCard } from "../data/jobCards";
import { useTheme } from "../lib/Theme";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { BottomBar } from "../lib/BottomBar";
import { LoadingScreen } from "../lib/LoadingScreen";
import { customAlert } from "../lib/CustomAlert";
import { playClickSound } from "../lib/feedback";

export default function QCDashboard() {
  const { colors } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();

  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [cards, setCards] = useState<JobCard[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const refresh = async (session?: AppUser | null) => {
    const active = session ?? user;
    const cList = await loadJobCards();
    const isScoped =
      Boolean(active?.branchId) &&
      active?.role !== "hod" &&
      active?.role !== "super_admin";
    setCards(
      isScoped
        ? cList.filter((c) => String(c.branchId || "") === String(active?.branchId))
        : cList
    );
  };

  useEffect(() => {
    loadSession().then(async (s) => {
      if (!s) {
        router.replace("/login");
        return;
      }
      const allowed =
        s.role === "qc" ||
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

  const totalWorkOrders = cards.length;
  const completedCount = cards.filter((c) => c.status === "billed").length;
  const pendingBillingCount = cards.filter((c) => c.status === "pending_billing").length;

  const selected = cards.find((c) => c.id === selectedId) || null;

  const toggleItemInstalled = async (card: JobCard, idx: number) => {
    if (card.status !== "open") return;
    playClickSound();
    const now = new Date().toISOString();
    const nextItems = card.items.map((it, i) =>
      i === idx
        ? {
            ...it,
            installed: !it.installed,
            installedAt: !it.installed ? now : undefined,
            installedBy: !it.installed ? user?.name || "QC" : undefined,
          }
        : it
    );
    const updated: JobCard = { ...card, items: nextItems };
    await saveJobCard(updated);
    setCards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const finalizeInstallation = async (card: JobCard) => {
    const allDone = card.items.length === 0 || card.items.every((i) => i.installed);
    if (!allDone) {
      customAlert("Pending Items", "Please mark all items as installed before finalizing.", undefined, "warning");
      return;
    }
    playClickSound();
    const updated: JobCard = {
      ...card,
      status: "pending_billing",
      finalizedAt: new Date().toISOString(),
      finalizedBy: user?.name || "QC Inspector",
    };
    await saveJobCard(updated);
    setCards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    customAlert(
      "Installation Finalized",
      `Job Card ${card.id} sent to Store In-Charge for billing.`,
      undefined,
      "success"
    );
  };

  if (loading) return <LoadingScreen message="Loading QC Work Orders..." />;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar user={user} title="QC Dashboard" showBack scrollY={scrollY} />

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
        {/* 3 QC KPI Cards */}
        <View style={styles.kpiRow}>
          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.kpiLabel, { color: colors.muted }]}>TOTAL WORK ORDERS</Text>
            <Text style={[styles.kpiValue, { color: colors.ink }]}>{totalWorkOrders}</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.kpiLabel, { color: colors.muted }]}>COMPLETED</Text>
            <Text style={[styles.kpiValue, { color: "#10B981" }]}>{completedCount}</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.kpiLabel, { color: colors.muted }]}>PENDING FOR BILLING</Text>
            <Text style={[styles.kpiValue, { color: "#F59E0B" }]}>{pendingBillingCount}</Text>
          </View>
        </View>

        {/* Job Cards List */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.ink }]}>Job Cards</Text>
          {cards.length === 0 ? (
            <Text style={{ color: colors.muted, fontSize: 13, paddingVertical: 12 }}>
              No job cards yet. Sales Executives can create one from any quotation in Enquiries.
            </Text>
          ) : (
            <View style={{ gap: 10 }}>
              {cards.map((c) => {
                const doneCount = c.items.filter((i) => i.installed).length;
                const badgeColor =
                  c.status === "billed"
                    ? "#10B981"
                    : c.status === "pending_billing"
                    ? "#F59E0B"
                    : colors.primary;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => setSelectedId(selectedId === c.id ? null : c.id)}
                    style={[
                      styles.jobRow,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: selectedId === c.id ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={{ fontSize: 14, fontWeight: "800", color: colors.ink }}>
                        {c.customerName} &bull; {c.id}
                      </Text>
                      <Text style={{ fontSize: 11.5, color: colors.muted }}>
                        {c.vehicleName} &bull; {c.branchName} &bull; {doneCount}/{c.items.length} installed
                      </Text>
                    </View>
                    <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: `${badgeColor}22` }}>
                      <Text style={{ fontSize: 10, fontWeight: "800", color: badgeColor, textTransform: "uppercase" }}>
                        {c.status.replace("_", " ")}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* Selected Job Card Checklist */}
        {selected && (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>
              Checklist &mdash; {selected.id} ({selected.customerName})
            </Text>
            <View style={{ gap: 8 }}>
              {selected.items.map((item, idx) => (
                <Pressable
                  key={`${item.accessoryId}-${idx}`}
                  onPress={() => toggleItemInstalled(selected, idx)}
                  style={[
                    styles.checkRow,
                    {
                      backgroundColor: item.installed ? "rgba(16,185,129,0.1)" : colors.surfaceSubtle,
                      borderColor: item.installed ? "#10B981" : colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name={item.installed ? "checkbox" : "square-outline"}
                    size={22}
                    color={item.installed ? "#10B981" : colors.muted}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13.5, fontWeight: "700", color: colors.ink }}>
                      {item.accessoryName} (Qty: {item.quantity})
                    </Text>
                    {item.installedAt && (
                      <Text style={{ fontSize: 11, color: "#10B981" }}>
                        Finished {new Date(item.installedAt).toLocaleString("en-IN")} by {item.installedBy || "QC"}
                      </Text>
                    )}
                  </View>
                </Pressable>
              ))}
            </View>

            {selected.finalizedAt && (
              <Text style={{ fontSize: 12, color: "#10B981", fontWeight: "700" }}>
                Installation finalized {new Date(selected.finalizedAt).toLocaleString("en-IN")} by {selected.finalizedBy}
              </Text>
            )}

            {selected.status === "open" && (
              <Pressable
                onPress={() => finalizeInstallation(selected)}
                style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons name="checkmark-done-circle-outline" size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Finalize Installation &amp; Send to Store In-Charge</Text>
              </Pressable>
            )}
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
  kpiRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  kpiCard: { flexGrow: 1, minWidth: 120, borderRadius: 16, borderWidth: 1, padding: 16 },
  kpiLabel: { fontSize: 10, fontWeight: "800", letterSpacing: 0.5 },
  kpiValue: { fontSize: 26, fontWeight: "900", marginTop: 4 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 12 },
  sectionTitle: { fontSize: 15.5, fontWeight: "800" },
  jobRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
});
