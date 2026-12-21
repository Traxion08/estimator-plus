import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../lib/supabase";

export type TeamMessage = {
  id: string;
  title: string;
  body: string;
  audience: string; // 'all' | 'sales_executive' | 'manager' | 'branch:<name>'
  senderId: string;
  senderName: string;
  senderRole: string;
  branchName?: string;
  priority: "normal" | "urgent";
  createdAt: string;
};

export type TaskPriority = "low" | "medium" | "high";
export type TaskStatus = "pending" | "in_progress" | "done";

export type TeamTask = {
  id: string;
  title: string;
  description: string;
  assignedToId: string;
  assignedToName: string;
  assignedById: string;
  assignedByName: string;
  assignedByRole: string;
  branchName?: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate?: string;
  createdAt: string;
  updatedAt: string;
};

const MSG_STORAGE_KEY = "autobahn_team_messages_v1";
const TASK_STORAGE_KEY = "autobahn_team_tasks_v1";
const READ_STORAGE_PREFIX = "autobahn_read_notifs_v1_";

async function readLocal<T>(key: string): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocal<T>(key: string, items: T[]): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(items));
  } catch {}
}

export async function loadTeamMessages(): Promise<TeamMessage[]> {
  try {
    const { data, error } = await supabase
      .from("team_messages")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      const mapped: TeamMessage[] = data.map((r: any) => ({
        id: String(r.id),
        title: String(r.title || ""),
        body: String(r.body || ""),
        audience: String(r.audience || "all"),
        senderId: String(r.sender_id || ""),
        senderName: String(r.sender_name || "Staff"),
        senderRole: String(r.sender_role || "hod"),
        branchName: r.branch_name || undefined,
        priority: r.priority === "urgent" ? "urgent" : "normal",
        createdAt: r.created_at || new Date().toISOString(),
      }));
      await writeLocal(MSG_STORAGE_KEY, mapped);
      return mapped;
    }
  } catch {}
  return readLocal<TeamMessage>(MSG_STORAGE_KEY);
}

export async function sendTeamMessage(msg: TeamMessage): Promise<void> {
  const existing = await readLocal<TeamMessage>(MSG_STORAGE_KEY);
  const updated = [msg, ...existing.filter((m) => m.id !== msg.id)];
  await writeLocal(MSG_STORAGE_KEY, updated);

  try {
    await supabase.from("team_messages").upsert({
      id: msg.id,
      title: msg.title,
      body: msg.body,
      audience: msg.audience,
      sender_id: msg.senderId,
      sender_name: msg.senderName,
      sender_role: msg.senderRole,
      branch_name: msg.branchName || null,
      priority: msg.priority,
      created_at: msg.createdAt,
    });
  } catch {}
}

export async function loadTeamTasks(): Promise<TeamTask[]> {
  try {
    const { data, error } = await supabase
      .from("team_tasks")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      const mapped: TeamTask[] = data.map((r: any) => ({
        id: String(r.id),
        title: String(r.title || ""),
        description: String(r.description || ""),
        assignedToId: String(r.assigned_to_id || ""),
        assignedToName: String(r.assigned_to_name || "Staff"),
        assignedById: String(r.assigned_by_id || ""),
        assignedByName: String(r.assigned_by_name || "Manager"),
        assignedByRole: String(r.assigned_by_role || "manager"),
        branchName: r.branch_name || undefined,
        priority:
          r.priority === "high" || r.priority === "low" ? r.priority : "medium",
        status:
          r.status === "done" || r.status === "in_progress"
            ? r.status
            : "pending",
        dueDate: r.due_date || undefined,
        createdAt: r.created_at || new Date().toISOString(),
        updatedAt: r.updated_at || r.created_at || new Date().toISOString(),
      }));
      await writeLocal(TASK_STORAGE_KEY, mapped);
      return mapped;
    }
  } catch {}
  return readLocal<TeamTask>(TASK_STORAGE_KEY);
}

export async function saveTeamTask(task: TeamTask): Promise<void> {
  const existing = await readLocal<TeamTask>(TASK_STORAGE_KEY);
  const updated = [task, ...existing.filter((t) => t.id !== task.id)];
  await writeLocal(TASK_STORAGE_KEY, updated);

  try {
    await supabase.from("team_tasks").upsert({
      id: task.id,
      title: task.title,
      description: task.description,
      assigned_to_id: task.assignedToId,
      assigned_to_name: task.assignedToName,
      assigned_by_id: task.assignedById,
      assigned_by_name: task.assignedByName,
      assigned_by_role: task.assignedByRole,
      branch_name: task.branchName || null,
      priority: task.priority,
      status: task.status,
      due_date: task.dueDate || null,
      created_at: task.createdAt,
      updated_at: task.updatedAt,
    });
  } catch {}
}

export async function updateTeamTaskStatus(
  task: TeamTask,
  status: TaskStatus
): Promise<TeamTask> {
  const next: TeamTask = {
    ...task,
    status,
    updatedAt: new Date().toISOString(),
  };
  await saveTeamTask(next);
  return next;
}

export async function loadReadNotificationIds(userId: string): Promise<string[]> {
  return readLocal<string>(`${READ_STORAGE_PREFIX}${userId}`);
}

export async function markNotificationRead(
  userId: string,
  notifId: string
): Promise<string[]> {
  const current = await loadReadNotificationIds(userId);
  if (current.includes(notifId)) return current;
  const next = [...current, notifId];
  await writeLocal(`${READ_STORAGE_PREFIX}${userId}`, next);
  return next;
}

export async function markAllNotificationsRead(
  userId: string,
  notifIds: string[]
): Promise<string[]> {
  const current = await loadReadNotificationIds(userId);
  const next = Array.from(new Set([...current, ...notifIds]));
  await writeLocal(`${READ_STORAGE_PREFIX}${userId}`, next);
  return next;
}

export async function deleteTeamMessage(id: string): Promise<void> {
  const existing = await readLocal<TeamMessage>(MSG_STORAGE_KEY);
  await writeLocal(
    MSG_STORAGE_KEY,
    existing.filter((m) => m.id !== id)
  );
  try {
    await supabase.from("team_messages").delete().eq("id", id);
  } catch {}
}

export async function deleteTeamTask(id: string): Promise<void> {
  const existing = await readLocal<TeamTask>(TASK_STORAGE_KEY);
  await writeLocal(
    TASK_STORAGE_KEY,
    existing.filter((t) => t.id !== id)
  );
  try {
    await supabase.from("team_tasks").delete().eq("id", id);
  } catch {}
}
