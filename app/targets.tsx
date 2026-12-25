import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  AppUser,
  Branch,
  loadBranches,
  loadEnquiries,
  loadSession,
  loadUsers,
} from "../data/store";
import {
  formatMonthLabel,
  getCurrentMonthKey,
  hasShownCongrats,
  loadTargets,
  markCongratsShown,
  SalesTarget,
  saveTarget,
} from "../data/targets";
import { useTheme } from "../lib/Theme";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { BottomBar } from "../lib/BottomBar";
import { customAlert } from "../lib/CustomAlert";

const formatINR = (amount: number) =>
  `₹${Math.round(Number(amount) || 0).toLocaleString("en-IN")}`;

function isBilledEnquiry(enq: any): boolean {
  const s = String(enq.status || "").toLowerCase();
  return s === "billed" || s === "closed" || Boolean((enq as any).billNumber || (enq as any).bill_number);
}

function getEnquiryMonth(enq: any): string {
  const raw = enq.updatedAt || enq.createdAt || "";
  if (raw.length >= 7) return raw.slice(0, 7);
  return getCurrentMonthKey();
}

export default function TargetsScreen() {
  const { colors } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();

  const [user, setUser] = useState<AppUser | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [enquiries, setEnquiries] = useState<any[]>([]);
  const [targets, setTargets] = useState<SalesTarget[]>([]);
  const [month, setMonth] = useState(getCurrentMonthKey());
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [congratsModal, setCongratsModal] = useState<{
    visible: boolean;
    achieved: number;
    target: number;
    label: string;
  }>({ visible: false, achieved: 0, target: 0, label: "" });

  const isHoDOrAdmin = user?.role === "hod" || user?.role === "super_admin";
  const isManager = user?.role === "manager" || user?.role === "admin";

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const session = await loadSession();
      if (!session) {
        router.replace("/login");
        return;
      }
      setUser(session);

      const [bList, uList, eList, tList] = await Promise.all([
        loadBranches(),
        loadUsers(),
        loadEnquiries(),
        loadTargets(month),
      ]);
      setBranches(bList);
      setUsers(uList);
      setEnquiries(eList);
      setTargets(tList);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Filter billed enquiries for the selected month
  const billedThisMonth = useMemo(
    () => enquiries.filter((e) => isBilledEnquiry(e) && getEnquiryMonth(e) === month),
    [enquiries, month]
  );

  // Compute branch totals
  const branchSales = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of billedThisMonth) {
      const amount = Number(e.total) || 0;
      const idKey = e.branchId ? String(e.branchId) : "";
      const nameKey = e.branchName ? String(e.branchName) : "";
      if (idKey) map[idKey] = (map[idKey] || 0) + amount;
      if (nameKey && nameKey !== idKey) map[nameKey] = (map[nameKey] || 0) + amount;
      if (!idKey && !nameKey) map["unassigned"] = (map["unassigned"] || 0) + amount;
    }
    return map;
  }, [billedThisMonth]);

  // Compute executive totals
  const execSales = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of billedThisMonth) {
      const execKey = String(
        e.assignedToUserId ||
          e.createdByUserId ||
          (e as any).createdById ||
          (e as any).assignedToId ||
          (e as any).salesExecutive ||
          e.createdBy ||
          ""
      );
      if (execKey) {
        map[execKey] = (map[execKey] || 0) + (Number(e.total) || 0);
      }
    }
    return map;
  }, [billedThisMonth]);

  const getBranchTarget = (branch: Branch) =>
    targets.find((t) => t.scope === "branch" && String(t.branchId) === String(branch.id));

  const getExecTarget = (exec: AppUser) =>
    targets.find((t) => t.scope === "executive" && String(t.userId) === String(exec.id));

  // Show Congratulations popup when logged-in user achieves their target
  useEffect(() => {
    if (!user || loading) return;
    const check = async () => {
      if (await hasShownCongrats(user.id, month)) return;
      if (user.role === "sales_executive") {
        const t = getExecTarget(user);
        const achieved = execSales[user.id] || execSales[user.name] || execSales[user.email] || 0;
        if (t && t.targetAmount > 0 && achieved >= t.targetAmount) {
          await markCongratsShown(user.id, month);
          setCongratsModal({
            visible: true,
            achieved,
            target: t.targetAmount,
            label: `your ${formatMonthLabel(month)} sales target`,
          });
        }
      } else if (isManager && user.branchId) {
        const b = branches.find((br) => String(br.id) === String(user.branchId));
        if (!b) return;
        const t = getBranchTarget(b);
        const achieved = branchSales[String(b.id)] || branchSales[b.name] || 0;
        if (t && t.targetAmount > 0 && achieved >= t.targetAmount) {
          await markCongratsShown(user.id, month);
          setCongratsModal({
            visible: true,
            achieved,
            target: t.targetAmount,
            label: `${b.name}'s ${formatMonthLabel(month)} target`,
          });
        }
      }
    };
    check();
  }, [user, loading, month, targets, branchSales, execSales, branches]);

  const handleSaveBranchTarget = async (branch: Branch) => {
    const key = `branch_${branch.id}`;
    const rawVal = drafts[key] ?? String(getBranchTarget(branch)?.targetAmount ?? "");
    const amount = Number(rawVal.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(amount) || amount < 0) {
      customAlert("Invalid Amount", "Please enter a valid target amount in ₹.");
      return;
    }
    setSavingKey(key);
    try {
      await saveTarget({
        month,
        scope: "branch",
        branchId: String(branch.id),
        branchName: branch.name,
        targetAmount: amount,
        updatedBy: user?.name || "HoD",
      });
      setTargets(await loadTargets(month));
      customAlert("Target Saved", `${branch.name} target set to ${formatINR(amount)} for ${formatMonthLabel(month)}.`);
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveExecTarget = async (exec: AppUser) => {
    const key = `exec_${exec.id}`;
    const rawVal = drafts[key] ?? String(getExecTarget(exec)?.targetAmount ?? "");
    const amount = Number(rawVal.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(amount) || amount < 0) {
      customAlert("Invalid Amount", "Please enter a valid target amount in ₹.");
      return;
    }
    setSavingKey(key);
    try {
      await saveTarget({
        month,
        scope: "executive",
        branchId: exec.branchId ? String(exec.branchId) : undefined,
        userId: String(exec.id),
        userName: exec.name,
        targetAmount: amount,
        updatedBy: user?.name || "Manager",
      });
      setTargets(await loadTargets(month));
      customAlert("Target Saved", `${exec.name}'s target set to ${formatINR(amount)} for ${formatMonthLabel(month)}.`);
    } finally {
      setSavingKey(null);
    }
  };

  const visibleBranches = useMemo(() => {
    if (isHoDOrAdmin) return branches;
    if (isManager && user?.branchId) {
      return branches.filter((b) => String(b.id) === String(user.branchId));
    }
    return [];
  }, [branches, isHoDOrAdmin, isManager, user]);

  const visibleExecutives = useMemo(() => {
    const execs = users.filter((u) => u.role === "sales_executive");
    if (isHoDOrAdmin) return execs;
    if (isManager && user?.branchId) {
      return execs.filter((u) => String(u.branchId) === String(user.branchId));
    }
    return user?.role === "sales_executive" ? [user] : [];
  }, [users, isHoDOrAdmin, isManager, user]);

  const missedBranches = useMemo(
    () =>
      visibleBranches.filter((b) => {
        const t = getBranchTarget(b);
        if (!t || t.targetAmount <= 0) return false;
        const achieved = branchSales[String(b.id)] || branchSales[b.name] || 0;
        return achieved < t.targetAmount;
      }),
    [visibleBranches, targets, branchSales]
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Navbar title="Monthly Targets" user={user} scrollY={scrollY} />

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          isDesktop
            ? { maxWidth: 1000, width: "100%", alignSelf: "center", paddingTop: 20, paddingBottom: 40, paddingHorizontal: 24 }
            : { paddingTop: headerSpacer + 12 }
        ]}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {/* Header */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.heading, { color: colors.ink }]}>
                Sales Targets • {formatMonthLabel(month)}
              </Text>
              <Text style={[styles.sub, { color: colors.muted }]}>
                Progress updates automatically as enquiries are fully billed and marked.
              </Text>
            </View>
            <View style={[styles.pill, { backgroundColor: colors.primary + "22" }]}>
              <Text style={[styles.pillText, { color: colors.primary }]}>
                {billedThisMonth.length} Billed
              </Text>
            </View>
          </View>
        </View>

        {/* HoD End-of-Month Missed Target Alert Banner */}
        {isHoDOrAdmin && missedBranches.length > 0 && (
          <View style={[styles.alertBanner, { borderColor: "#F59E0B66", backgroundColor: "#F59E0B14" }]}>
            <Ionicons name="notifications-outline" size={20} color="#F59E0B" />
            <View style={{ flex: 1 }}>
              <Text style={[styles.alertTitle, { color: "#F59E0B" }]}>
                {missedBranches.length} branch{missedBranches.length > 1 ? "es" : ""} below target
              </Text>
              <Text style={[styles.alertDesc, { color: colors.inkSecondary }]}>
                Pending: {missedBranches.map((b) => b.name).join(", ")}
              </Text>
            </View>
          </View>
        )}

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : (
          <>
            {/* Branch Targets Section (HoD & Manager) */}
            {visibleBranches.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: colors.muted }]}>
                  LOCATION / BRANCH TARGETS
                </Text>
                {visibleBranches.map((b) => {
                  const t = getBranchTarget(b);
                  const targetAmt = t?.targetAmount || 0;
                  const achieved = branchSales[String(b.id)] || branchSales[b.name] || 0;
                  const pct = targetAmt > 0 ? Math.min(100, Math.round((achieved / targetAmt) * 100)) : 0;
                  const hit = targetAmt > 0 && achieved >= targetAmt;
                  const draftKey = `branch_${b.id}`;
                  return (
                    <View
                      key={b.id}
                      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    >
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.itemTitle, { color: colors.ink }]}>{b.name}</Text>
                          <Text style={[styles.sub, { color: colors.muted }]}>
                            {formatINR(achieved)} achieved of {formatINR(targetAmt)} ({pct}%)
                          </Text>
                        </View>
                        {hit && (
                          <View style={[styles.hitBadge, { backgroundColor: "#10B98122" }]}>
                            <Ionicons name="checkmark-circle" size={14} color="#10B981" />
                            <Text style={{ color: "#10B981", fontSize: 11, fontWeight: "700" }}>
                              Achieved
                            </Text>
                          </View>
                        )}
                      </View>

                      <View style={[styles.progressTrack, { backgroundColor: colors.surfaceSubtle }]}>
                        <View
                          style={[
                            styles.progressFill,
                            { width: `${pct}%`, backgroundColor: hit ? "#10B981" : colors.primary },
                          ]}
                        />
                      </View>

                      {isHoDOrAdmin && (
                        <View style={styles.editRow}>
                          <TextInput
                            value={drafts[draftKey] ?? (targetAmt > 0 ? String(targetAmt) : "")}
                            onChangeText={(txt) => setDrafts((p) => ({ ...p, [draftKey]: txt }))}
                            keyboardType="numeric"
                            placeholder="Set branch target (₹)"
                            placeholderTextColor={colors.muted}
                            style={[
                              styles.input,
                              { color: colors.ink, borderColor: colors.border, backgroundColor: colors.background },
                            ]}
                          />
                          <Pressable
                            onPress={() => handleSaveBranchTarget(b)}
                            disabled={savingKey === draftKey}
                            style={[styles.saveBtn, { backgroundColor: colors.primary }]}
                          >
                            <Text style={styles.saveBtnText}>
                              {savingKey === draftKey ? "..." : "Save"}
                            </Text>
                          </Pressable>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            )}

            {/* Executive Targets Section */}
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: colors.muted }]}>
                EXECUTIVE TARGETS
              </Text>
              {visibleExecutives.length === 0 ? (
                <Text style={[styles.sub, { color: colors.muted }]}>
                  No sales executives found for your branch.
                </Text>
              ) : (
                visibleExecutives.map((exec) => {
                  const t = getExecTarget(exec);
                  const targetAmt = t?.targetAmount || 0;
                  const achieved =
                    execSales[exec.id] || execSales[exec.name] || execSales[exec.email] || 0;
                  const pct = targetAmt > 0 ? Math.min(100, Math.round((achieved / targetAmt) * 100)) : 0;
                  const hit = targetAmt > 0 && achieved >= targetAmt;
                  const draftKey = `exec_${exec.id}`;
                  return (
                    <View
                      key={exec.id}
                      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    >
                      <View style={styles.rowBetween}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.itemTitle, { color: colors.ink }]}>{exec.name}</Text>
                          <Text style={[styles.sub, { color: colors.muted }]}>
                            {formatINR(achieved)} achieved of {formatINR(targetAmt)} ({pct}%)
                          </Text>
                        </View>
                        {hit && (
                          <View style={[styles.hitBadge, { backgroundColor: "#10B98122" }]}>
                            <Ionicons name="trophy" size={14} color="#10B981" />
                            <Text style={{ color: "#10B981", fontSize: 11, fontWeight: "700" }}>
                              Hit!
                            </Text>
                          </View>
                        )}
                      </View>

                      <View style={[styles.progressTrack, { backgroundColor: colors.surfaceSubtle }]}>
                        <View
                          style={[
                            styles.progressFill,
                            { width: `${pct}%`, backgroundColor: hit ? "#10B981" : colors.primary },
                          ]}
                        />
                      </View>

                      {(isManager || isHoDOrAdmin) && (
                        <View style={styles.editRow}>
                          <TextInput
                            value={drafts[draftKey] ?? (targetAmt > 0 ? String(targetAmt) : "")}
                            onChangeText={(txt) => setDrafts((p) => ({ ...p, [draftKey]: txt }))}
                            keyboardType="numeric"
                            placeholder="Assign target (₹)"
                            placeholderTextColor={colors.muted}
                            style={[
                              styles.input,
                              { color: colors.ink, borderColor: colors.border, backgroundColor: colors.background },
                            ]}
                          />
                          <Pressable
                            onPress={() => handleSaveExecTarget(exec)}
                            disabled={savingKey === draftKey}
                            style={[styles.saveBtn, { backgroundColor: colors.primary }]}
                          >
                            <Text style={styles.saveBtnText}>
                              {savingKey === draftKey ? "..." : "Assign"}
                            </Text>
                          </Pressable>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* Congratulations Popup */}
      <Modal
        visible={congratsModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setCongratsModal((p) => ({ ...p, visible: false }))}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="trophy" size={48} color="#10B981" />
            <Text style={[styles.modalTitle, { color: colors.ink }]}>Congratulations!</Text>
            <Text style={[styles.modalDesc, { color: colors.inkSecondary }]}>
              You achieved {congratsModal.label} with {formatINR(congratsModal.achieved)} in billed
              sales (target: {formatINR(congratsModal.target)}).
            </Text>
            <Pressable
              onPress={() => setCongratsModal((p) => ({ ...p, visible: false }))}
              style={[styles.saveBtn, { backgroundColor: colors.primary, paddingHorizontal: 28, marginTop: 8 }]}
            >
              <Text style={styles.saveBtnText}>Awesome!</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <BottomBar user={user} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 110, gap: 12 },
  section: { gap: 10, marginTop: 6 },
  sectionLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 0.8 },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 10 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  heading: { fontSize: 17, fontWeight: "800" },
  itemTitle: { fontSize: 15, fontWeight: "700" },
  sub: { fontSize: 12, marginTop: 2 },
  pill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  pillText: { fontSize: 12, fontWeight: "700" },
  alertBanner: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: 12, padding: 12 },
  alertTitle: { fontSize: 13, fontWeight: "700" },
  alertDesc: { fontSize: 12, marginTop: 2 },
  hitBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  progressTrack: { height: 8, borderRadius: 999, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999 },
  editRow: { flexDirection: "row", gap: 8, marginTop: 2 },
  input: { flex: 1, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13 },
  saveBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  saveBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.65)", alignItems: "center", justifyContent: "center", padding: 24 },
  modalCard: { width: "100%", maxWidth: 360, borderWidth: 1, borderRadius: 18, padding: 24, alignItems: "center", gap: 10 },
  modalTitle: { fontSize: 22, fontWeight: "800" },
  modalDesc: { fontSize: 14, textAlign: "center", lineHeight: 20 },
});
