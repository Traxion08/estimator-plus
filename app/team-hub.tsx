import { useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  AppUser,
  Branch,
  loadBranches,
  loadSession,
  loadUsers,
} from "../data/store";
import {
  TaskPriority,
  TaskStatus,
  TeamMessage,
  TeamTask,
  deleteTeamMessage,
  deleteTeamTask,
  loadReadNotificationIds,
  loadTeamMessages,
  loadTeamTasks,
  markAllNotificationsRead,
  markNotificationRead,
  sendTeamMessage,
  updateTeamTaskStatus,
  saveTeamTask,
} from "../data/teamHub";
import { useTheme } from "../lib/Theme";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { BottomBar } from "../lib/BottomBar";
import { LoadingScreen } from "../lib/LoadingScreen";
import { customAlert } from "../lib/CustomAlert";

type HubTab = "broadcasts" | "tasks" | "notifications";

const PRIORITY_COLORS: Record<TaskPriority, string> = {
  low: "#64748B",
  medium: "#F59E0B",
  high: "#EF4444",
};

const STATUS_META: Record<TaskStatus, { label: string; color: string }> = {
  pending: { label: "Pending", color: "#F59E0B" },
  in_progress: { label: "In Progress", color: "#3B82F6" },
  done: { label: "Completed", color: "#10B981" },
};

export default function TeamHub() {
  const { colors } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();

  const [user, setUser] = useState<AppUser | null>(null);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [messages, setMessages] = useState<TeamMessage[]>([]);
  const [tasks, setTasks] = useState<TeamTask[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<HubTab>("broadcasts");

  // Broadcast compose state
  const [msgTitle, setMsgTitle] = useState("");
  const [msgBody, setMsgBody] = useState("");
  const [msgAudience, setMsgAudience] = useState("all");
  const [msgUrgent, setMsgUrgent] = useState(false);

  // Task assign state
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [taskPriority, setTaskPriority] = useState<TaskPriority>("medium");

  const canBroadcast =
    user?.role === "super_admin" ||
    user?.role === "hod" ||
    user?.role === "manager" ||
    user?.role === "admin";

  const canAssignTasks =
    user?.role === "super_admin" ||
    user?.role === "hod" ||
    user?.role === "manager" ||
    user?.role === "admin";

  const loadAll = async (activeUser: AppUser | null) => {
    const [uList, bList, mList, tList] = await Promise.all([
      loadUsers(),
      loadBranches(),
      loadTeamMessages(),
      loadTeamTasks(),
    ]);
    setUsers(uList);
    setBranches(bList);
    setMessages(mList);
    setTasks(tList);
    if (activeUser) {
      setReadIds(await loadReadNotificationIds(activeUser.id));
    }
    if (!assigneeId && uList.length > 0) {
      const firstExec = uList.find((u) => u.role === "sales_executive") || uList[0];
      setAssigneeId(firstExec.id);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadSession().then((session) => {
      if (!session) {
        router.replace("/login");
        return;
      }
      setUser(session);
      loadAll(session);
    });
  }, []);

  const visibleMessages = useMemo(() => {
    if (!user) return [];
    return messages.filter((m) => {
      if (
        user.role === "super_admin" ||
        user.role === "hod" ||
        m.senderId === user.id ||
        m.audience === "all"
      ) {
        return true;
      }
      if (m.audience === "sales_executive" && user.role === "sales_executive") return true;
      if (m.audience === "manager" && (user.role === "manager" || user.role === "admin")) return true;
      if (m.audience.startsWith("branch:")) {
        const targetBranch = m.audience.replace("branch:", "");
        const myBranch = branches.find((b) => b.id === user.branchId)?.name || "";
        return myBranch === targetBranch;
      }
      return false;
    });
  }, [messages, user, branches]);

  const visibleTasks = useMemo(() => {
    if (!user) return [];
    if (
      user.role === "super_admin" ||
      user.role === "hod" ||
      user.role === "manager" ||
      user.role === "admin"
    ) {
      return tasks;
    }
    return tasks.filter(
      (t) => t.assignedToId === user.id || t.assignedById === user.id
    );
  }, [tasks, user]);

  const notifications = useMemo(() => {
    const items: {
      id: string;
      kind: "broadcast" | "task";
      title: string;
      body: string;
      meta: string;
      createdAt: string;
      urgent?: boolean;
    }[] = [];

    visibleMessages.forEach((m) => {
      items.push({
        id: `msg:${m.id}`,
        kind: "broadcast",
        title: m.title,
        body: m.body,
        meta: `${m.senderName} (${m.senderRole.replace(/_/g, " ")})`,
        createdAt: m.createdAt,
        urgent: m.priority === "urgent",
      });
    });

    visibleTasks.forEach((t) => {
      items.push({
        id: `task:${t.id}`,
        kind: "task",
        title: `Task: ${t.title}`,
        body: t.description || `Assigned to ${t.assignedToName}`,
        meta: `By ${t.assignedByName} → ${t.assignedToName}${t.dueDate ? ` • Due ${t.dueDate}` : ""}`,
        createdAt: t.updatedAt || t.createdAt,
        urgent: t.priority === "high",
      });
    });

    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [visibleMessages, visibleTasks]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readIds.includes(n.id)).length,
    [notifications, readIds]
  );

  const handleSendBroadcast = async () => {
    if (!user) return;
    if (!msgTitle.trim() || !msgBody.trim()) {
      customAlert("Message Required", "Enter both a subject and message body.", undefined, "warning");
      return;
    }
    const newMsg: TeamMessage = {
      id: `MSG-${Date.now().toString().slice(-6)}`,
      title: msgTitle.trim(),
      body: msgBody.trim(),
      audience: msgAudience,
      senderId: user.id,
      senderName: user.name || "HoD",
      senderRole: user.role,
      priority: msgUrgent ? "urgent" : "normal",
      createdAt: new Date().toISOString(),
    };
    await sendTeamMessage(newMsg);
    setMessages((prev) => [newMsg, ...prev]);
    setMsgTitle("");
    setMsgBody("");
    setMsgUrgent(false);
    customAlert("Broadcast Sent", "Your message has been delivered to the team feed.", undefined, "success");
  };

  const handleAssignTask = async () => {
    if (!user) return;
    if (!taskTitle.trim() || !assigneeId) {
      customAlert("Task Details Required", "Enter a task title and select an assignee.", undefined, "warning");
      return;
    }
    const target = users.find((u) => u.id === assigneeId);
    const branchName = branches.find((b) => b.id === target?.branchId)?.name;
    const now = new Date().toISOString();
    const newTask: TeamTask = {
      id: `TSK-${Date.now().toString().slice(-6)}`,
      title: taskTitle.trim(),
      description: taskDesc.trim(),
      assignedToId: assigneeId,
      assignedToName: target?.name || "Team Member",
      assignedById: user.id,
      assignedByName: user.name || "Manager",
      assignedByRole: user.role,
      branchName,
      priority: taskPriority,
      status: "pending",
      dueDate: taskDue.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    };
    await saveTeamTask(newTask);
    setTasks((prev) => [newTask, ...prev]);
    setTaskTitle("");
    setTaskDesc("");
    setTaskDue("");
    customAlert(
      "Task Assigned",
      `Assigned "${newTask.title}" to ${newTask.assignedToName}.`,
      undefined,
      "success"
    );
  };

  const handleCycleStatus = async (task: TeamTask, next: TaskStatus) => {
    const updated = await updateTeamTaskStatus(task, next);
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleMarkRead = async (notifId: string) => {
    if (!user) return;
    setReadIds(await markNotificationRead(user.id, notifId));
  };

  const handleDeleteMessage = async (id: string) => {
    await deleteTeamMessage(id);
    setMessages((prev) => prev.filter((m) => m.id !== id));
  };

  const handleDeleteTask = async (id: string) => {
    await deleteTeamTask(id);
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleMarkAllRead = async () => {
    if (!user) return;
    setReadIds(
      await markAllNotificationsRead(
        user.id,
        notifications.map((n) => n.id)
      )
    );
  };

  if (loading) {
    return <LoadingScreen message="Loading Team Hub..." />;
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar user={user} title="Tasks & Broadcasts" showBack scrollY={scrollY} />

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.scrollContent,
          !isDesktop && { paddingTop: headerSpacer, paddingBottom: 108 },
          isDesktop && styles.desktopContent,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Tab Bar */}
        <View style={[styles.tabsRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {[
            { key: "broadcasts" as HubTab, label: "Broadcasts", icon: "megaphone-outline" as const },
            { key: "tasks" as HubTab, label: "Tasks", icon: "checkbox-outline" as const },
            {
              key: "notifications" as HubTab,
              label: unreadCount > 0 ? `Alerts (${unreadCount})` : "Alerts",
              icon: "notifications-outline" as const,
            },
          ].map((t) => {
            const active = tab === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => setTab(t.key)}
                style={[
                  styles.tabBtn,
                  active && { backgroundColor: colors.primary },
                ]}
              >
                <Ionicons
                  name={t.icon}
                  size={16}
                  color={active ? "#FFFFFF" : colors.muted}
                />
                <Text style={[styles.tabText, { color: active ? "#FFFFFF" : colors.muted }]}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* BROADCASTS TAB */}
        {tab === "broadcasts" && (
          <View style={{ gap: 16 }}>
            {canBroadcast && (
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.cardTitle, { color: colors.ink }]}>Send Broadcast Message</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="Subject (e.g. Monthly target reminder)"
                  placeholderTextColor={colors.muted}
                  value={msgTitle}
                  onChangeText={setMsgTitle}
                />
                <TextInput
                  style={[styles.input, styles.textArea, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="Write your announcement for the team..."
                  placeholderTextColor={colors.muted}
                  multiline
                  numberOfLines={3}
                  value={msgBody}
                  onChangeText={setMsgBody}
                />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                  {[
                    { val: "all", label: "All Team" },
                    { val: "sales_executive", label: "Sales Executives" },
                    { val: "manager", label: "Managers" },
                    ...branches.map((b) => ({ val: `branch:${b.name}`, label: b.name })),
                  ].map((opt) => {
                    const active = msgAudience === opt.val;
                    return (
                      <Pressable
                        key={opt.val}
                        onPress={() => setMsgAudience(opt.val)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? colors.primary : colors.surfaceSubtle,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 12, fontWeight: "700", color: active ? "#FFFFFF" : colors.ink }}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <View style={styles.composeFooter}>
                  <Pressable
                    onPress={() => setMsgUrgent((v) => !v)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: msgUrgent ? "rgba(239,68,68,0.15)" : colors.surfaceSubtle,
                        borderColor: msgUrgent ? "#EF4444" : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "700", color: msgUrgent ? "#EF4444" : colors.muted }}>
                      {msgUrgent ? "● Urgent Alert" : "Mark Urgent"}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={handleSendBroadcast}
                    style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
                  >
                    <Ionicons name="send" size={15} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Send Broadcast</Text>
                  </Pressable>
                </View>
              </View>
            )}

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.cardTitle, { color: colors.ink }]}>Team Announcements</Text>
              {visibleMessages.length === 0 ? (
                <Text style={[styles.emptyText, { color: colors.muted }]}>
                  No broadcast messages yet.
                </Text>
              ) : (
                <View style={{ gap: 10 }}>
                  {visibleMessages.map((m) => (
                    <View
                      key={m.id}
                      style={[
                        styles.itemRow,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          borderColor: m.priority === "urgent" ? "#EF4444" : colors.border,
                        },
                      ]}
                    >
                      <View style={styles.itemHeader}>
                        <Text style={[styles.itemTitle, { color: colors.ink }]}>{m.title}</Text>
                        {m.priority === "urgent" && (
                          <Text style={styles.urgentBadge}>URGENT</Text>
                        )}
                        {(canBroadcast || m.senderId === user?.id) && (
                          <Pressable
                            onPress={() => handleDeleteMessage(m.id)}
                            accessibilityLabel="Delete broadcast"
                            style={{ padding: 4 }}
                          >
                            <Ionicons name="trash-outline" size={16} color={colors.muted} />
                          </Pressable>
                        )}
                      </View>
                      <Text style={{ fontSize: 13, color: colors.inkSecondary }}>{m.body}</Text>
                      <Text style={{ fontSize: 11, color: colors.muted }}>
                        {m.senderName} ({m.senderRole.replace(/_/g, " ")}) • To:{" "}
                        {m.audience.replace("branch:", "")} •{" "}
                        {new Date(m.createdAt).toLocaleDateString("en-IN")}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>
        )}

        {/* TASKS TAB */}
        {tab === "tasks" && (
          <View style={{ gap: 16 }}>
            {canAssignTasks && (
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[styles.cardTitle, { color: colors.ink }]}>Assign New Task</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="Task title (e.g. Follow up with XUV 700 buyer)"
                  placeholderTextColor={colors.muted}
                  value={taskTitle}
                  onChangeText={setTaskTitle}
                />
                <TextInput
                  style={[styles.input, styles.textArea, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="Details / instructions..."
                  placeholderTextColor={colors.muted}
                  multiline
                  numberOfLines={2}
                  value={taskDesc}
                  onChangeText={setTaskDesc}
                />
                <Text style={[styles.fieldLabel, { color: colors.muted }]}>ASSIGN TO</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                  {users.map((u) => {
                    const active = assigneeId === u.id;
                    return (
                      <Pressable
                        key={u.id}
                        onPress={() => setAssigneeId(u.id)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? colors.primary : colors.surfaceSubtle,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 12, fontWeight: "700", color: active ? "#FFFFFF" : colors.ink }}>
                          {u.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <View style={styles.rowGap}>
                  <TextInput
                    style={[styles.input, { flex: 1, backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="Due date (YYYY-MM-DD)"
                    placeholderTextColor={colors.muted}
                    value={taskDue}
                    onChangeText={setTaskDue}
                  />
                </View>
                <View style={styles.composeFooter}>
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    {(["low", "medium", "high"] as TaskPriority[]).map((p) => {
                      const active = taskPriority === p;
                      return (
                        <Pressable
                          key={p}
                          onPress={() => setTaskPriority(p)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? `${PRIORITY_COLORS[p]}22` : colors.surfaceSubtle,
                              borderColor: active ? PRIORITY_COLORS[p] : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 11.5,
                              fontWeight: "700",
                              color: active ? PRIORITY_COLORS[p] : colors.muted,
                              textTransform: "uppercase",
                            }}
                          >
                            {p}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Pressable
                    onPress={handleAssignTask}
                    style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
                  >
                    <Ionicons name="add-circle-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Assign Task</Text>
                  </Pressable>
                </View>
              </View>
            )}

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.cardTitle, { color: colors.ink }]}>Assigned Tasks</Text>
              {visibleTasks.length === 0 ? (
                <Text style={[styles.emptyText, { color: colors.muted }]}>
                  No tasks assigned yet.
                </Text>
              ) : (
                <View style={{ gap: 10 }}>
                  {visibleTasks.map((t) => {
                    const stMeta = STATUS_META[t.status];
                    return (
                      <View
                        key={t.id}
                        style={[styles.itemRow, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                      >
                        <View style={styles.itemHeader}>
                          <Text style={[styles.itemTitle, { color: colors.ink }]}>{t.title}</Text>
                          <Text style={[styles.priorityPill, { color: PRIORITY_COLORS[t.priority], borderColor: PRIORITY_COLORS[t.priority] }]}>
                            {t.priority.toUpperCase()}
                          </Text>
                          {(canAssignTasks || t.assignedById === user?.id) && (
                            <Pressable
                              onPress={() => handleDeleteTask(t.id)}
                              accessibilityLabel="Delete task"
                              style={{ padding: 4 }}
                            >
                              <Ionicons name="trash-outline" size={16} color={colors.muted} />
                            </Pressable>
                          )}
                        </View>
                        {!!t.description && (
                          <Text style={{ fontSize: 12.5, color: colors.inkSecondary }}>{t.description}</Text>
                        )}
                        <Text style={{ fontSize: 11, color: colors.muted }}>
                          To: {t.assignedToName} • By: {t.assignedByName}
                          {t.dueDate ? ` • Due ${t.dueDate}` : ""}
                        </Text>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
                          {(["pending", "in_progress", "done"] as TaskStatus[]).map((s) => {
                            const active = t.status === s;
                            return (
                              <Pressable
                                key={s}
                                onPress={() => handleCycleStatus(t, s)}
                                style={[
                                  styles.statusBtn,
                                  {
                                    backgroundColor: active ? `${STATUS_META[s].color}22` : "transparent",
                                    borderColor: active ? STATUS_META[s].color : colors.border,
                                  },
                                ]}
                              >
                                <Text style={{ fontSize: 11, fontWeight: "700", color: active ? STATUS_META[s].color : colors.muted }}>
                                  {STATUS_META[s].label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                        <Text style={{ fontSize: 10, color: stMeta.color, fontWeight: "700" }}>
                          Status: {stMeta.label}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </View>
        )}

        {/* NOTIFICATIONS TAB */}
        {tab === "notifications" && (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={[styles.cardTitle, { color: colors.ink }]}>Notifications</Text>
              {unreadCount > 0 && (
                <Pressable onPress={handleMarkAllRead}>
                  <Text style={{ fontSize: 12, fontWeight: "700", color: colors.primary }}>
                    Mark All Read
                  </Text>
                </Pressable>
              )}
            </View>
            {notifications.length === 0 ? (
              <Text style={[styles.emptyText, { color: colors.muted }]}>
                You&apos;re all caught up!
              </Text>
            ) : (
              <View style={{ gap: 10 }}>
                {notifications.map((n) => {
                  const isRead = readIds.includes(n.id);
                  return (
                    <Pressable
                      key={n.id}
                      onPress={() => handleMarkRead(n.id)}
                      style={[
                        styles.itemRow,
                        {
                          backgroundColor: isRead ? colors.surfaceSubtle : colors.softPrimary,
                          borderColor: isRead ? colors.border : colors.primary,
                        },
                      ]}
                    >
                      <View style={styles.itemHeader}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
                          <Ionicons
                            name={n.kind === "broadcast" ? "megaphone-outline" : "checkbox-outline"}
                            size={16}
                            color={n.urgent ? "#EF4444" : colors.primary}
                          />
                          <Text style={[styles.itemTitle, { color: colors.ink }]} numberOfLines={1}>
                            {n.title}
                          </Text>
                        </View>
                        {!isRead && <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />}
                      </View>
                      <Text style={{ fontSize: 12.5, color: colors.inkSecondary }}>{n.body}</Text>
                      <Text style={{ fontSize: 11, color: colors.muted }}>
                        {n.meta} • {new Date(n.createdAt).toLocaleString("en-IN")}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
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
  scrollContent: { padding: 16, gap: 16, paddingBottom: 80 },
  desktopContent: { maxWidth: 1000, width: "100%", alignSelf: "center", padding: 24 },
  tabsRow: {
    flexDirection: "row",
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  tabText: { fontSize: 12.5, fontWeight: "700" },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  cardTitle: { fontSize: 16, fontWeight: "800" },
  fieldLabel: { fontSize: 10.5, fontWeight: "800", letterSpacing: 0.6 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    ...Platform.select({
      web: { outlineStyle: "none" as any },
    }),
  },
  textArea: { minHeight: 72, textAlignVertical: "top" },
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  rowGap: { flexDirection: "row", gap: 10 },
  composeFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    paddingRight: 64,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  primaryBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "800" },
  itemRow: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  itemHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  itemTitle: { fontSize: 14, fontWeight: "800", flex: 1 },
  urgentBadge: {
    fontSize: 10,
    fontWeight: "800",
    color: "#EF4444",
    backgroundColor: "rgba(239,68,68,0.15)",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  priorityPill: {
    fontSize: 10,
    fontWeight: "800",
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  statusBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  unreadDot: { width: 8, height: 8, borderRadius: 4 },
  emptyText: { fontSize: 13, textAlign: "center", paddingVertical: 18 },
});
