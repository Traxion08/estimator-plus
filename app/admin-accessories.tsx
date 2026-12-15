import { useEffect, useMemo, useState } from "react";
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
  Image,
  Modal
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Accessory,
  addAccessory,
  loadAccessories,
  loadSession,
  saveAccessory,
  deleteAccessory,
  loadVehicles,
  Vehicle,
  AppUser
} from "../data/store";
import { useTheme } from "../lib/Theme";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { customAlert } from "../lib/CustomAlert";
import { BottomBar } from "../lib/BottomBar";
import { formatINR } from "../lib/QuotationPdf";
import { pickAccessoryImage } from "../lib/accessoryImage";

const numeric = (val: string) => val.replace(/[^0-9.]/g, "");

export default function Accessories() {
  const { colors, mode } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();

  const [user, setUser] = useState<AppUser | null>(null);
  const [items, setItems] = useState<Accessory[]>([]);
  const [vehiclesList, setVehiclesList] = useState<Vehicle[]>([]);
  const [allowed, setAllowed] = useState(false);

  // New Accessory form states
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [category, setCategory] = useState("Interior");
  const [price, setPrice] = useState("");
  const [install, setInstall] = useState("0");
  const [gst, setGst] = useState("18");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  // Edit in-place state
  const [editingId, setEditingId] = useState<string | number | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [editInstall, setEditInstall] = useState("");
  const [editGst, setEditGst] = useState("");
  const [editImageUrl, setEditImageUrl] = useState("");
  const [previewItem, setPreviewItem] = useState<Accessory | null>(null);

  // Search & Filter
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const refresh = async () => {
    const loaded = await loadAccessories();
    setItems([...loaded]);
  };

  useEffect(() => {
    Promise.all([loadSession(), loadAccessories(), loadVehicles()]).then(
      ([session, loadedAccessories, loadedVehicles]) => {
        const canManage = session?.role === "super_admin" || session?.canManageAccessoryPrices;
        if (!canManage) {
          router.replace("/");
          return;
        }
        setUser(session);
        setAllowed(true);
        setItems(loadedAccessories);
        setVehiclesList(loadedVehicles);
      }
    );
  }, []);

  const handleAdd = async () => {
    const selling = Number(price);
    const fitment = Number(install) || 0;
    const tax = Number(gst) || 18;

    if (!name.trim() || !category.trim() || !Number.isFinite(selling) || selling < 0) {
      customAlert("Incomplete Form", "Please enter an accessory name, category, and valid selling price.", undefined, "warning");
      return;
    }

    const autoCode = code.trim() || `ACC-${Date.now().toString().slice(-4)}`;
    const newAccessory: Accessory = {
      id: Date.now(),
      name: name.trim(),
      code: autoCode,
      category: category.trim(),
      price: selling,
      install: fitment,
      gst: tax,
      vehicleIds: vehiclesList.map(v => v.id),
      description: description.trim(),
      imageUrl: imageUrl.trim() || undefined
    };

    await addAccessory(newAccessory);
    setName("");
    setCode("");
    setPrice("");
    setInstall("0");
    setDescription("");
    setImageUrl("");
    setShowAddForm(false);
    await refresh();
    customAlert("Accessory Added", `${newAccessory.name} has been added to master catalog.`, undefined, "success");
  };

  const beginEdit = (item: Accessory) => {
    setEditingId(item.id);
    setEditPrice(String(item.price));
    setEditInstall(String(item.install));
    setEditGst(String(item.gst));
    setEditImageUrl(item.imageUrl || "");
  };

  const saveEdit = async (item: Accessory) => {
    const selling = Number(editPrice);
    const fitment = Number(editInstall);
    const tax = Number(editGst);

    if (!Number.isFinite(selling) || selling < 0 || !Number.isFinite(fitment) || fitment < 0) {
      customAlert("Invalid Input", "Selling price and fitment charges must be positive numbers.", undefined, "warning");
      return;
    }

    const updated: Accessory = {
      ...item,
      price: selling,
      install: fitment,
      gst: tax,
      imageUrl: editImageUrl.trim() || undefined
    };

    await saveAccessory(updated);
    setEditingId(null);
    await refresh();
    customAlert("Accessory Updated", `${item.name} pricing updated successfully.`, undefined, "success");
  };

  const handleDelete = (item: Accessory) => {
    customAlert(
      "Delete Accessory",
      `Are you sure you want to delete ${item.name} from master catalog?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteAccessory(item.id);
            await refresh();
          }
        }
      ],
      "warning"
    );
  };

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach(i => {
      if (i.category) set.add(i.category);
    });
    return ["all", ...Array.from(set).sort()];
  }, [items]);

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(i => {
      const text = `${i.name} ${i.code} ${i.category}`.toLowerCase();
      const matchesQuery = !q || text.includes(q);
      const matchesCat = categoryFilter === "all" || i.category === categoryFilter;
      return matchesQuery && matchesCat;
    });
  }, [items, query, categoryFilter]);

  if (!allowed) return <View style={[styles.screen, { backgroundColor: colors.background }]} />;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar
        user={user}
        title="Accessory Master"
        showBack
        scrollY={scrollY}
        rightAction={
          <Pressable
            style={[styles.addToggleBtn, { backgroundColor: colors.primary }]}
            onPress={() => setShowAddForm(v => !v)}
          >
            <Ionicons name={showAddForm ? "close" : "add"} size={16} color="#FFFFFF" />
            <Text style={styles.addToggleBtnText}>{showAddForm ? "Cancel" : "Add Item"}</Text>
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
        {/* Add Accessory Form */}
        {showAddForm && (
          <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.formHeader}>
              <Ionicons name="construct" size={20} color={colors.primary} />
              <Text style={[styles.formTitle, { color: colors.ink }]}>New Genuine Accessory</Text>
            </View>

            <View style={styles.formGrid}>
              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Accessory Name *</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="e.g. 7D All-Weather Floor Mats"
                  placeholderTextColor={colors.muted}
                  value={name}
                  onChangeText={setName}
                />
              </View>

              <View style={styles.rowFields}>
                <View style={[styles.formField, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>Part SKU Code</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="e.g. MAT-7D-01"
                    placeholderTextColor={colors.muted}
                    value={code}
                    onChangeText={setCode}
                  />
                </View>
                <View style={[styles.formField, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>Category</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="Interior, Exterior, Electronics..."
                    placeholderTextColor={colors.muted}
                    value={category}
                    onChangeText={setCategory}
                  />
                </View>
              </View>

              <View style={styles.rowFields}>
                <View style={[styles.formField, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>Selling Price (₹) *</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="e.g. 4500"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    value={price}
                    onChangeText={v => setPrice(numeric(v))}
                  />
                </View>
                <View style={[styles.formField, { flex: 1 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>Fitment Labor (₹)</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="0"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    value={install}
                    onChangeText={v => setInstall(numeric(v))}
                  />
                </View>
                <View style={[styles.formField, { width: 110 }]}>
                  <Text style={[styles.fieldLabel, { color: colors.ink }]}>GST %</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                    placeholder="18"
                    placeholderTextColor={colors.muted}
                    keyboardType="numeric"
                    value={gst}
                    onChangeText={v => setGst(numeric(v))}
                  />
                </View>
              </View>

              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <Text style={{ fontSize: 11.5, color: colors.muted, fontWeight: "700" }}>
                  GST Slabs:
                </Text>
                {["5", "12", "18", "28"].map(rate => (
                  <Pressable
                    key={rate}
                    onPress={() => setGst(rate)}
                    style={[
                      styles.catTab,
                      {
                        paddingVertical: 4,
                        paddingHorizontal: 10,
                        backgroundColor: gst === rate ? colors.primary : colors.surfaceSubtle,
                        borderColor: gst === rate ? colors.primary : colors.border
                      }
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: "700", color: gst === rate ? "#FFFFFF" : colors.ink }}>
                      {rate}%
                    </Text>
                  </Pressable>
                ))}
                <Text style={{ fontSize: 11, color: colors.muted }}>
                  (CGST {(Number(gst) || 0) / 2}% + SGST {(Number(gst) || 0) / 2}% | IGST {Number(gst) || 0}%)
                </Text>
              </View>

              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Description</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                  placeholder="Material specs, OEM fitment details..."
                  placeholderTextColor={colors.muted}
                  value={description}
                  onChangeText={setDescription}
                />
              </View>

              <View style={styles.formField}>
                <Text style={[styles.fieldLabel, { color: colors.ink }]}>Accessory Photo</Text>
                <View style={styles.photoPickerRow}>
                  {imageUrl ? (
                    <Image source={{ uri: imageUrl }} style={styles.formPhotoThumb} />
                  ) : (
                    <View style={[styles.formPhotoPlaceholder, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                      <Ionicons name="image-outline" size={22} color={colors.muted} />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 8 }}>
                    <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                      <Pressable
                        style={[styles.photoPickBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                        onPress={async () => {
                          const picked = await pickAccessoryImage();
                          if (picked) setImageUrl(picked);
                        }}
                      >
                        <Ionicons name="camera-outline" size={16} color={colors.primary} />
                        <Text style={[styles.photoPickBtnText, { color: colors.primary }]}>
                          {imageUrl ? "Change Photo" : "Upload Photo"}
                        </Text>
                      </Pressable>
                      {imageUrl ? (
                        <Pressable
                          style={[styles.photoPickBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                          onPress={() => setImageUrl("")}
                        >
                          <Ionicons name="trash-outline" size={15} color="#DC2626" />
                          <Text style={[styles.photoPickBtnText, { color: "#DC2626" }]}>Remove</Text>
                        </Pressable>
                      ) : null}
                    </View>
                    <TextInput
                      style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                      placeholder="Or paste image URL (https://...)"
                      placeholderTextColor={colors.muted}
                      value={imageUrl.startsWith("data:") ? "" : imageUrl}
                      onChangeText={setImageUrl}
                      autoCapitalize="none"
                    />
                  </View>
                </View>
              </View>
            </View>

            <Pressable
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
              onPress={handleAdd}
            >
              <Ionicons name="checkmark" size={18} color="#FFFFFF" />
              <Text style={styles.saveBtnText}>Save Accessory</Text>
            </Pressable>
          </View>
        )}

        {/* Toolbar: Search & Categories */}
        <View style={styles.toolbar}>
          <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="search" size={18} color={colors.muted} />
            <TextInput
              style={[styles.searchInput, { color: colors.ink }]}
              placeholder="Search by accessory name, SKU or category..."
              placeholderTextColor={colors.muted}
              value={query}
              onChangeText={setQuery}
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery("")}>
                <Ionicons name="close-circle" size={18} color={colors.muted} />
              </Pressable>
            )}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catScroll}>
            {categories.map(cat => {
              const isActive = categoryFilter === cat;
              return (
                <Pressable
                  key={cat}
                  style={[
                    styles.catTab,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                    isActive && { backgroundColor: colors.primary, borderColor: colors.primary }
                  ]}
                  onPress={() => setCategoryFilter(cat)}
                >
                  <Text
                    style={[
                      styles.catTabText,
                      { color: isActive ? "#FFFFFF" : colors.inkSecondary }
                    ]}
                  >
                    {cat === "all" ? "All Categories" : cat}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Accessory Cards Grid */}
        <View style={styles.itemsGrid}>
          {visibleItems.map(item => {
            const isEditing = editingId !== null && String(editingId) === String(item.id);
            return (
              <View
                key={item.id}
                style={[
                  styles.itemCard,
                  { backgroundColor: colors.surface, borderColor: colors.border }
                ]}
              >
                {isEditing ? (
                  /* In-Place Price Editor */
                  <View style={styles.editContainer}>
                    <Text style={[styles.editItemTitle, { color: colors.ink }]}>
                      Editing: {item.name}
                    </Text>

                    <View style={styles.rowFields}>
                      <View style={[styles.formField, { flex: 1 }]}>
                        <Text style={[styles.fieldLabel, { color: colors.muted }]}>Selling Price (₹)</Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                          value={editPrice}
                          onChangeText={v => setEditPrice(numeric(v))}
                          keyboardType="numeric"
                        />
                      </View>
                      <View style={[styles.formField, { flex: 1 }]}>
                        <Text style={[styles.fieldLabel, { color: colors.muted }]}>Fitment (₹)</Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                          value={editInstall}
                          onChangeText={v => setEditInstall(numeric(v))}
                          keyboardType="numeric"
                        />
                      </View>
                      <View style={[styles.formField, { width: 80 }]}>
                        <Text style={[styles.fieldLabel, { color: colors.muted }]}>GST %</Text>
                        <TextInput
                          style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                          value={editGst}
                          onChangeText={v => setEditGst(numeric(v))}
                          keyboardType="numeric"
                        />
                      </View>
                    </View>

                    <View style={styles.formField}>
                      <Text style={[styles.fieldLabel, { color: colors.muted }]}>Accessory Photo</Text>
                      <View style={styles.photoPickerRow}>
                        {editImageUrl ? (
                          <Image source={{ uri: editImageUrl }} style={styles.formPhotoThumb} />
                        ) : (
                          <View style={[styles.formPhotoPlaceholder, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                            <Ionicons name="image-outline" size={20} color={colors.muted} />
                          </View>
                        )}
                        <View style={{ flex: 1, gap: 6 }}>
                          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                            <Pressable
                              style={[styles.photoPickBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                              onPress={async () => {
                                const picked = await pickAccessoryImage();
                                if (picked) setEditImageUrl(picked);
                              }}
                            >
                              <Ionicons name="camera-outline" size={15} color={colors.primary} />
                              <Text style={[styles.photoPickBtnText, { color: colors.primary }]}>
                                {editImageUrl ? "Change Photo" : "Upload Photo"}
                              </Text>
                            </Pressable>
                            {editImageUrl ? (
                              <Pressable
                                style={[styles.photoPickBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                                onPress={() => setEditImageUrl("")}
                              >
                                <Ionicons name="trash-outline" size={14} color="#DC2626" />
                                <Text style={[styles.photoPickBtnText, { color: "#DC2626" }]}>Remove</Text>
                              </Pressable>
                            ) : null}
                          </View>
                          <TextInput
                            style={[styles.input, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }]}
                            placeholder="Or paste image URL (https://...)"
                            placeholderTextColor={colors.muted}
                            value={editImageUrl.startsWith("data:") ? "" : editImageUrl}
                            onChangeText={setEditImageUrl}
                            autoCapitalize="none"
                          />
                        </View>
                      </View>
                    </View>

                    <View style={styles.editActions}>
                      <Pressable
                        style={[styles.saveEditBtn, { backgroundColor: colors.primary }]}
                        onPress={() => saveEdit(item)}
                      >
                        <Ionicons name="checkmark" size={16} color="#FFFFFF" />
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
                  /* Standard Display Mode */
                  <View style={styles.itemDisplayRow}>
                    <Pressable
                      onPress={() => item.imageUrl && setPreviewItem(item)}
                      style={[
                        styles.listThumbWrap,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }
                      ]}
                    >
                      {item.imageUrl ? (
                        <Image source={{ uri: item.imageUrl }} style={styles.listThumbImg} />
                      ) : (
                        <Ionicons name="image-outline" size={22} color={colors.muted} />
                      )}
                    </Pressable>

                    <View style={styles.itemInfo}>
                      <View style={styles.catRow}>
                        <View style={[styles.pillBadge, { backgroundColor: colors.surfaceSubtle }]}>
                          <Text style={[styles.pillBadgeText, { color: colors.inkSecondary }]}>
                            {item.category}
                          </Text>
                        </View>
                        <Text style={[styles.skuCode, { color: colors.muted }]}>{item.code}</Text>
                      </View>

                      <Text style={[styles.itemName, { color: colors.ink }]}>{item.name}</Text>
                      {item.description ? (
                        <Text style={[styles.itemDesc, { color: colors.muted }]} numberOfLines={2}>
                          {item.description}
                        </Text>
                      ) : null}

                      <View style={styles.pricingPills}>
                        <Text style={[styles.priceTag, { color: colors.primary }]}>
                          Part: {formatINR(item.price)}
                        </Text>
                        <Text style={[styles.installTag, { color: colors.muted }]}>
                          Fitment: {item.install > 0 ? formatINR(item.install) : "Free"}
                        </Text>
                        <Text style={[styles.gstTag, { color: colors.muted }]}>GST {item.gst}%</Text>
                      </View>
                    </View>

                    <View style={styles.actionButtonsCol}>
                      <Pressable
                        style={[styles.editPriceBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                        onPress={() => beginEdit(item)}
                      >
                        <Ionicons name="pencil" size={14} color={colors.primary} />
                        <Text style={[styles.editPriceBtnText, { color: colors.primary }]}>
                          Edit Price
                        </Text>
                      </Pressable>

                      <Pressable
                        style={[styles.deleteItemBtn, { backgroundColor: colors.surfaceSubtle }]}
                        onPress={() => handleDelete(item)}
                      >
                        <Ionicons name="trash-outline" size={16} color="#DC2626" />
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </Animated.ScrollView>

      <BottomBar user={user} />

      {/* Full-Screen Photo Preview Modal */}
      <Modal
        visible={Boolean(previewItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewItem(null)}
      >
        <View style={styles.previewBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPreviewItem(null)} />
          {previewItem ? (
            <View style={[styles.previewCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.previewHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.previewTitle, { color: colors.ink }]} numberOfLines={1}>
                    {previewItem.name}
                  </Text>
                  <Text style={[styles.previewSub, { color: colors.muted }]}>
                    {previewItem.category} • {previewItem.code} • {formatINR(previewItem.price)}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setPreviewItem(null)}
                  style={[styles.previewCloseBtn, { backgroundColor: colors.surfaceSubtle }]}
                >
                  <Ionicons name="close" size={18} color={colors.ink} />
                </Pressable>
              </View>
              {previewItem.imageUrl ? (
                <Image
                  source={{ uri: previewItem.imageUrl }}
                  style={styles.previewFullImage}
                  resizeMode="contain"
                />
              ) : null}
              {previewItem.description ? (
                <Text style={[styles.previewDesc, { color: colors.inkSecondary }]}>
                  {previewItem.description}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </Modal>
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
    gap: 4,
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
  toolbar: {
    gap: 12,
    marginBottom: 16
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0
  },
  catScroll: {
    gap: 8,
    paddingVertical: 2
  },
  catTab: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1
  },
  catTabText: {
    fontSize: 12,
    fontWeight: "700"
  },
  itemsGrid: {
    gap: 12
  },
  itemCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    shadowColor: "#0F172A",
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1
  },
  itemDisplayRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14
  },
  itemInfo: {
    flex: 1
  },
  catRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4
  },
  pillBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  pillBadgeText: {
    fontSize: 10,
    fontWeight: "700"
  },
  skuCode: {
    fontSize: 11,
    fontWeight: "600"
  },
  itemName: {
    fontSize: 16,
    fontWeight: "800"
  },
  itemDesc: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16
  },
  pricingPills: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
    flexWrap: "wrap"
  },
  priceTag: {
    fontSize: 13,
    fontWeight: "800"
  },
  installTag: {
    fontSize: 12,
    fontWeight: "600"
  },
  gstTag: {
    fontSize: 12,
    fontWeight: "600"
  },
  actionButtonsCol: {
    alignItems: "flex-end",
    gap: 8
  },
  editPriceBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1
  },
  editPriceBtnText: {
    fontSize: 12,
    fontWeight: "700"
  },
  deleteItemBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center"
  },
  editContainer: {
    gap: 10
  },
  editItemTitle: {
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 4
  },
  editActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 6
  },
  saveEditBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8
  },
  saveEditBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  cancelEditBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1
  },
  cancelEditText: {
    fontSize: 12,
    fontWeight: "700"
  },
  photoPickerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  formPhotoThumb: {
    width: 68,
    height: 68,
    borderRadius: 12,
    backgroundColor: "#0F172A"
  },
  formPhotoPlaceholder: {
    width: 68,
    height: 68,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center"
  },
  photoPickBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1
  },
  photoPickBtnText: {
    fontSize: 12,
    fontWeight: "700"
  },
  listThumbWrap: {
    width: 60,
    height: 60,
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center"
  },
  listThumbImg: {
    width: "100%",
    height: "100%"
  },
  previewBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20
  },
  previewCard: {
    width: "100%",
    maxWidth: 460,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12
  },
  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  previewTitle: {
    fontSize: 16,
    fontWeight: "800"
  },
  previewSub: {
    fontSize: 12,
    marginTop: 2
  },
  previewCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center"
  },
  previewFullImage: {
    width: "100%",
    height: 280,
    borderRadius: 12,
    backgroundColor: "#0F172A"
  },
  previewDesc: {
    fontSize: 13,
    lineHeight: 18
  }
});
