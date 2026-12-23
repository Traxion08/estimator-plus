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
import { attachBrandTag, deleteAsset, loadAssets, saveAsset } from "../data/stockManagement";
import {
  PartsEditRequest,
  loadPartsEditRequests,
  reviewPartsEditRequest,
} from "../data/partsEditRequests";
import { useTheme } from "../lib/Theme";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { BottomBar } from "../lib/BottomBar";
import { LoadingScreen } from "../lib/LoadingScreen";
import { customAlert } from "../lib/CustomAlert";
import { playClickSound } from "../lib/feedback";

const STATUS_STYLE = {
  pending: { label: "Pending", color: "#F59E0B" },
  approved: { label: "Approved", color: "#10B981" },
  rejected: { label: "Rejected", color: "#EF4444" },
};

export default function PartsEditModule() {
  const { colors } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();

  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<PartsEditRequest[]>([]);
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");

  const canApprove =
    user?.role === "hod" ||
    user?.role === "super_admin" ||
    user?.role === "manager";

  const refresh = async () => {
    setRequests(await loadPartsEditRequests());
  };

  useEffect(() => {
    loadSession().then(async (session) => {
      if (!session) {
        router.replace("/login");
        return;
      }
      setUser(session);
      await refresh();
      setLoading(false);
    });
  }, []);

  const handleDecision = async (
    req: PartsEditRequest,
    decision: "approved" | "rejected"
  ) => {
    if (!canApprove) {
      customAlert("Restricted", "Only the HoD or Super Admin can approve or reject part edits.", undefined, "warning");
      return;
    }
    playClickSound();
    const updated = await reviewPartsEditRequest(
      req,
      decision,
      user?.name || "HoD"
    );

    // When approved, reflect the edited data (or deletion) onto the live product in Assets
    if (decision === "approved" && req.partId) {
      try {
        const field = req.fieldChanged.toLowerCase();
        if (field.includes("delete")) {
          await deleteAsset(req.partId);
        } else {
          const allAssets = await loadAssets();
          const target = allAssets.find((a) => String(a.id) === String(req.partId));
          if (target) {
            const next = { ...target };
            const parsedNum = Number(req.newValue);
            if (field.includes("price") && !Number.isNaN(parsedNum)) next.unitPrice = parsedNum;
            else if ((field.includes("qty") || field.includes("quantity")) && !Number.isNaN(parsedNum)) next.quantity = parsedNum;
            else if (field.includes("gst") && !Number.isNaN(parsedNum)) next.gstPercent = parsedNum;
            else if (field.includes("part description") || field.includes("name")) next.name = req.newValue;
            else if (field.includes("description")) next.description = req.newValue;
            else if (field.includes("number") || field.includes("code")) next.code = req.newValue;
            else if (field.includes("brand")) {
              next.brand = req.newValue;
              next.description = attachBrandTag(next.description, req.newValue);
            } else if (field.includes("category")) next.category = req.newValue;
            else if (field.includes("segment")) next.segment = req.newValue;
            await saveAsset(next);
          }
        }
      } catch {}
    }

    setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    customAlert(
      decision === "approved" ? "Edit Approved & Applied" : "Edit Rejected",
      decision === "approved"
        ? `${req.partDescription} (${req.partNumber}) updated on the live product.`
        : `${req.partDescription} (${req.partNumber}) edit request rejected.`,
      undefined,
      decision === "approved" ? "success" : "info"
    );
  };

  const visible = requests.filter((r) => filter === "all" || r.status === filter);

  if (loading) return <LoadingScreen message="Loading Parts Edit Approvals..." />;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar user={user} title="Parts Edit Approvals" showBack scrollY={scrollY} />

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
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.ink }]}>Parts Edit Module (HoD)</Text>
          <Text style={[styles.sub, { color: colors.muted }]}>
            Review price and part detail edits submitted by staff. Approval &amp; rejection is restricted to HoD / Super Admin.
          </Text>

          <View style={styles.filterRow}>
            {(["all", "pending", "approved", "rejected"] as const).map((f) => {
              const active = filter === f;
              return (
                <Pressable
                  key={f}
                  onPress={() => setFilter(f)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primary : colors.surfaceSubtle,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: "700", color: active ? "#FFFFFF" : colors.ink, textTransform: "capitalize" }}>
                    {f}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {visible.length === 0 ? (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, alignItems: "center" }]}>
            <Ionicons name="checkmark-done-circle-outline" size={32} color={colors.muted} />
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              No {filter === "all" ? "" : `${filter} `}part edit requests right now.
            </Text>
          </View>
        ) : (
          visible.map((req) => {
            const st = STATUS_STYLE[req.status];
            return (
              <View
                key={req.id}
                style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.partName, { color: colors.ink }]}>
                      {req.partDescription}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.muted }}>
                      Part Number: {req.partNumber} &bull; Field: {req.fieldChanged}
                    </Text>
                  </View>
                  <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: `${st.color}22` }}>
                    <Text style={{ fontSize: 10.5, fontWeight: "800", color: st.color, textTransform: "uppercase" }}>
                      {st.label}
                    </Text>
                  </View>
                </View>

                <View style={[styles.diffBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                  <Text style={{ fontSize: 12, color: colors.muted }}>
                    From: <Text style={{ fontWeight: "700", color: colors.ink }}>{req.oldValue}</Text>
                  </Text>
                  <Ionicons name="arrow-forward" size={14} color={colors.muted} />
                  <Text style={{ fontSize: 12, color: colors.muted }}>
                    To: <Text style={{ fontWeight: "800", color: colors.primary }}>{req.newValue}</Text>
                  </Text>
                </View>

                <Text style={{ fontSize: 11.5, color: colors.muted }}>
                  Requested by: <Text style={{ fontWeight: "700", color: colors.ink }}>{req.requestedByName}</Text> ({req.requestedByRole.replace(/_/g, " ")})
                  {req.reviewedByName ? ` • Reviewed by ${req.reviewedByName}` : ""}
                </Text>

                {canApprove && req.status === "pending" && (
                  <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
                    <Pressable
                      onPress={() => handleDecision(req, "approved")}
                      style={[styles.decisionBtn, { backgroundColor: "#10B981", flex: 1 }]}
                    >
                      <Ionicons name="checkmark-circle-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.decisionText}>Approve</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleDecision(req, "rejected")}
                      style={[styles.decisionBtn, { backgroundColor: "#EF4444", flex: 1 }]}
                    >
                      <Ionicons name="close-circle-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.decisionText}>Reject</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })
        )}
      </Animated.ScrollView>

      <BottomBar user={user} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 80 },
  desktopContent: { maxWidth: 960, width: "100%", alignSelf: "center", padding: 24 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 10 },
  title: { fontSize: 16.5, fontWeight: "800" },
  sub: { fontSize: 12.5 },
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 10 },
  partName: { fontSize: 14.5, fontWeight: "800" },
  diffBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    flexWrap: "wrap",
  },
  decisionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  decisionText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
});
