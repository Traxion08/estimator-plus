import { useEffect, useState } from "react";
import { router } from "expo-router";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  TextInput,
  Alert,
  Platform
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Branch,
  loadBranches,
  loadSession,
  saveBranch,
  deleteBranch,
  AppUser,
  loadUsers
} from "../data/store";
import { useTheme } from "../lib/Theme";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { customAlert } from "../lib/CustomAlert";
import { BottomBar } from "../lib/BottomBar";

export default function AdminBranches() {
  const { colors, mode } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();

  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);

  // Add Branch Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  // Edit Branch Form State
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAddress, setEditAddress] = useState("");

  const refresh = async () => {
    const list = await loadBranches();
    const userList = await loadUsers();
    setBranches(list);
    setUsers(userList);
  };

  useEffect(() => {
    loadSession().then(session => {
      if (session?.role !== "super_admin") {
        router.replace("/");
        return;
      }
      setCurrentUser(session);
    });
    refresh();
  }, []);

  const handleAddBranch = async () => {
    if (!name.trim() || !city.trim()) {
      customAlert("Input Required", "Please enter both the branch name and city location.", undefined, "warning");
      return;
    }

    const newBranch: Branch = {
      id: `br-${Date.now().toString().slice(-4)}`,
      name: name.trim(),
      city: city.trim(),
      active: true,
      phone: phone.trim() || "+91 98200 11223",
      address: address.trim() || `${city.trim()} Main Showroom Hub`
    };

    await saveBranch(newBranch);
    setName("");
    setCity("");
    setPhone("");
    setAddress("");
    setShowAddForm(false);
    await refresh();
    customAlert("Branch Added", `${newBranch.name} in ${newBranch.city} has been created.`, undefined, "success");
  };

  const startEditBranch = (branch: Branch) => {
    setEditingBranchId(branch.id);
    setEditName(branch.name);
    setEditCity(branch.city);
    setEditPhone(branch.phone || "");
    setEditAddress(branch.address || "");
  };

  const handleSaveEditBranch = async (branch: Branch) => {
    if (!editName.trim() || !editCity.trim()) {
      customAlert("Input Required", "Branch name and city cannot be empty.", undefined, "warning");
      return;
    }

    const updated: Branch = {
      ...branch,
      name: editName.trim(),
      city: editCity.trim(),
      phone: editPhone.trim(),
      address: editAddress.trim()
    };

    await saveBranch(updated);
    setEditingBranchId(null);
    await refresh();
    customAlert("Branch Updated", `${updated.name} has been updated successfully.`, undefined, "success");
  };

  const handleDelete = (branch: Branch) => {
    const assignedUsers = users.filter(u => u.branchId === branch.id);
    const warningMsg =
      assignedUsers.length > 0
        ? `Warning: ${assignedUsers.length} staff member(s) are stationed at ${branch.name}.\n\nAre you sure you want to delete this branch?`
        : `Are you sure you want to permanently delete ${branch.name}?`;

    customAlert(
      "Delete Showroom Branch",
      warningMsg,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Branch",
          style: "destructive",
          onPress: async () => {
            await deleteBranch(branch.id);
            await refresh();
          }
        }
      ],
      "warning"
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar
        user={currentUser}
        title="Dealership Showroom Branches"
        showBack
        scrollY={scrollY}
        rightAction={
          <Pressable
            style={[styles.addToggleBtn, { backgroundColor: colors.primary }]}
            onPress={() => setShowAddForm(v => !v)}
          >
            <Ionicons name={showAddForm ? "close" : "business"} size={16} color="#FFFFFF" />
            <Text style={styles.addToggleBtnText}>{showAddForm ? "Cancel" : "Add Branch"}</Text>
          </Pressable>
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
        {/* Header Overview Card */}
        <View style={[styles.headerBanner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.headerLeft}>
            <View style={styles.badgeRow}>
              <View style={[styles.badge, { backgroundColor: colors.primaryLight }]}>
                <Ionicons name="business" size={13} color={colors.primary} />
                <Text style={[styles.badgeText, { color: colors.primary }]}>SHOWROOM LOCATIONS</Text>
              </View>
              <Text style={[styles.badgeSub, { color: colors.muted }]}>
                {branches.length} Registered Dealerships
              </Text>
            </View>

            <Text style={[styles.bannerTitle, { color: colors.ink }]}>
              Showroom & Service Hub Locations
            </Text>
            <Text style={[styles.bannerSub, { color: colors.muted }]}>
              Manage your network of official Autobahn Mahindra showrooms. Assign sales executives, consultants, and stock inventory to specific branches.
            </Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              style={[styles.staffNavBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
              onPress={() => router.push("/admin-users")}
            >
              <Ionicons name="people-outline" size={16} color={colors.primary} />
              <Text style={[styles.staffNavBtnText, { color: colors.ink }]}>View Staff Locations</Text>
            </Pressable>
          </View>
        </View>

        {/* Add Branch Card */}
        {showAddForm && (
          <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.formHeader}>
              <Ionicons name="business" size={20} color={colors.primary} />
              <Text style={[styles.formTitle, { color: colors.ink }]}>Add New Dealership Branch</Text>
            </View>

            <View style={styles.formGrid}>
              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Showroom Branch Name *</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="e.g. Autobahn Q1"
                  placeholderTextColor={colors.muted}
                  value={name}
                  onChangeText={setName}
                />
              </View>

              <View style={styles.rowFields}>
                <View style={[styles.formField, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>City / Region *</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="e.g. Kochi, Kottayam"
                    placeholderTextColor={colors.muted}
                    value={city}
                    onChangeText={setCity}
                  />
                </View>

                <View style={[styles.formField, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>Contact Phone Number</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="+91 98200 11223"
                    placeholderTextColor={colors.muted}
                    keyboardType="phone-pad"
                    value={phone}
                    onChangeText={setPhone}
                  />
                </View>
              </View>

              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Full Showroom Address</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="Street address, landmark, building..."
                  placeholderTextColor={colors.muted}
                  value={address}
                  onChangeText={setAddress}
                />
              </View>
            </View>

            <Pressable
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
              onPress={handleAddBranch}
            >
              <Ionicons name="checkmark" size={18} color="#FFFFFF" />
              <Text style={styles.saveBtnText}>Save Dealership Branch</Text>
            </Pressable>
          </View>
        )}

        {/* Branches Grid */}
        <View style={styles.branchesGrid}>
          {branches.map(branch => {
            const isEditing = editingBranchId === branch.id;
            const assignedStaff = users.filter(u => u.branchId === branch.id);

            return (
              <View
                key={branch.id}
                style={[styles.branchCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                {isEditing ? (
                  <View style={styles.editWrap}>
                    <Text style={[styles.editTitle, { color: colors.ink }]}>Edit Branch Details</Text>

                    <View style={styles.formField}>
                      <Text style={[styles.fieldLabel, { color: colors.ink }]}>Branch Name *</Text>
                      <TextInput
                        style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                        value={editName}
                        onChangeText={setEditName}
                      />
                    </View>

                    <View style={styles.rowFields}>
                      <View style={[styles.formField, { flex: 1 }]}>
                        <Text style={[styles.fieldLabel, { color: colors.ink }]}>City *</Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                          value={editCity}
                          onChangeText={setEditCity}
                        />
                      </View>

                      <View style={[styles.formField, { flex: 1 }]}>
                        <Text style={[styles.fieldLabel, { color: colors.ink }]}>Phone Number</Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                          value={editPhone}
                          onChangeText={setEditPhone}
                        />
                      </View>
                    </View>

                    <View style={styles.formField}>
                      <Text style={[styles.fieldLabel, { color: colors.ink }]}>Address</Text>
                      <TextInput
                        style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                        value={editAddress}
                        onChangeText={setEditAddress}
                      />
                    </View>

                    <View style={styles.editActions}>
                      <Pressable
                        style={[styles.saveEditBtn, { backgroundColor: colors.primary }]}
                        onPress={() => handleSaveEditBranch(branch)}
                      >
                        <Text style={styles.saveEditBtnText}>Save Changes</Text>
                      </Pressable>
                      <Pressable
                        style={[styles.cancelEditBtn, { borderColor: colors.border }]}
                        onPress={() => setEditingBranchId(null)}
                      >
                        <Text style={[styles.cancelEditText, { color: colors.ink }]}>Cancel</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <View>
                    {/* Branch Header */}
                    <View style={styles.branchHeader}>
                      <View style={[styles.branchIconBox, { backgroundColor: colors.primaryLight }]}>
                        <Ionicons name="business" size={24} color={colors.primary} />
                      </View>

                      <View style={{ flex: 1 }}>
                        <View style={styles.branchTitleRow}>
                          <Text style={[styles.branchName, { color: colors.ink }]}>{branch.name}</Text>
                          <View style={[styles.cityTag, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                            <Text style={[styles.cityTagText, { color: colors.ink }]}>{branch.city}</Text>
                          </View>
                        </View>
                        <Text style={[styles.branchSubText, { color: colors.muted }]}>
                          Active Mahindra Showroom & Delivery Hub
                        </Text>
                      </View>

                      <View style={styles.actionBtnGroup}>
                        <Pressable
                          style={styles.editIconBtn}
                          onPress={() => startEditBranch(branch)}
                          accessibilityLabel="Edit branch"
                        >
                          <Ionicons name="pencil-outline" size={17} color={colors.primary} />
                        </Pressable>

                        <Pressable
                          style={styles.deleteBtn}
                          onPress={() => handleDelete(branch)}
                          accessibilityLabel="Delete branch"
                        >
                          <Ionicons name="trash-outline" size={17} color="#DC2626" />
                        </Pressable>
                      </View>
                    </View>

                    {/* Details Box */}
                    <View style={[styles.branchDetailsBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                      {branch.address && (
                        <View style={styles.detailRow}>
                          <Ionicons name="location-outline" size={15} color={colors.primary} />
                          <Text style={[styles.detailText, { color: colors.ink }]}>{branch.address}</Text>
                        </View>
                      )}

                      {branch.phone && (
                        <View style={styles.detailRow}>
                          <Ionicons name="call-outline" size={15} color={colors.muted} />
                          <Text style={[styles.detailText, { color: colors.ink }]}>{branch.phone}</Text>
                        </View>
                      )}
                    </View>

                    {/* Staff Assigned Section */}
                    <View style={styles.staffSection}>
                      <View style={styles.staffSectionHeader}>
                        <View style={styles.staffCountRow}>
                          <Ionicons name="people" size={15} color={colors.muted} />
                          <Text style={[styles.staffCountText, { color: colors.inkSecondary }]}>
                            {assignedStaff.length} Staff Member{assignedStaff.length === 1 ? "" : "s"} Stationed Here
                          </Text>
                        </View>

                        <Pressable
                          onPress={() => router.push("/admin-users")}
                          style={styles.assignLink}
                        >
                          <Text style={[styles.assignLinkText, { color: colors.primary }]}>
                            Assign Staff →
                          </Text>
                        </Pressable>
                      </View>

                      {assignedStaff.length > 0 && (
                        <View style={styles.staffTagsRow}>
                          {assignedStaff.map(s => (
                            <View
                              key={s.id}
                              style={[styles.staffChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
                            >
                              <Text style={[styles.staffChipName, { color: colors.ink }]}>{s.name}</Text>
                              <Text style={[styles.staffChipRole, { color: colors.muted }]}>
                                ({s.role === "admin" ? "Manager" : s.role === "super_admin" ? "Admin" : "Sales"})
                              </Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  </View>
                )}
              </View>
            );
          })}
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
  addToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8
  },
  addToggleBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  headerBanner: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
    marginBottom: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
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
  headerLeft: {
    flex: 1,
    minWidth: 260
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5
  },
  badgeSub: {
    fontSize: 12
  },
  bannerTitle: {
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: -0.3
  },
  bannerSub: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
    maxWidth: 560
  },
  headerActions: {
    alignSelf: "center"
  },
  staffNavBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1
  },
  staffNavBtnText: {
    fontSize: 12.5,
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
  rowFields: {
    flexDirection: "row",
    gap: 12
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
  branchesGrid: {
    gap: 16
  },
  branchCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    shadowColor: "#0F172A",
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1
  },
  branchHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  branchIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center"
  },
  branchTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap"
  },
  branchName: {
    fontSize: 16,
    fontWeight: "800"
  },
  cityTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1
  },
  cityTagText: {
    fontSize: 10.5,
    fontWeight: "800"
  },
  branchSubText: {
    fontSize: 12,
    marginTop: 2
  },
  actionBtnGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  editIconBtn: {
    padding: 6
  },
  deleteBtn: {
    padding: 6
  },
  branchDetailsBox: {
    marginTop: 14,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  detailText: {
    fontSize: 12.5,
    flex: 1
  },
  staffSection: {
    marginTop: 12,
    paddingTop: 10,
    gap: 8
  },
  staffSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  staffCountRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  staffCountText: {
    fontSize: 12,
    fontWeight: "700"
  },
  assignLink: {
    paddingVertical: 2
  },
  assignLinkText: {
    fontSize: 12,
    fontWeight: "700"
  },
  staffTagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4
  },
  staffChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1
  },
  staffChipName: {
    fontSize: 11.5,
    fontWeight: "700"
  },
  staffChipRole: {
    fontSize: 10.5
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
    paddingHorizontal: 16,
    borderRadius: 8
  },
  saveEditBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800"
  },
  cancelEditBtn: {
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1
  },
  cancelEditText: {
    fontSize: 13,
    fontWeight: "700"
  }
});