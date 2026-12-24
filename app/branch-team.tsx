import { useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  AppUser,
  Branch,
  CustomerEnquiry,
  loadBranches,
  loadEnquiries,
  loadSession,
  loadUsers,
} from "../data/store";
import { TeamTask, loadTeamTasks } from "../data/teamHub";
import { useTheme } from "../lib/Theme";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { BottomBar } from "../lib/BottomBar";
import { LoadingScreen } from "../lib/LoadingScreen";
import { formatINR } from "../lib/QuotationPdf";

export default function BranchTeamHierarchy() {
  const { colors } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();

  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [enquiries, setEnquiries] = useState<CustomerEnquiry[]>([]);
  const [tasks, setTasks] = useState<TeamTask[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("all");

  useEffect(() => {
    loadSession().then(async (session) => {
      if (!session) {
        router.replace("/login");
        return;
      }
      const allowed =
        session.role === "manager" ||
        session.role === "admin" ||
        session.role === "hod" ||
        session.role === "super_admin";
      if (!allowed) {
        router.replace("/");
        return;
      }
      setUser(session);
      const [b, u, e, t] = await Promise.all([
        loadBranches(),
        loadUsers(),
        loadEnquiries(),
        loadTeamTasks(),
      ]);
      setBranches(b);
      setUsers(u);
      setEnquiries(e);
      setTasks(t);
      if ((session.role === "manager" || session.role === "admin") && session.branchId) {
        setSelectedBranchId(session.branchId);
      }
      setLoading(false);
    });
  }, []);

  const isHoDOrAdmin = user?.role === "hod" || user?.role === "super_admin";

  const visibleBranches = useMemo(() => {
    if (isHoDOrAdmin) {
      return selectedBranchId === "all"
        ? branches
        : branches.filter((b) => b.id === selectedBranchId);
    }
    return user?.branchId
      ? branches.filter((b) => b.id === user.branchId)
      : branches;
  }, [branches, isHoDOrAdmin, selectedBranchId, user?.branchId]);

  const getEmployeeStats = (emp: AppUser) => {
    const empEnq = enquiries.filter(
      (e) =>
        String(e.assignedToUserId || "") === String(emp.id) ||
        String(e.createdByUserId || "") === String(emp.id)
    );
    const billed = empEnq.filter(
      (e) => e.status === "billed" || e.status === "closed"
    );
    const salesVal = billed.reduce((sum, e) => sum + (Number(e.total) || 0), 0);
    const empTasks = tasks.filter((t) => String(t.assignedToId) === String(emp.id));
    const doneTasks = empTasks.filter((t) => t.status === "done").length;
    return {
      enquiries: empEnq.length,
      billed: billed.length,
      salesVal,
      tasksTotal: empTasks.length,
      tasksDone: doneTasks,
    };
  };

  if (loading) return <LoadingScreen message="Loading Branch Hierarchy..." />;

  const managers = users.filter((u) => u.role === "manager" || u.role === "admin");

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar
        user={user}
        title={isHoDOrAdmin ? "Hierarchy & Branch Stats" : "My Branch & Team"}
        showBack
        scrollY={scrollY}
      />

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
          <Text style={[styles.title, { color: colors.ink }]}>
            {isHoDOrAdmin
              ? "HoD → Managers → Branches → Teams"
              : "Branch Team & Performance"}
          </Text>
          <Text style={[styles.sub, { color: colors.muted }]}>
            {isHoDOrAdmin
              ? `${managers.length} Manager(s) • ${branches.length} Branches • ${users.length} Staff`
              : "Roles, assigned employees, enquiries, tasks, and billings under your branch."}
          </Text>

          {isHoDOrAdmin && (
            <View style={styles.chipRow}>
              <Pressable
                onPress={() => setSelectedBranchId("all")}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selectedBranchId === "all" ? colors.primary : colors.surfaceSubtle,
                    borderColor: selectedBranchId === "all" ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={{ fontSize: 12, fontWeight: "700", color: selectedBranchId === "all" ? "#FFFFFF" : colors.ink }}>
                  All Branches
                </Text>
              </Pressable>
              {branches.map((b) => {
                const active = selectedBranchId === b.id;
                return (
                  <Pressable
                    key={b.id}
                    onPress={() => setSelectedBranchId(b.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.primary : colors.surfaceSubtle,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "700", color: active ? "#FFFFFF" : colors.ink }}>
                      {b.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {visibleBranches.map((branch) => {
          const branchManagers = users.filter(
            (u) =>
              (u.role === "manager" || u.role === "admin") &&
              u.branchId === branch.id
          );
          const teamMembers = users.filter(
            (u) =>
              u.branchId === branch.id &&
              u.role !== "super_admin" &&
              u.role !== "hod"
          );
          const branchEnq = enquiries.filter(
            (e) =>
              (e.branchName || "").toLowerCase() === branch.name.toLowerCase()
          );
          const branchBilled = branchEnq.filter(
            (e) => e.status === "billed" || e.status === "closed"
          );
          const branchVal = branchBilled.reduce(
            (sum, e) => sum + (Number(e.total) || 0),
            0
          );

          return (
            <View
              key={branch.id}
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <View style={styles.branchHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.branchName, { color: colors.ink }]}>
                    {branch.name}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.muted }}>
                    {branch.city} &bull; Manager(s):{" "}
                    {branchManagers.length > 0
                      ? branchManagers.map((m) => m.name).join(", ")
                      : "Unassigned"}
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={{ fontSize: 15, fontWeight: "900", color: colors.primary }}>
                    {formatINR(branchVal)}
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.muted }}>
                    {branchEnq.length} enq &bull; {branchBilled.length} billed
                  </Text>
                </View>
              </View>

              <View style={{ gap: 8, marginTop: 4 }}>
                {teamMembers.length === 0 ? (
                  <Text style={{ fontSize: 12.5, color: colors.muted }}>
                    No employees assigned to this branch yet.
                  </Text>
                ) : (
                  teamMembers.map((emp) => {
                    const st = getEmployeeStats(emp);
                    return (
                      <View
                        key={emp.id}
                        style={[
                          styles.empRow,
                          {
                            backgroundColor: colors.surfaceSubtle,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={{ fontSize: 13.5, fontWeight: "800", color: colors.ink }}>
                            {emp.name}
                          </Text>
                          <Text style={{ fontSize: 11, color: colors.muted, textTransform: "capitalize" }}>
                            {emp.role.replace(/_/g, " ")} &bull; {emp.email}
                          </Text>
                        </View>
                        <View style={styles.statsPillRow}>
                          <View style={styles.statMini}>
                            <Text style={[styles.statNum, { color: colors.ink }]}>{st.enquiries}</Text>
                            <Text style={[styles.statLbl, { color: colors.muted }]}>Enq</Text>
                          </View>
                          <View style={styles.statMini}>
                            <Text style={[styles.statNum, { color: "#10B981" }]}>{st.billed}</Text>
                            <Text style={[styles.statLbl, { color: colors.muted }]}>Billed</Text>
                          </View>
                          <View style={styles.statMini}>
                            <Text style={[styles.statNum, { color: "#F59E0B" }]}>
                              {st.tasksDone}/{st.tasksTotal}
                            </Text>
                            <Text style={[styles.statLbl, { color: colors.muted }]}>Tasks</Text>
                          </View>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            </View>
          );
        })}
      </Animated.ScrollView>

      <BottomBar user={user} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 80 },
  desktopContent: { maxWidth: 1000, width: "100%", alignSelf: "center", padding: 24 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
  title: { fontSize: 17, fontWeight: "800" },
  sub: { fontSize: 12.5 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  chip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  branchHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#334155",
  },
  branchName: { fontSize: 15.5, fontWeight: "800" },
  empRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  statsPillRow: { flexDirection: "row", gap: 12 },
  statMini: { alignItems: "center", minWidth: 38 },
  statNum: { fontSize: 13.5, fontWeight: "900" },
  statLbl: { fontSize: 10, fontWeight: "700" },
});
