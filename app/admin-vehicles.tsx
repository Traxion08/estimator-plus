import { useEffect, useState, useMemo } from "react";
import { router } from "expo-router";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  Animated,
  Alert
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Vehicle,
  loadVehicles,
  saveVehicle,
  deleteVehicle,
  loadSession,
  AppUser
} from "../data/store";
import { useTheme } from "../lib/Theme";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { customAlert } from "../lib/CustomAlert";
import { BottomBar } from "../lib/BottomBar";

export default function Vehicles() {
  const { colors, mode } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();

  const [user, setUser] = useState<AppUser | null>(null);
  const [vehiclesList, setVehiclesList] = useState<Vehicle[]>([]);
  const [search, setSearch] = useState("");

  // Form states
  const [model, setModel] = useState("");
  const [variant, setVariant] = useState("");
  const [year, setYear] = useState("2026");
  const [category, setCategory] = useState<Vehicle["category"]>("SUV");
  const [fuel, setFuel] = useState<Vehicle["fuel"]>("Diesel");
  const [transmission, setTransmission] = useState<Vehicle["transmission"]>("Automatic");
  const [showAddForm, setShowAddForm] = useState(false);

  const refresh = async () => {
    const items = await loadVehicles();
    setVehiclesList(items);
  };

  useEffect(() => {
    loadSession().then(session => {
      if (!session || session.role === "user") {
        router.replace("/");
        return;
      }
      setUser(session);
    });
    refresh();
  }, []);

  const handleAddVehicle = async () => {
    if (!model.trim() || !variant.trim()) {
      customAlert("Incomplete Fields", "Please enter both vehicle model name and variant.", undefined, "warning");
      return;
    }

    const newVehicle: Vehicle = {
      id: Date.now(),
      model: model.trim(),
      variant: variant.trim(),
      year: Number(year) || 2026,
      category,
      fuel,
      transmission,
      active: true
    };

    await saveVehicle(newVehicle);
    setModel("");
    setVariant("");
    setShowAddForm(false);
    await refresh();
    customAlert("Vehicle Added", `${newVehicle.model} ${newVehicle.variant} added to master catalog.`, undefined, "success");
  };

  const handleDelete = (v: Vehicle) => {
    customAlert(
      "Delete Vehicle",
      `Are you sure you want to remove ${v.model} ${v.variant} from master data?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteVehicle(v.id);
            await refresh();
          }
        }
      ],
      "warning"
    );
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return vehiclesList;
    return vehiclesList.filter(
      v =>
        v.model.toLowerCase().includes(q) ||
        v.variant.toLowerCase().includes(q) ||
        (v.category && v.category.toLowerCase().includes(q))
    );
  }, [vehiclesList, search]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar
        user={user}
        title="Vehicle Master"
        showBack
        scrollY={scrollY}
        rightAction={
          <Pressable
            style={[styles.addToggleBtn, { backgroundColor: colors.primary }]}
            onPress={() => setShowAddForm(v => !v)}
          >
            <Ionicons name={showAddForm ? "close" : "add"} size={16} color="#FFFFFF" />
            <Text style={styles.addToggleBtnText}>{showAddForm ? "Cancel" : "Add Model"}</Text>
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
        {/* Add Vehicle Card */}
        {showAddForm && (
          <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.formHeader}>
              <Ionicons name="car-sport" size={20} color={colors.primary} />
              <Text style={[styles.formTitle, { color: colors.ink }]}>New Mahindra Vehicle</Text>
            </View>

            <View style={styles.formGrid}>
              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Model Name *</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="e.g. Scorpio N, Thar Roxx, XUV 3XO"
                  placeholderTextColor={colors.muted}
                  value={model}
                  onChangeText={setModel}
                />
              </View>

              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Variant Name *</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="e.g. Z8 Diesel AT 4WD, AX7L"
                  placeholderTextColor={colors.muted}
                  value={variant}
                  onChangeText={setVariant}
                />
              </View>

              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Model Year</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="2026"
                  placeholderTextColor={colors.muted}
                  keyboardType="numeric"
                  value={year}
                  onChangeText={setYear}
                />
              </View>

              {/* Segment / Category */}
              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Segment</Text>
                <View style={styles.optionsRow}>
                  {(["SUV", "Compact SUV", "Off-Road", "MUV"] as const).map(cat => (
                    <Pressable
                      key={cat}
                      style={[
                        styles.chip,
                        { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                        category === cat && { backgroundColor: colors.primary, borderColor: colors.primary }
                      ]}
                      onPress={() => setCategory(cat)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: category === cat ? "#FFFFFF" : colors.ink }
                        ]}
                      >
                        {cat}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Fuel Type */}
              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Fuel Type</Text>
                <View style={styles.optionsRow}>
                  {(["Diesel", "Petrol", "Electric"] as const).map(f => (
                    <Pressable
                      key={f}
                      style={[
                        styles.chip,
                        { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                        fuel === f && { backgroundColor: colors.primary, borderColor: colors.primary }
                      ]}
                      onPress={() => setFuel(f)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: fuel === f ? "#FFFFFF" : colors.ink }
                        ]}
                      >
                        {f}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Transmission */}
              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Transmission</Text>
                <View style={styles.optionsRow}>
                  {(["Automatic", "Manual"] as const).map(t => (
                    <Pressable
                      key={t}
                      style={[
                        styles.chip,
                        { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                        transmission === t && { backgroundColor: colors.primary, borderColor: colors.primary }
                      ]}
                      onPress={() => setTransmission(t)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: transmission === t ? "#FFFFFF" : colors.ink }
                        ]}
                      >
                        {t}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>

            <Pressable
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
              onPress={handleAddVehicle}
            >
              <Ionicons name="checkmark" size={18} color="#FFFFFF" />
              <Text style={styles.saveBtnText}>Save Vehicle Model</Text>
            </Pressable>
          </View>
        )}

        {/* Search Bar */}
        <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            style={[styles.searchInput, { color: colors.ink }]}
            placeholder="Search vehicles by model or variant..."
            placeholderTextColor={colors.muted}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </Pressable>
          )}
        </View>

        {/* Vehicles List */}
        <View style={styles.list}>
          {filtered.map(v => (
            <View
              key={v.id}
              style={[styles.vehicleRow, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <View style={[styles.carIconBox, { backgroundColor: colors.surfaceSubtle }]}>
                <Ionicons name="car-sport" size={24} color={colors.primary} />
              </View>

              <View style={styles.vDetails}>
                <View style={styles.vTitleRow}>
                  <Text style={[styles.vModelText, { color: colors.ink }]}>{v.model}</Text>
                  <View style={[styles.activePill, { backgroundColor: colors.successLight }]}>
                    <Text style={[styles.activePillText, { color: colors.success }]}>ACTIVE</Text>
                  </View>
                </View>
                <Text style={[styles.vVariantText, { color: colors.muted }]}>{v.variant}</Text>

                <View style={styles.pillRow}>
                  <View style={[styles.vTag, { backgroundColor: colors.surfaceSubtle }]}>
                    <Text style={[styles.vTagText, { color: colors.inkSecondary }]}>
                      {v.year}
                    </Text>
                  </View>
                  {v.category && (
                    <View style={[styles.vTag, { backgroundColor: colors.surfaceSubtle }]}>
                      <Text style={[styles.vTagText, { color: colors.inkSecondary }]}>
                        {v.category}
                      </Text>
                    </View>
                  )}
                  {v.fuel && (
                    <View style={[styles.vTag, { backgroundColor: colors.surfaceSubtle }]}>
                      <Text style={[styles.vTagText, { color: colors.inkSecondary }]}>
                        {v.fuel}
                      </Text>
                    </View>
                  )}
                  {v.transmission && (
                    <View style={[styles.vTag, { backgroundColor: colors.surfaceSubtle }]}>
                      <Text style={[styles.vTagText, { color: colors.inkSecondary }]}>
                        {v.transmission}
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              <Pressable
                style={[styles.deleteBtn, { backgroundColor: colors.surfaceSubtle }]}
                onPress={() => handleDelete(v)}
                accessibilityLabel="Delete vehicle"
              >
                <Ionicons name="trash-outline" size={18} color="#DC2626" />
              </Pressable>
            </View>
          ))}
        </View>
      </Animated.ScrollView>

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
  formField: {
    gap: 6
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "700"
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14
  },
  optionsRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap"
  },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1
  },
  chipText: {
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
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0
  },
  list: {
    gap: 10
  },
  vehicleRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 14,
    shadowColor: "#0F172A",
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1
  },
  carIconBox: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center"
  },
  vDetails: {
    flex: 1
  },
  vTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  vModelText: {
    fontSize: 16,
    fontWeight: "800"
  },
  activePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  activePillText: {
    fontSize: 9,
    fontWeight: "900"
  },
  vVariantText: {
    fontSize: 12.5,
    marginTop: 2
  },
  pillRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 6,
    flexWrap: "wrap"
  },
  vTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5
  },
  vTagText: {
    fontSize: 10,
    fontWeight: "700"
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center"
  }
});
