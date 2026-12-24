import { useEffect, useState } from "react";
import { router } from "expo-router";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  ScrollView,
  TextInput,
  Alert,
  Switch,
  Platform
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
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
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { customAlert } from "../lib/CustomAlert";
import { BottomBar } from "../lib/BottomBar";

type PermissionKey =
  | "canViewEnquiries"
  | "canDeleteEnquiries"
  | "canApprovePartsEdits"
  | "canViewReports"
  | "canViewUsers"
  | "canManageAccessoryPrices"
  | "canManageStock";

const permissionOptions: { key: PermissionKey; label: string; desc: string }[] = [
  { key: "canViewEnquiries", label: "Customer Enquiries", desc: "View and review customer quotation records" },
  { key: "canDeleteEnquiries", label: "Delete Enquiries", desc: "Permanently delete customer enquiries" },
  { key: "canApprovePartsEdits", label: "Approve Stock & Price Edits", desc: "Review and approve/reject stock & asset edit requests from Store In-Charge" },
  { key: "canViewReports", label: "Analytics & Reports", desc: "Access showroom sales revenue reports" },
  { key: "canViewUsers", label: "User Directory", desc: "View dealership staff accounts list" },
  { key: "canManageAccessoryPrices", label: "Accessory Pricing", desc: "Modify selling prices, labor & GST rates" },
  { key: "canManageStock", label: "Warehouse Stock", desc: "Record inward inventory shipments" }
];

export default function AdminUsers() {
  const { colors, mode } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();

  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);

  // Filter & Search states
  const [selectedBranchFilter, setSelectedBranchFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Add User Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>("user");
  const [useCustomRole, setUseCustomRole] = useState(false);
  const [customRoleName, setCustomRoleName] = useState("");
  const [newCanViewEnquiries, setNewCanViewEnquiries] = useState(true);
  const [newCanViewReports, setNewCanViewReports] = useState(false);
  const [newCanViewUsers, setNewCanViewUsers] = useState(false);
  const [newCanManagePrices, setNewCanManagePrices] = useState(false);
  const [newCanManageStock, setNewCanManageStock] = useState(false);
  const [branchId, setBranchId] = useState<string | null>("b1");

  // Edit User State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [editBranchId, setEditBranchId] = useState<string | null>(null);
  const [editRole, setEditRole] = useState<UserRole>("user");

  const canManageUsers = currentUser?.role === "super_admin";

  const refresh = async () => {
    const loadedUsers = await loadUsers();
    const loadedBranches = await loadBranches();
    setUsers(loadedUsers);
    setBranches(loadedBranches);
    if (!branchId && loadedBranches.length > 0) {
      setBranchId(loadedBranches[0].id);
    }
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
      customAlert("Input Error", "Please provide a name, valid email, and password of at least 6 characters.", undefined, "warning");
      return;
    }

    if (users.some(u => u.email.toLowerCase() === email.trim().toLowerCase())) {
      customAlert("Duplicate Account", "An account with this email address already exists.", undefined, "error");
      return;
    }

    const resolvedRole = (
      useCustomRole ? customRoleName.trim().toLowerCase().replace(/\s+/g, "_") : role
    ) as UserRole;
    if (!resolvedRole) {
      customAlert("Role Required", "Please enter a name for the custom role.", undefined, "warning");
      return;
    }

    const isLeadRole = role === "admin" || role === "hod" || role === "manager";
    const newUser: AppUser = {
      id: `usr-${Date.now().toString().slice(-6)}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role: resolvedRole,
      branchId: branchId || null,
      active: true,
      canViewEnquiries: useCustomRole ? newCanViewEnquiries : true,
      canViewReports: useCustomRole ? newCanViewReports : isLeadRole,
      canViewUsers: useCustomRole ? newCanViewUsers : role === "hod",
      canManageAccessoryPrices: useCustomRole
        ? newCanManagePrices
        : role === "admin" || role === "hod",
      canManageStock: useCustomRole ? newCanManageStock : isLeadRole
    };

    try {
      await saveUser(newUser);
      setName("");
      setEmail("");
      setPassword("");
      setUseCustomRole(false);
      setCustomRoleName("");
      setShowAddForm(false);
      await refresh();
      customAlert("Account Created", `${newUser.name} has been successfully assigned to staff roster.`, undefined, "success");
    } catch (err: any) {
      customAlert(
        "Failed to Save User",
        err?.message || "Could not save user account to Supabase. Please check role constraints and try again.",
        undefined,
        "error"
      );
    }
  };

  const startEdit = (user: AppUser) => {
    setEditingId(user.id);
    setEditName(user.name);
    setEditPassword("");
    setEditBranchId(user.branchId || null);
    setEditRole(user.role);
  };

  const saveEdit = async (user: AppUser) => {
    if (!canManageUsers) return;
    if (!editName.trim()) {
      customAlert("Name Required", "Please enter a valid staff member name.", undefined, "warning");
      return;
    }
    if (editPassword && editPassword.length < 6) {
      customAlert("Password Too Short", "Password must be at least 6 characters.", undefined, "warning");
      return;
    }

    const updated: AppUser = {
      ...user,
      name: editName.trim(),
      password: editPassword || user.password,
      branchId: editBranchId,
      role: editRole
    };

    await saveUser(updated);
    setEditingId(null);
    await refresh();
    customAlert("Staff Updated", `Staff profile and permissions updated successfully.`, undefined, "success");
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
      customAlert("Action Prohibited", "The primary Super Admin account cannot be deleted.", undefined, "error");
      return;
    }
    customAlert(
      "Delete Staff Account",
      `Are you sure you want to permanently delete ${u.name} (${u.email})?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Account",
          style: "destructive",
          onPress: async () => {
            await deleteUser(u.id);
            await refresh();
          }
        }
      ],
      "warning"
    );
  };

  // Filtered list of users based on branch location and search query
  const filteredUsers = users.filter(u => {
    if (selectedBranchFilter !== "all") {
      if (selectedBranchFilter === "unassigned") {
        if (u.branchId) return false;
      } else {
        if (u.branchId !== selectedBranchFilter) return false;
      }
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const branch = branches.find(b => b.id === u.branchId);
      const matchName = u.name.toLowerCase().includes(q);
      const matchEmail = u.email.toLowerCase().includes(q);
      const matchBranch = branch?.name.toLowerCase().includes(q) || branch?.city.toLowerCase().includes(q);
      if (!matchName && !matchEmail && !matchBranch) return false;
    }
    return true;
  });

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar
        user={currentUser}
        title="Staff & Users"
        showBack
        scrollY={scrollY}
        rightAction={
          canManageUsers ? (
            <View style={styles.headerActionRow}>
              {isDesktop && (
                <Pressable
                  style={[styles.headerBranchBtn, { borderColor: colors.border, backgroundColor: colors.surfaceSubtle }]}
                  onPress={() => router.push("/admin-branches")}
                >
                  <Ionicons name="business-outline" size={15} color={colors.primary} />
                  <Text style={[styles.headerBranchBtnText, { color: colors.primary }]}>Manage Branches</Text>
                </Pressable>
              )}

              <Pressable
                style={[styles.addToggleBtn, { backgroundColor: colors.primary }]}
                onPress={() => setShowAddForm(v => !v)}
              >
                <Ionicons name={showAddForm ? "close" : "person-add"} size={16} color="#FFFFFF" />
                <Text style={styles.addToggleBtnText}>{showAddForm ? "Cancel" : isDesktop ? "Add Staff" : "Add"}</Text>
              </Pressable>
            </View>
          ) : null
        }
      />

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
        {/* Top Overview & Location Header */}
        <View style={[styles.overviewCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.overviewTop}>
            <View style={styles.overviewTextCol}>
              <View style={styles.badgeRow}>
                <View style={[styles.superBadge, { backgroundColor: colors.primaryLight }]}>
                  <Ionicons name="shield-checkmark" size={13} color={colors.primary} />
                  <Text style={[styles.superBadgeText, { color: colors.primary }]}>STAFF & LOCATION DIRECTORY</Text>
                </View>
              </View>
              <Text style={[styles.overviewTitle, { color: colors.ink }]}>
                Dealership Staff & Branch Locations
              </Text>
              <Text style={[styles.overviewSub, { color: colors.muted }]}>
                Track where each sales executive and manager is stationed across your Mahindra showrooms and service hubs.
              </Text>
            </View>

            <Pressable
              style={[styles.newBranchPill, { backgroundColor: colors.primaryLight, borderColor: colors.primary }]}
              onPress={() => router.push("/admin-branches")}
            >
              <Ionicons name="business" size={16} color={colors.primary} />
              <View>
                <Text style={[styles.newBranchPillTitle, { color: colors.primary }]}>
                  {branches.length} Branches Active
                </Text>
                <Text style={[styles.newBranchPillSub, { color: colors.primary }]}>+ Add New Branch</Text>
              </View>
            </Pressable>
          </View>

          {/* Search Bar */}
          <View style={[styles.searchBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
            <Ionicons name="search" size={18} color={colors.muted} />
            <TextInput
              style={[styles.searchInput, { color: colors.ink }]}
              placeholder="Search staff, email or city..."
              placeholderTextColor={colors.muted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery("")}>
                <Ionicons name="close-circle" size={18} color={colors.muted} />
              </Pressable>
            )}
          </View>

          {/* Location Filter Pills */}
          <View style={styles.filterSection}>
            <Text style={[styles.filterLabel, { color: colors.muted }]}>FILTER BY LOCATION:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterPillsRow}>
              <Pressable
                style={[
                  styles.filterPill,
                  { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                  selectedBranchFilter === "all" && { backgroundColor: colors.primary, borderColor: colors.primary }
                ]}
                onPress={() => setSelectedBranchFilter("all")}
              >
                <Ionicons
                  name="globe-outline"
                  size={14}
                  color={selectedBranchFilter === "all" ? "#FFFFFF" : colors.ink}
                />
                <Text
                  style={[
                    styles.filterPillText,
                    { color: selectedBranchFilter === "all" ? "#FFFFFF" : colors.ink }
                  ]}
                >
                  All Locations ({users.length})
                </Text>
              </Pressable>

              {branches.map(b => {
                const count = users.filter(u => u.branchId === b.id).length;
                const isSelected = selectedBranchFilter === b.id;
                return (
                  <Pressable
                    key={b.id}
                    style={[
                      styles.filterPill,
                      { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                      isSelected && { backgroundColor: colors.primary, borderColor: colors.primary }
                    ]}
                    onPress={() => setSelectedBranchFilter(b.id)}
                  >
                    <Ionicons
                      name="location"
                      size={14}
                      color={isSelected ? "#FFFFFF" : colors.primary}
                    />
                    <Text
                      style={[
                        styles.filterPillText,
                        { color: isSelected ? "#FFFFFF" : colors.ink }
                      ]}
                    >
                      {b.city} • {b.name} ({count})
                    </Text>
                  </Pressable>
                );
              })}

              {users.some(u => !u.branchId) && (
                <Pressable
                  style={[
                    styles.filterPill,
                    { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                    selectedBranchFilter === "unassigned" && { backgroundColor: "#DC2626", borderColor: "#DC2626" }
                  ]}
                  onPress={() => setSelectedBranchFilter("unassigned")}
                >
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={selectedBranchFilter === "unassigned" ? "#FFFFFF" : "#DC2626"}
                  />
                  <Text
                    style={[
                      styles.filterPillText,
                      { color: selectedBranchFilter === "unassigned" ? "#FFFFFF" : colors.ink }
                    ]}
                  >
                    Unassigned ({users.filter(u => !u.branchId).length})
                  </Text>
                </Pressable>
              )}
            </ScrollView>
          </View>
        </View>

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
                  {(["hod", "manager", "sales_executive", "qc", "store_incharge", "admin"] as UserRole[]).map(r => (
                    <Pressable
                      key={r}
                      style={[
                        styles.roleChip,
                        { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                        !useCustomRole && role === r && { backgroundColor: colors.primary, borderColor: colors.primary }
                      ]}
                      onPress={() => {
                        setUseCustomRole(false);
                        setRole(r);
                      }}
                    >
                      <Text style={[styles.roleChipText, { color: !useCustomRole && role === r ? "#FFFFFF" : colors.ink }]}>
                        {r === "hod"
                          ? "HOD"
                          : r === "manager"
                          ? "Manager"
                          : r === "admin"
                          ? "Branch Admin"
                          : r === "qc"
                          ? "QC"
                          : r === "store_incharge"
                          ? "Store In-Charge"
                          : "Sales Executive"}
                      </Text>
                    </Pressable>
                  ))}
                  <Pressable
                    style={[
                      styles.roleChip,
                      { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                      useCustomRole && { backgroundColor: colors.primary, borderColor: colors.primary }
                    ]}
                    onPress={() => setUseCustomRole(true)}
                  >
                    <Text style={[styles.roleChipText, { color: useCustomRole ? "#FFFFFF" : colors.ink }]}>
                      + Custom Role
                    </Text>
                  </Pressable>
                </View>

                {useCustomRole && (
                  <View style={{ marginTop: 10, gap: 10 }}>
                    <TextInput
                      style={[
                        styles.input,
                        {
                          borderColor: colors.border,
                          backgroundColor: colors.surfaceSubtle,
                          color: colors.ink
                        }
                      ]}
                      placeholder="Custom role name (e.g. regional_head, auditor)"
                      placeholderTextColor={colors.muted}
                      value={customRoleName}
                      onChangeText={setCustomRoleName}
                    />
                    <View
                      style={{
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderRadius: 12,
                        padding: 12,
                        gap: 8,
                        backgroundColor: colors.surfaceSubtle
                      }}
                    >
                      <Text style={[styles.permTitle, { color: colors.muted }]}>
                        CUSTOM ROLE VISIBILITY / AUTHORIZATION
                      </Text>
                      {[
                        { label: "Customer Enquiries", value: newCanViewEnquiries, set: setNewCanViewEnquiries },
                        { label: "Analytics & Reports", value: newCanViewReports, set: setNewCanViewReports },
                        { label: "User Directory (Read)", value: newCanViewUsers, set: setNewCanViewUsers },
                        { label: "Accessory Pricing", value: newCanManagePrices, set: setNewCanManagePrices },
                        { label: "Warehouse Stock", value: newCanManageStock, set: setNewCanManageStock }
                      ].map(opt => (
                        <View key={opt.label} style={styles.permRow}>
                          <Text style={[styles.permLabel, { color: colors.ink }]}>{opt.label}</Text>
                          <Switch
                            value={opt.value}
                            onValueChange={opt.set}
                            trackColor={{ false: colors.border, true: colors.primary }}
                            thumbColor="#FFFFFF"
                          />
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </View>

              {/* Branch / Location Assignment */}
              <View style={styles.formField}>
                <View style={styles.fieldLabelRow}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>Assigned Showroom Branch & City *</Text>
                  <Pressable onPress={() => router.push("/admin-branches")}>
                    <Text style={[styles.subLinkText, { color: colors.primary }]}>+ Add New Branch</Text>
                  </Pressable>
                </View>

                {branches.length === 0 ? (
                  <Text style={{ color: colors.muted, fontSize: 13 }}>No branches found. Please add a branch first.</Text>
                ) : (
                  <View style={styles.roleChoiceRow}>
                    {branches.map(b => (
                      <Pressable
                        key={b.id}
                        style={[
                          styles.branchSelectChip,
                          { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                          branchId === b.id && { backgroundColor: colors.primary, borderColor: colors.primary }
                        ]}
                        onPress={() => setBranchId(b.id)}
                      >
                        <Ionicons
                          name="location-sharp"
                          size={14}
                          color={branchId === b.id ? "#FFFFFF" : colors.primary}
                        />
                        <View>
                          <Text style={[styles.branchSelectChipName, { color: branchId === b.id ? "#FFFFFF" : colors.ink }]}>
                            {b.name}
                          </Text>
                          <Text style={[styles.branchSelectChipCity, { color: branchId === b.id ? "rgba(255,255,255,0.8)" : colors.muted }]}>
                            {b.city}
                          </Text>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            </View>

            <Pressable
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
              onPress={handleCreateUser}
            >
              <Ionicons name="checkmark" size={18} color="#FFFFFF" />
              <Text style={styles.saveBtnText}>Create Account & Assign Location</Text>
            </Pressable>
          </View>
        )}

        {/* Users List */}
        <View style={styles.usersList}>
          {filteredUsers.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="people-outline" size={36} color={colors.muted} />
              <Text style={[styles.emptyTitle, { color: colors.ink }]}>No Staff Found</Text>
              <Text style={[styles.emptySub, { color: colors.muted }]}>
                No staff members match the selected location or search term.
              </Text>
            </View>
          ) : (
            filteredUsers.map(u => {
              const isEditing = editingId === u.id;
              const branch = branches.find(b => b.id === u.branchId);

              return (
                <View
                  key={u.id}
                  style={[styles.userCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  {isEditing ? (
                    <View style={styles.editWrap}>
                      <Text style={[styles.editTitle, { color: colors.ink }]}>Edit Staff & Location: {u.email}</Text>

                      <View style={styles.formField}>
                        <Text style={[styles.fieldLabel, { color: colors.ink }]}>Staff Name</Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                          placeholder="Full Name"
                          value={editName}
                          onChangeText={setEditName}
                        />
                      </View>

                      <View style={styles.formField}>
                        <Text style={[styles.fieldLabel, { color: colors.ink }]}>New Password (leave blank to keep)</Text>
                        <View style={styles.passwordBox}>
                          <TextInput
                            style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink, paddingRight: 44 }]}
                            placeholder="New Password (optional)"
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
                      </View>

                      {/* Edit Role */}
                      {u.role !== "super_admin" && (
                        <View style={styles.formField}>
                          <Text style={[styles.fieldLabel, { color: colors.ink }]}>Role</Text>
                          <View style={styles.roleChoiceRow}>
                            {(["hod", "manager", "sales_executive", "admin"] as UserRole[]).map(r => (
                              <Pressable
                                key={r}
                                style={[
                                  styles.roleChip,
                                  { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                                  editRole === r && { backgroundColor: colors.primary, borderColor: colors.primary }
                                ]}
                                onPress={() => setEditRole(r)}
                              >
                                <Text style={[styles.roleChipText, { color: editRole === r ? "#FFFFFF" : colors.ink }]}>
                                  {r === "hod"
                                    ? "HOD"
                                    : r === "manager"
                                    ? "Manager"
                                    : r === "admin"
                                    ? "Branch Admin"
                                    : "Sales Executive"}
                                </Text>
                              </Pressable>
                            ))}
                          </View>
                        </View>
                      )}

                      {/* Edit Location / Branch Assignment */}
                      <View style={styles.formField}>
                        <Text style={[styles.fieldLabel, { color: colors.ink }]}>Assigned Dealership Branch Location</Text>
                        <View style={styles.roleChoiceRow}>
                          {branches.map(b => (
                            <Pressable
                              key={b.id}
                              style={[
                                styles.branchSelectChip,
                                { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                                editBranchId === b.id && { backgroundColor: colors.primary, borderColor: colors.primary }
                              ]}
                              onPress={() => setEditBranchId(b.id)}
                            >
                              <Ionicons
                                name="location-sharp"
                                size={14}
                                color={editBranchId === b.id ? "#FFFFFF" : colors.primary}
                              />
                              <View>
                                <Text style={[styles.branchSelectChipName, { color: editBranchId === b.id ? "#FFFFFF" : colors.ink }]}>
                                  {b.name}
                                </Text>
                                <Text style={[styles.branchSelectChipCity, { color: editBranchId === b.id ? "rgba(255,255,255,0.8)" : colors.muted }]}>
                                  {b.city}
                                </Text>
                              </View>
                            </Pressable>
                          ))}
                        </View>
                      </View>

                      <View style={styles.editActions}>
                        <Pressable
                          style={[styles.saveEditBtn, { backgroundColor: colors.primary }]}
                          onPress={() => saveEdit(u)}
                        >
                          <Text style={styles.saveEditBtnText}>Save Changes</Text>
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
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.userName, { color: colors.ink }]}>{u.name}</Text>
                            <Text style={[styles.userEmail, { color: colors.muted }]}>{u.email}</Text>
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
                                : u.role === "hod"
                                ? "HOD"
                                : u.role === "manager"
                                ? "MANAGER"
                                : u.role === "admin"
                                ? "BRANCH ADMIN"
                                : "SALES EXECUTIVE"}
                            </Text>
                          </View>

                          {canManageUsers && u.role !== "super_admin" && (
                            <Pressable
                              style={styles.deleteUserBtn}
                              onPress={() => handleDeleteUser(u)}
                              accessibilityLabel="Delete staff account"
                            >
                              <Ionicons name="trash-outline" size={16} color="#DC2626" />
                            </Pressable>
                          )}
                        </View>
                      </View>

                      {/* Staff Branch & Location Card Badge */}
                      <View style={[styles.locationCardBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                        <Ionicons
                          name="location"
                          size={18}
                          color={branch ? "#DC2626" : colors.muted}
                        />
                        <View style={{ flex: 1 }}>
                          <View style={styles.branchTitleRow}>
                            <Text style={[styles.branchTitleText, { color: colors.ink }]}>
                              {branch ? branch.name : "Unassigned Showroom Branch"}
                            </Text>
                            {branch && (
                              <View style={[styles.cityBadge, { backgroundColor: colors.primaryLight }]}>
                                <Text style={[styles.cityBadgeText, { color: colors.primary }]}>
                                  {branch.city.toUpperCase()}
                                </Text>
                              </View>
                            )}
                          </View>

                          <Text style={[styles.branchAddressText, { color: colors.muted }]}>
                            {branch?.address ? branch.address : "Please assign a branch to this staff member"}
                          </Text>

                          {Boolean(branch?.phone?.trim()) && (
                            <Text style={[styles.branchPhoneText, { color: colors.inkSecondary }]}>
                              📞 {branch!.phone}
                            </Text>
                          )}
                        </View>
                      </View>

                      {/* Quick Edit Location Trigger */}
                      {canManageUsers && (
                        <Pressable style={styles.editCredsBtn} onPress={() => startEdit(u)}>
                          <Ionicons name="pencil-outline" size={14} color={colors.primary} />
                          <Text style={[styles.editCredsBtnText, { color: colors.primary }]}>
                            Change Location / Edit Credentials
                          </Text>
                        </Pressable>
                      )}

                      {/* Permissions Matrix */}
                      {u.role === "super_admin" ? (
                        <View style={[styles.superAdminNotice, { backgroundColor: colors.surfaceSubtle }]}>
                          <Ionicons name="shield-checkmark" size={16} color={colors.primary} />
                          <Text style={[styles.superAdminNoticeText, { color: colors.ink }]}>
                            Full Unrestricted Access across all Dealership Showrooms, Master Data, and Quotations.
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
                                value={Boolean((u as any)[perm.key])}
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
            })
          )}
        </View>
      </Animated.ScrollView>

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
  headerActionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  headerBranchBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: 8,
    borderWidth: 1
  },
  headerBranchBtnText: {
    fontSize: 12,
    fontWeight: "700"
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
  overviewCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    marginBottom: 20,
    gap: 16,
    ...Platform.select({
      web: {
        boxShadow: "0 2px 10px rgba(0, 0, 0, 0.04)"
      },
      default: {
        elevation: 2
      }
    })
  },
  overviewTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 14
  },
  overviewTextCol: {
    flex: 1,
    minWidth: 260
  },
  badgeRow: {
    flexDirection: "row",
    marginBottom: 6
  },
  superBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6
  },
  superBadgeText: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5
  },
  overviewTitle: {
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: -0.3
  },
  overviewSub: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18
  },
  newBranchPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1
  },
  newBranchPillTitle: {
    fontSize: 13,
    fontWeight: "800"
  },
  newBranchPillSub: {
    fontSize: 11,
    fontWeight: "700",
    marginTop: 1
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5
  },
  filterSection: {
    gap: 8
  },
  filterLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6
  },
  filterPillsRow: {
    gap: 8,
    paddingBottom: 4
  },
  filterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: "700"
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
  fieldLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: "700"
  },
  subLinkText: {
    fontSize: 12,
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
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1
  },
  roleChipText: {
    fontSize: 12,
    fontWeight: "700"
  },
  branchSelectChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1
  },
  branchSelectChipName: {
    fontSize: 12.5,
    fontWeight: "700"
  },
  branchSelectChipCity: {
    fontSize: 11,
    marginTop: 1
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
  emptyCard: {
    padding: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    gap: 8
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "800"
  },
  emptySub: {
    fontSize: 13,
    textAlign: "center"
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
    width: 42,
    height: 42,
    borderRadius: 21,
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
    fontSize: 12.5,
    marginTop: 2
  },
  roleTagWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  rolePill: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6
  },
  rolePillText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.4
  },
  deleteUserBtn: {
    padding: 4
  },
  locationCardBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 12
  },
  branchTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap"
  },
  branchTitleText: {
    fontSize: 13.5,
    fontWeight: "800"
  },
  cityBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  cityBadgeText: {
    fontSize: 9.5,
    fontWeight: "900",
    letterSpacing: 0.5
  },
  branchAddressText: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16
  },
  branchPhoneText: {
    fontSize: 11.5,
    fontWeight: "600",
    marginTop: 4
  },
  editCredsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 12,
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
    gap: 12
  },
  editTitle: {
    fontSize: 16,
    fontWeight: "800"
  },
  editActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 6
  },
  saveEditBtn: {
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 8
  },
  saveEditBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800"
  },
  cancelEditBtn: {
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 8,
    borderWidth: 1
  },
  cancelEditText: {
    fontSize: 13,
    fontWeight: "700"
  }
});