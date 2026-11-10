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
  useWindowDimensions
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Branch, loadBranches, loadSession, saveBranch, deleteBranch, AppUser } from "../data/store";
import { useTheme } from "../lib/Theme";
import { Navbar } from "../lib/Navbar";
import { BottomBar } from "../lib/BottomBar";

export default function AdminBranches() {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;

  const [user, setUser] = useState<AppUser | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);

  // Form states
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  const refresh = async () => {
    const list = await loadBranches();
    setBranches(list);
  };

  useEffect(() => {
    loadSession().then(session => {
      if (session?.role !== "super_admin") {
        router.replace("/");
        return;
      }
      setUser(session);
    });
    refresh();
  }, []);

  const handleAddBranch = async () => {
    if (!name.trim() || !city.trim()) {
      Alert.alert("Input required", "Please enter both branch name and city.");
      return;
    }

    const newBranch: Branch = {
      id: `br-${Date.now().toString().slice(-4)}`,
      name: name.trim(),
      city: city.trim(),
      active: true,
      phone: phone.trim() || "+91 98200 11223",
      address: address.trim() || `${city} Main Showroom Hub`
    };

    await saveBranch(newBranch);
    setName("");
    setCity("");
    setPhone("");
    setAddress("");
    setShowAddForm(false);
    await refresh();
    Alert.alert("Branch Added", `${newBranch.name} is now available for staff assignment.`);
  };

  const handleDelete = (branch: Branch) => {
    Alert.alert(
      "Delete Branch",
      `Are you sure you want to delete ${branch.name}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteBranch(branch.id);
            await refresh();
          }
        }
      ]
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar
        user={user}
        title="Dealership Branches"
        showBack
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

      <ScrollView
        contentContainerStyle={[
          styles.scrollContainer,
          isDesktop && styles.desktopContainer
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Add Branch Card */}
        {showAddForm && (
          <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.formHeader}>
              <Ionicons name="business" size={20} color={colors.primary} />
              <Text style={[styles.formTitle, { color: colors.ink }]}>New Showroom or Service Hub</Text>
            </View>

            <View style={styles.formGrid}>
              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Branch Name *</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="e.g. Autobahn Central Flagship"
                  placeholderTextColor={colors.muted}
                  value={name}
                  onChangeText={setName}
                />
              </View>

              <View style={styles.rowFields}>
                <View style={[styles.formField, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>City *</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="e.g. Mumbai, Pune, Thane"
                    placeholderTextColor={colors.muted}
                    value={city}
                    onChangeText={setCity}
                  />
                </View>

                <View style={[styles.formField, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>Phone Number</Text>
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
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Showroom Address</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="Street address, landmark..."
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
          {branches.map(branch => (
            <View
              key={branch.id}
              style={[styles.branchCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <View style={styles.branchHeader}>
                <View style={[styles.branchIconBox, { backgroundColor: colors.infoLight }]}>
                  <Ionicons name="business" size={24} color={colors.info} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.branchName, { color: colors.ink }]}>{branch.name}</Text>
                  <Text style={[styles.branchCity, { color: colors.muted }]}>
                    {branch.city} • Active Showroom
                  </Text>
                </View>

                <Pressable
                  style={styles.deleteBtn}
                  onPress={() => handleDelete(branch)}
                >
                  <Ionicons name="trash-outline" size={16} color="#DC2626" />
                </Pressable>
              </View>

              <View style={[styles.branchDetailsBox, { backgroundColor: colors.surfaceSubtle }]}>
                {branch.phone && (
                  <View style={styles.detailRow}>
                    <Ionicons name="call-outline" size={14} color={colors.muted} />
                    <Text style={[styles.detailText, { color: colors.ink }]}>{branch.phone}</Text>
                  </View>
                )}
                {branch.address && (
                  <View style={styles.detailRow}>
                    <Ionicons name="location-outline" size={14} color={colors.muted} />
                    <Text style={[styles.detailText, { color: colors.ink }]}>{branch.address}</Text>
                  </View>
                )}
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      <BottomBar user={user} />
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
    gap: 14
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
  branchName: {
    fontSize: 16,
    fontWeight: "800"
  },
  branchCity: {
    fontSize: 12,
    marginTop: 2
  },
  deleteBtn: {
    padding: 6
  },
  branchDetailsBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    gap: 6
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  detailText: {
    fontSize: 12
  }
});
