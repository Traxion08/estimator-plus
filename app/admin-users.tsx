import { useEffect, useState } from "react";
import { router } from "expo-router";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  TextInput,
  Alert,
  Switch,
  useWindowDimensions
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  AppUser,
  Branch,
  loadBranches,
  loadSession,
  loadUsers,
  saveUser,
  deleteUser,
  UserRole
} from "../data/store";
import { useTheme } from "../lib/Theme";
import { PasswordEye } from "../lib/PasswordEye";
import { Navbar } from "../lib/Navbar";
import { BottomBar } from "../lib/BottomBar";

type PermissionKey =
  | "canViewEnquiries"
  | "canViewReports"
  | "canViewUsers"
  | "canManageAccessoryPrices"
  | "canManageStock";

const permissionOptions: { key: PermissionKey; label: string; desc: string }[] = [
  { key: "canViewEnquiries", label: "Customer Enquiries", desc: "View and review customer quotation records" },
  { key: "canViewReports", label: "Analytics & Reports", desc: "Access showroom sales revenue reports" },
  { key: "canViewUsers", label: "User Directory", desc: "View dealership staff accounts list" },
  { key: "canManageAccessoryPrices", label: "Accessory Pricing", desc: "Modify selling prices, labor & GST rates" },
  { key: "canManageStock", label: "Warehouse Stock", desc: "Record inward inventory shipments" }
];

export default function AdminUsers() {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;

  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);

  // Add User Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>("user");
  const [branchId, setBranchId] = useState<string | null>("b1");

  // Edit User State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [showEditPassword, setShowEditPassword] = useState(false);

  const canManageUsers = currentUser?.role === "super_admin";

  const refresh = async () => {
    const loadedUsers = await loadUsers();
    const loadedBranches = await loadBranches();
    setUsers(loadedUsers);
    setBranches(loadedBranches);
  };

  useEffect(() => {
    loadSession().then(session => {
      if (!session || (session.role !== "super_admin" && !session.canViewUsers)) {
        router.replace("/");
        return;
      }
      setCurrentUser(session);
    });
    refresh();
  }, []);

  const handleCreateUser = async () => {
    if (!canManageUsers) return;
    if (!name.trim() || !email.trim() || password.length < 6) {
      Alert.alert("Input Error", "Please provide a name, email, and password of at least 6 characters.");
      return;
    }

    if (users.some(u => u.email.toLowerCase() === email.trim().toLowerCase())) {
      Alert.alert("Duplicate Account", "An account with this email already exists.");
      return;
    }

    const isManager = role === "admin";
    const newUser: AppUser = {
      id: `usr-${Date.now().toString().slice(-6)}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role,
      branchId,
      active: true,
      canViewEnquiries: true,
      canViewReports: isManager,
      canViewUsers: false,
      canManageAccessoryPrices: isManager,
      canManageStock: isManager
    };

    await saveUser(newUser);
    setName("");
    setEmail("");
    setPassword("");
    setShowAddForm(false);
    await refresh();
    Alert.alert("Account Created", `${newUser.name} has been added as ${role.toUpperCase()}.`);
  };

  const startEdit = (user: AppUser) => {
    setEditingId(user.id);
    setEditName(user.name);
    setEditPassword("");
  };

  const saveEdit = async (user: AppUser) => {
    if (!canManageUsers) return;
    if (!editName.trim()) {
      Alert.alert("Name required", "Please enter a valid staff name.");
      return;
    }
    if (editPassword && editPassword.length < 6) {
      Alert.alert("Password too short", "Password must be at least 6 characters.");
      return;
    }

    const updated: AppUser = {
      ...user,
      name: editName.trim(),
      password: editPassword || user.password
    };

    await saveUser(updated);
    setEditingId(null);
    await refresh();
  };

  const togglePermission = async (user: AppUser, key: PermissionKey) => {
    if (!canManageUsers) return;
    const updated = {
      ...user,
      [key]: !user[key]
    };
    await saveUser(updated);
    await refresh();
  };

  const handleDeleteUser = (u: AppUser) => {
    if (u.role === "super_admin") {
      Alert.alert("Cannot Delete", "The primary Super Admin account cannot be deleted.");
      return;
    }
    Alert.alert(
      "Delete Staff Account",
      `Are you sure you want to remove ${u.name} (${u.email})?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteUser(u.id);
            await refresh();
          }
        }
      ]
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar
        user={currentUser}
        title="Users & Permissions"
        showBack
        rightAction={
          canManageUsers ? (
            <Pressable
              style={[styles.addToggleBtn, { backgroundColor: colors.primary }]}
              onPress={() => setShowAddForm(v => !v)}
            >
              <Ionicons name={showAddForm ? "close" : "person-add"} size={16} color="#FFFFFF" />
              <Text style={styles.addToggleBtnText}>{showAddForm ? "Cancel" : "Add Staff"}</Text>
            </Pressable>
          ) : null
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContainer,
          isDesktop && styles.desktopContainer
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Add Staff Form */}
        {showAddForm && canManageUsers && (
          <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.formHeader}>
              <Ionicons name="person-add" size={20} color={colors.primary} />
              <Text style={[styles.formTitle, { color: colors.ink }]}>New Dealership Staff Account</Text>
            </View>

            <View style={styles.formGrid}>
              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Full Name *</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="e.g. Vikram Malhotra"
                  placeholderTextColor={colors.muted}
                  value={name}
                  onChangeText={setName}
                />
              </View>

              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Staff Login Email *</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="staff@autobahn.local"
                  placeholderTextColor={colors.muted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>

              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Password (6+ chars) *</Text>
                <View style={styles.passwordBox}>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink, paddingRight: 44 }]}
                    placeholder="Enter password"
                    placeholderTextColor={colors.muted}
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                  />
                  <PasswordEye
                    enabled={password.length > 0}
                    visible={showPassword}
                    onPress={() => setShowPassword(v => !v)}
                  />
                </View>
              </View>

              {/* Role Selection */}
              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Role Assignment</Text>
                <View style={styles.roleChoiceRow}>
                  {(["admin", "user"] as UserRole[]).map(r => (
                    <Pressable
                      key={r}
                      style={[
                        styles.roleChip,
                        { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                        role === r && { backgroundColor: colors.primary, borderColor: colors.primary }
                      ]}
                      onPress={() => setRole(r)}
                    >
                      <Text style={[styles.roleChipText, { color: role === r ? "#FFFFFF" : colors.ink }]}>
                        {r === "admin" ? "Branch Manager" : "Sales Executive"}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Branch Assignment */}
              {branches.length > 0 && (
                <View style={styles.formField}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>Showroom Branch</Text>
                  <View style={styles.roleChoiceRow}>
                    {branches.map(b => (
                      <Pressable
                        key={b.id}
                        style={[
                          styles.roleChip,
                          { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                          branchId === b.id && { backgroundColor: colors.primary, borderColor: colors.primary }
                        ]}
                        onPress={() => setBranchId(b.id)}
                      >
                        <Text style={[styles.roleChipText, { color: branchId === b.id ? "#FFFFFF" : colors.ink }]}>
                          {b.name}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
            </View>

            <Pressable
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
              onPress={handleCreateUser}
            >
              <Ionicons name="checkmark" size={18} color="#FFFFFF" />
              <Text style={styles.saveBtnText}>Create Account</Text>
            </Pressable>
          </View>
        )}

        {/* Users List */}
        <View style={styles.usersList}>
          {users.map(u => {
            const isEditing = editingId === u.id;
            const branch = branches.find(b => b.id === u.branchId);

            return (
              <View
                key={u.id}
                style={[styles.userCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                {isEditing ? (
                  <View style={styles.editWrap}>
                    <Text style={[styles.editTitle, { color: colors.ink }]}>Update {u.email}</Text>
                    <TextInput
                      style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                      placeholder="Full Name"
                      value={editName}
                      onChangeText={setEditName}
                    />
                    <View style={styles.passwordBox}>
                      <TextInput
                        style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink, paddingRight: 44 }]}
                        placeholder="New Password (leave blank to keep)"
                        placeholderTextColor={colors.muted}
                        secureTextEntry={!showEditPassword}
                        value={editPassword}
                        onChangeText={setEditPassword}
                      />
                      <PasswordEye
                        enabled={editPassword.length > 0}
                        visible={showEditPassword}
                        onPress={() => setShowEditPassword(v => !v)}
                      />
                    </View>
                    <View style={styles.editActions}>
                      <Pressable
                        style={[styles.saveEditBtn, { backgroundColor: colors.primary }]}
                        onPress={() => saveEdit(u)}
                      >
                        <Text style={styles.saveEditBtnText}>Save</Text>
                      </Pressable>
                      <Pressable
                        style={[styles.cancelEditBtn, { borderColor: colors.border }]}
                        onPress={() => setEditingId(null)}
                      >
                        <Text style={[styles.cancelEditText, { color: colors.ink }]}>Cancel</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <View>
                    {/* Header Row */}
                    <View style={styles.userCardHeader}>
                      <View style={styles.userAvatarWrap}>
                        <View style={[styles.userAvatar, { backgroundColor: colors.primary }]}>
                          <Text style={styles.userAvatarText}>{u.name.slice(0, 2).toUpperCase()}</Text>
                        </View>
                        <View>
                          <Text style={[styles.userName, { color: colors.ink }]}>{u.name}</Text>
                          <Text style={[styles.userEmail, { color: colors.muted }]}>
                            {u.email} {branch ? `• ${branch.name}` : ""}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.roleTagWrap}>
                        <View
                          style={[
                            styles.rolePill,
                            u.role === "super_admin"
                              ? { backgroundColor: colors.primaryLight }
                              : u.role === "admin"
                              ? { backgroundColor: colors.infoLight }
                              : { backgroundColor: colors.surfaceSubtle }
                          ]}
                        >
                          <Text
                            style={[
                              styles.rolePillText,
                              u.role === "super_admin"
                                ? { color: colors.primary }
                                : u.role === "admin"
                                ? { color: colors.info }
                                : { color: colors.inkSecondary }
                            ]}
                          >
                            {u.role === "super_admin"
                              ? "SUPER ADMIN"
                              : u.role === "admin"
                              ? "BRANCH MANAGER"
                              : "SALES REP"}
                          </Text>
                        </View>

                        {canManageUsers && u.role !== "super_admin" && (
                          <Pressable
                            style={styles.deleteUserBtn}
                            onPress={() => handleDeleteUser(u)}
                          >
                            <Ionicons name="trash-outline" size={16} color="#DC2626" />
                          </Pressable>
                        )}
                      </View>
                    </View>

                    {/* Edit Trigger */}
                    {canManageUsers && (
                      <Pressable style={styles.editCredsBtn} onPress={() => startEdit(u)}>
                        <Ionicons name="key-outline" size={13} color={colors.primary} />
                        <Text style={[styles.editCredsBtnText, { color: colors.primary }]}>
                          Edit Name / Password
                        </Text>
                      </Pressable>
                    )}

                    {/* Permissions Matrix */}
                    {u.role === "super_admin" ? (
                      <View style={[styles.superAdminNotice, { backgroundColor: colors.surfaceSubtle }]}>
                        <Ionicons name="shield-checkmark" size={16} color={colors.primary} />
                        <Text style={[styles.superAdminNoticeText, { color: colors.ink }]}>
                          Full Unrestricted Access to every module, branch, and data master.
                        </Text>
                      </View>
                    ) : (
                      <View style={[styles.permMatrix, { borderTopColor: colors.border }]}>
                        <Text style={[styles.permTitle, { color: colors.muted }]}>
                          MODULE ACCESS PERMISSIONS
                        </Text>
                        {permissionOptions.map(perm => (
                          <View key={perm.key} style={styles.permRow}>
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.permLabel, { color: colors.ink }]}>{perm.label}</Text>
                              <Text style={[styles.permDesc, { color: colors.muted }]}>{perm.desc}</Text>
                            </View>
                            <Switch
                              disabled={!canManageUsers}
                              value={u[perm.key]}
                              onValueChange={() => togglePermission(u, perm.key)}
                              trackColor={{ false: colors.border, true: colors.primary }}
                              thumbColor="#FFFFFF"
                            />
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>

      <BottomBar user={currentUser} />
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
    maxWidth: 1000,
    width: "100%",
    alignSelf: "center",
    padding: 24
  },
  addToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8
  },
  addToggleBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  formCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2
  },
  formHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16
  },
  formTitle: {
    fontSize: 17,
    fontWeight: "800"
  },
  formGrid: {
    gap: 14
  },
  formField: {
    gap: 6
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: "700"
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14
  },
  passwordBox: {
    position: "relative"
  },
  roleChoiceRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap"
  },
  roleChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1
  },
  roleChipText: {
    fontSize: 12,
    fontWeight: "700"
  },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 18
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800"
  },
  usersList: {
    gap: 14
  },
  userCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    shadowColor: "#0F172A",
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1
  },
  userCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12
  },
  userAvatarWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1
  },
  userAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center"
  },
  userAvatarText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800"
  },
  userName: {
    fontSize: 16,
    fontWeight: "800"
  },
  userEmail: {
    fontSize: 12,
    marginTop: 2
  },
  roleTagWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  rolePill: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6
  },
  rolePillText: {
    fontSize: 10,
    fontWeight: "800"
  },
  deleteUserBtn: {
    padding: 4
  },
  editCredsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 10,
    alignSelf: "flex-start"
  },
  editCredsBtnText: {
    fontSize: 12,
    fontWeight: "700"
  },
  superAdminNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 10,
    marginTop: 14
  },
  superAdminNoticeText: {
    fontSize: 12.5,
    fontWeight: "600"
  },
  permMatrix: {
    borderTopWidth: 1,
    marginTop: 14,
    paddingTop: 12,
    gap: 10
  },
  permTitle: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  permRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  permLabel: {
    fontSize: 13,
    fontWeight: "700"
  },
  permDesc: {
    fontSize: 11,
    marginTop: 1
  },
  editWrap: {
    gap: 10
  },
  editTitle: {
    fontSize: 15,
    fontWeight: "800"
  },
  editActions: {
    flexDirection: "row",
    gap: 8
  },
  saveEditBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8
  },
  saveEditBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  cancelEditBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1
  },
  cancelEditText: {
    fontSize: 12,
    fontWeight: "700"
  }
});
