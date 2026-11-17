import { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  TextInput,
  useWindowDimensions,
  Platform,
  Alert
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  Accessory,
  Vehicle,
  loadAccessories,
  loadVehicles,
  loadSession,
  AppUser,
  subscribeToRealtime
} from "../data/store";
import { useTheme } from "../lib/Theme";
import { Navbar } from "../lib/Navbar";
import { customAlert } from "../lib/CustomAlert";
import { BottomBar } from "../lib/BottomBar";
import { formatINR, printQuotation } from "../lib/QuotationPdf";
import { GeminiAdvisorModal } from "../lib/GeminiAdvisorModal";
import { GeminiCrossSellCard } from "../lib/GeminiCrossSellCard";
import * as Linking from "expo-linking";

export default function Estimate() {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const isTablet = width >= 768;

  const [user, setUser] = useState<AppUser | null>(null);
  const [vehiclesList, setVehiclesList] = useState<Vehicle[]>([]);
  const [accessoryList, setAccessoryList] = useState<Accessory[]>([]);

  const [selectedVehicleId, setSelectedVehicleId] = useState<string | number>("");
  const [selectedItems, setSelectedItems] = useState<Record<string, number>>({});
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [vehicleSearch, setVehicleSearch] = useState("");
  const [discountAmount, setDiscountAmount] = useState<string>("0");
  const [geminiModalVisible, setGeminiModalVisible] = useState(false);

  const handleApplyGeminiPackage = (packageItems: Record<string, number>) => {
    setSelectedItems(prev => ({
      ...prev,
      ...packageItems
    }));
  };

  const handleAddCrossSellItem = (id: number | string) => {
    updateQuantity(id, 1);
  };

  useEffect(() => {
    loadSession().then(setUser);
    loadVehicles().then(items => {
      setVehiclesList(items);
      if (items.length > 0 && !items.some(v => String(v.id) === String(selectedVehicleId))) {
        setSelectedVehicleId(items[0].id);
      }
    });
    loadAccessories().then(setAccessoryList);

    // Live real-time sync with Supabase
    const unsubscribe = subscribeToRealtime((table) => {
      if (table === "vehicles") {
        loadVehicles().then(items => {
          setVehiclesList(items);
          if (items.length > 0 && !items.some(v => String(v.id) === String(selectedVehicleId))) {
            setSelectedVehicleId(items[0].id);
          }
        });
      }
      if (table === "accessories") {
        loadAccessories().then(setAccessoryList);
      }
    });

    return unsubscribe;
  }, [selectedVehicleId]);

  const selectedVehicle = useMemo(
    () => vehiclesList.find(v => String(v.id) === String(selectedVehicleId)) || vehiclesList[0],
    [vehiclesList, selectedVehicleId]
  );

  // Compatible accessories for selected vehicle
  const compatibleAccessories = useMemo(() => {
    if (!selectedVehicleId) return accessoryList;
    return accessoryList.filter(
      a => !a.vehicleIds || a.vehicleIds.length === 0 || a.vehicleIds.map(String).includes(String(selectedVehicleId))
    );
  }, [accessoryList, selectedVehicleId]);

  // Categories list
  const categories = useMemo(() => {
    const set = new Set<string>();
    compatibleAccessories.forEach(a => {
      if (a.category) set.add(a.category);
    });
    return ["all", ...Array.from(set).sort()];
  }, [compatibleAccessories]);

  // Filtered accessories
  const filteredAccessories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return compatibleAccessories.filter(a => {
      const matchesSearch =
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        (a.category && a.category.toLowerCase().includes(q));
      const matchesCat = activeCategory === "all" || a.category === activeCategory;
      return matchesSearch && matchesCat;
    });
  }, [compatibleAccessories, searchQuery, activeCategory]);

  // Filtered vehicles
  const filteredVehicles = useMemo(() => {
    const q = vehicleSearch.trim().toLowerCase();
    if (!q) return vehiclesList;
    return vehiclesList.filter(
      v =>
        v.model.toLowerCase().includes(q) ||
        v.variant.toLowerCase().includes(q) ||
        (v.category && v.category.toLowerCase().includes(q))
    );
  }, [vehiclesList, vehicleSearch]);

  // Toggle accessory
  const toggleItem = (id: string | number) => {
    const key = String(id);
    setSelectedItems(prev => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = 1;
      }
      return next;
    });
  };

  const updateQuantity = (id: string | number, delta: number) => {
    const key = String(id);
    setSelectedItems(prev => {
      const current = prev[key] || 0;
      const nextQty = current + delta;
      const next = { ...prev };
      if (nextQty <= 0) {
        delete next[key];
      } else {
        next[key] = nextQty;
      }
      return next;
    });
  };

  // Calculations
  const selectedList = useMemo(() => {
    return Object.keys(selectedItems)
      .map(idStr => {
        const accessory = accessoryList.find(a => String(a.id) === String(idStr));
        if (!accessory) return null;
        const variantSku = selectedVariants[idStr];
        const activeVariant =
          accessory.variants?.find(v => v.sku === variantSku) || accessory.variants?.[0];
        const effectiveAccessory: Accessory = activeVariant
          ? {
              ...accessory,
              name: `${accessory.name} (${activeVariant.color})`,
              code: activeVariant.sku || accessory.code,
              price: Number(activeVariant.price) || accessory.price,
            }
          : accessory;
        return {
          accessory: effectiveAccessory,
          quantity: selectedItems[idStr] || 1,
          selectedVariant: activeVariant,
        };
      })
      .filter(Boolean) as { accessory: Accessory; quantity: number; selectedVariant?: any }[];
  }, [selectedItems, accessoryList, selectedVariants]);

  const partsSubtotal = selectedList.reduce(
    (sum, item) => sum + item.accessory.price * item.quantity,
    0
  );

  const labourSubtotal = selectedList.reduce(
    (sum, item) => sum + item.accessory.install * item.quantity,
    0
  );

  const discount = Math.max(0, Number(discountAmount) || 0);

  const taxableAmount = Math.max(0, partsSubtotal + labourSubtotal - discount);
  const gstTotal = selectedList.reduce((sum, item) => {
    const base = (item.accessory.price + item.accessory.install) * item.quantity;
    return sum + (base * (item.accessory.gst || 18)) / 100;
  }, 0);

  const grandTotal = Math.round(taxableAmount + gstTotal);

  // Bundle Presets
  const applyPreset = (presetName: string) => {
    const newItems: Record<string, number> = { ...selectedItems };
    if (presetName === "protection") {
      compatibleAccessories.forEach(a => {
        if (
          a.category === "Protection" ||
          a.name.includes("Mat") ||
          a.name.includes("Mud") ||
          a.name.includes("Cover")
        ) {
          newItems[String(a.id)] = 1;
        }
      });
    } else if (presetName === "tech") {
      compatibleAccessories.forEach(a => {
        if (a.category === "Electronics" || a.name.includes("Camera") || a.name.includes("Charg")) {
          newItems[String(a.id)] = 1;
        }
      });
    } else if (presetName === "styling") {
      compatibleAccessories.forEach(a => {
        if (a.category === "Styling" || a.name.includes("Visor") || a.name.includes("Scuff")) {
          newItems[String(a.id)] = 1;
        }
      });
    }
    setSelectedItems(newItems);
  };

  const handlePrint = async () => {
    if (!selectedVehicle || selectedList.length === 0) {
      customAlert("Quotation is Empty", "Please select at least one accessory before printing official quotation.", undefined, "warning");
      return;
    }
    try {
      await printQuotation({
        customerName: "Valued Customer",
        phone: "+91 (Showroom Enquiry)",
        vehicle: selectedVehicle,
        selectedAccessories: selectedList.map(item => item.accessory),
        subtotal: partsSubtotal,
        labourTotal: labourSubtotal,
        gstTotal,
        grandTotal,
        quoteId: `EST-${Date.now().toString().slice(-6)}`,
        dateString: new Date().toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric"
        }),
        salesRepName: user?.name || "Dealership Consultant",
        branchName: "Autobahn Q1"
      });
    } catch (e) {
      customAlert("Print Service Notice", "Unable to launch print service directly on this device. Please check browser permissions.", undefined, "warning");
    }
  };

  const handleShareWhatsApp = () => {
    if (!selectedVehicle || selectedList.length === 0) {
      customAlert("Quotation is Empty", "Please select at least one accessory to share estimate via WhatsApp.", undefined, "warning");
      return;
    }
    try {
      const lines = [
        `*AUTOESTIMATOR - MAHINDRA ACCESSORIES ESTIMATE*`,
        `Vehicle: *${selectedVehicle?.model || "Mahindra Vehicle"} ${selectedVehicle?.variant || ""}* (${selectedVehicle?.year || 2026})`,
        `---------------------------------`,
        ...selectedList.map(
          item =>
            `• ${item.accessory.name} x${item.quantity}: ${formatINR(
              (item.accessory.price + item.accessory.install) * item.quantity
            )}`
        ),
        `---------------------------------`,
        `Parts Subtotal: ${formatINR(partsSubtotal)}`,
        `Fitment Charges: ${formatINR(labourSubtotal)}`,
        `GST (18%): ${formatINR(gstTotal)}`,
        `*GRAND TOTAL: ${formatINR(grandTotal)}*`,
        `\nOfficial Genuine Accessories with 1-Year Warranty.`
      ];
      const message = lines.join("\n");
      const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
      Linking.openURL(url).catch(() => {
        customAlert("WhatsApp Not Available", "Could not open WhatsApp on this device. Ensure WhatsApp is installed.", undefined, "warning");
      });
    } catch (e) {
      customAlert("Action Unavailable", "Could not initiate WhatsApp message.", undefined, "warning");
    }
  };

  const handleSaveEnquiry = () => {
    if (!selectedVehicle || selectedList.length === 0) {
      customAlert("Quotation is Empty", "Please select at least one accessory before saving as customer enquiry.", undefined, "warning");
      return;
    }
    const accessoryIds = Object.keys(selectedItems).join(",");
    router.push({
      pathname: "/enquiry",
      params: {
        vehicle: String(selectedVehicleId),
        accessories: accessoryIds,
        discount: String(discount)
      }
    });
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar user={user} title="Accessories Estimator" showBack />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContainer,
          isDesktop && styles.desktopContainer
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.mainLayout, isDesktop && styles.desktopLayout]}>
          {/* Left Column: Vehicle & Accessories Selection */}
          <View style={[styles.leftColumn, isDesktop && styles.desktopLeftCol]}>
            {/* Gemini AI Advisor Top Hero Banner */}
            <View style={[styles.aiHeroBanner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.aiHeroLeft}>
                <View style={[styles.aiHeroIconWrap, { backgroundColor: colors.primaryGlow }]}>
                  <Ionicons name="sparkles" size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={[styles.aiHeroTitle, { color: colors.ink }]}>Gemini AI Accessory Consultant</Text>
                    <View style={[styles.aiHeroPill, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
                      <Text style={[styles.aiHeroPillText, { color: colors.primary }]}>Gemini 3.8 Flash</Text>
                    </View>
                  </View>
                  <Text style={[styles.aiHeroSubtitle, { color: colors.muted }]}>
                    Auto-curate Monsoon, Off-Road, Tech & Value packs tailored to {selectedVehicle?.model || "Mahindra models"} with custom sales pitches.
                  </Text>
                </View>
              </View>
              <Pressable
                style={[styles.aiHeroActionBtn, { backgroundColor: colors.primary }]}
                onPress={() => setGeminiModalVisible(true)}
              >
                <Ionicons name="sparkles" size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.aiHeroActionBtnText}>Launch AI Advisor</Text>
              </Pressable>
            </View>

            {/* Step 1: Vehicle Selection */}
            <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.sectionHeader}>
                <View style={[styles.stepNum, { backgroundColor: colors.primary }]}>
                  <Text style={styles.stepNumText}>1</Text>
                </View>
                <View style={styles.stepHeaderCopy}>
                  <Text style={[styles.stepTitle, { color: colors.ink }]}>Choose Vehicle Model</Text>
                  <Text style={[styles.stepSub, { color: colors.muted }]}>
                    Pricing & fitment is automatically verified for compatible parts
                  </Text>
                </View>
              </View>

              {/* Vehicle Search */}
              <View style={[styles.searchBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                <Ionicons name="search" size={16} color={colors.muted} />
                <TextInput
                  style={[styles.searchInput, { color: colors.ink }]}
                  placeholder="Filter models (e.g. Scorpio, Thar, 3XO)..."
                  placeholderTextColor={colors.muted}
                  value={vehicleSearch}
                  onChangeText={setVehicleSearch}
                />
              </View>

              {/* Vehicle Cards Grid */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.vehicleScroll}
              >
                {filteredVehicles.length === 0 ? (
                  <View style={{ paddingVertical: 16, paddingHorizontal: 12 }}>
                    <Text style={{ color: colors.muted, fontSize: 13 }}>
                      No vehicles in catalog yet. Add vehicles in the Super Admin Console to start generating estimates.
                    </Text>
                  </View>
                ) : (
                  filteredVehicles.map(v => {
                    const isSelected = String(selectedVehicleId) === String(v.id);
                    return (
                      <Pressable
                        key={String(v.id)}
                        style={[
                          styles.vehicleCard,
                          { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                          isSelected && {
                            borderColor: colors.primary,
                            backgroundColor: colors.softPrimary,
                            borderWidth: 2
                          }
                        ]}
                        onPress={() => {
                          setSelectedVehicleId(v.id);
                        }}
                      >
                      <View style={styles.vehicleCardTop}>
                        <Ionicons
                          name="car-sport"
                          size={20}
                          color={isSelected ? colors.primary : colors.muted}
                        />
                        {isSelected && (
                          <View style={[styles.checkedBadge, { backgroundColor: colors.primary }]}>
                            <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                          </View>
                        )}
                      </View>
                      <Text
                        style={[
                          styles.vehicleModelName,
                          { color: isSelected ? colors.primary : colors.ink }
                        ]}
                        numberOfLines={1}
                      >
                        {v.model}
                      </Text>
                      <Text style={[styles.vehicleVariant, { color: colors.muted }]} numberOfLines={1}>
                        {v.variant}
                      </Text>
                      <View style={styles.tagRow}>
                        <View style={[styles.pillTag, { backgroundColor: colors.surface }]}>
                          <Text style={[styles.pillTagText, { color: colors.inkSecondary }]}>
                            {v.year}
                          </Text>
                        </View>
                        {v.fuel && (
                          <View style={[styles.pillTag, { backgroundColor: colors.surface }]}>
                            <Text style={[styles.pillTagText, { color: colors.inkSecondary }]}>
                              {v.fuel}
                            </Text>
                          </View>
                        )}
                      </View>
                    </Pressable>
                  );
                }))}
              </ScrollView>
            </View>

            {/* Step 2: Accessory Catalog */}
            <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.sectionHeader}>
                <View style={[styles.stepNum, { backgroundColor: colors.primary }]}>
                  <Text style={styles.stepNumText}>2</Text>
                </View>
                <View style={styles.stepHeaderCopy}>
                  <View style={styles.stepTitleRow}>
                    <Text style={[styles.stepTitle, { color: colors.ink }]}>Select Genuine Accessories</Text>
                    <View style={[styles.countBadge, { backgroundColor: colors.primaryLight }]}>
                      <Text style={[styles.countBadgeText, { color: colors.primary }]}>
                        {Object.keys(selectedItems).length} Selected
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.stepSub, { color: colors.muted }]}>
                    Compatible accessories for {selectedVehicle?.model} {selectedVehicle?.variant}
                  </Text>
                </View>
              </View>

              {/* Quick Preset Packs */}
              <View style={styles.presetRow}>
                <Text style={[styles.presetLabel, { color: colors.muted }]}>Quick Packs:</Text>
                <Pressable
                  style={[styles.presetBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                  onPress={() => applyPreset("protection")}
                >
                  <Ionicons name="shield-outline" size={14} color={colors.primary} />
                  <Text style={[styles.presetBtnText, { color: colors.ink }]}>Protection Pack</Text>
                </Pressable>
                <Pressable
                  style={[styles.presetBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                  onPress={() => applyPreset("tech")}
                >
                  <Ionicons name="hardware-chip-outline" size={14} color={colors.info} />
                  <Text style={[styles.presetBtnText, { color: colors.ink }]}>Tech Pack</Text>
                </Pressable>
                <Pressable
                  style={[styles.presetBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                  onPress={() => applyPreset("styling")}
                >
                  <Ionicons name="sparkles-outline" size={14} color={colors.warning} />
                  <Text style={[styles.presetBtnText, { color: colors.ink }]}>Styling Pack</Text>
                </Pressable>
                <Pressable
                  style={[styles.presetBtn, { backgroundColor: colors.primaryGlow, borderColor: colors.primary }]}
                  onPress={() => setGeminiModalVisible(true)}
                >
                  <Ionicons name="sparkles" size={14} color={colors.primary} />
                  <Text style={[styles.presetBtnText, { color: colors.primary }]}>✨ Gemini AI Advisor</Text>
                </Pressable>
              </View>

              {/* Search & Category Filter */}
              <View style={styles.filterArea}>
                <View style={[styles.searchBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                  <Ionicons name="search" size={16} color={colors.muted} />
                  <TextInput
                    style={[styles.searchInput, { color: colors.ink }]}
                    placeholder="Search accessories by name, SKU or category..."
                    placeholderTextColor={colors.muted}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                  />
                  {searchQuery.length > 0 && (
                    <Pressable onPress={() => setSearchQuery("")}>
                      <Ionicons name="close-circle" size={16} color={colors.muted} />
                    </Pressable>
                  )}
                </View>

                {/* Categories Tab Bar */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.categoryScroll}
                >
                  {categories.map(cat => {
                    const isActive = activeCategory === cat;
                    return (
                      <Pressable
                        key={cat}
                        style={[
                          styles.categoryTab,
                          { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                          isActive && {
                            backgroundColor: colors.primary,
                            borderColor: colors.primary
                          }
                        ]}
                        onPress={() => setActiveCategory(cat)}
                      >
                        <Text
                          style={[
                            styles.categoryTabText,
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

              {/* Accessories Cards List */}
              <View style={styles.accessoryGrid}>
                {filteredAccessories.length === 0 ? (
                  <View style={[styles.emptyBox, { backgroundColor: colors.surfaceSubtle }]}>
                    <Ionicons name="cube-outline" size={32} color={colors.muted} />
                    <Text style={[styles.emptyText, { color: colors.muted }]}>
                      No accessories found matching your filter.
                    </Text>
                  </View>
                ) : (
                  filteredAccessories.map(item => {
                    const quantity = selectedItems[String(item.id)] || 0;
                    const isSelected = quantity > 0;
                    const activeVariant =
                      item.variants?.find(v => v.sku === selectedVariants[String(item.id)]) ||
                      item.variants?.[0];
                    const itemPrice = activeVariant ? Number(activeVariant.price) || item.price : item.price;
                    const totalLinePrice = (itemPrice + item.install) * (quantity || 1);

                    return (
                      <View
                        key={String(item.id)}
                        style={[
                          styles.accCard,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                          isSelected && {
                            borderColor: colors.primary,
                            backgroundColor: colors.softPrimary
                          }
                        ]}
                      >
                        <View style={styles.accCardMain}>
                          <View style={styles.accBadgeRow}>
                            <View style={[styles.categoryBadge, { backgroundColor: colors.surfaceSubtle }]}>
                              <Text style={[styles.categoryBadgeText, { color: colors.inkSecondary }]}>
                                {item.category}
                              </Text>
                            </View>
                            <Text style={[styles.skuText, { color: colors.muted }]}>
                              {activeVariant ? activeVariant.sku : item.code}
                            </Text>
                          </View>

                          <Text style={[styles.accName, { color: colors.ink }]}>
                            {item.name}
                            {activeVariant ? ` (${activeVariant.color})` : ''}
                          </Text>
                          {item.description && (
                            <Text style={[styles.accDesc, { color: colors.muted }]} numberOfLines={2}>
                              {item.description}
                            </Text>
                          )}

                          {item.variants && item.variants.length > 0 && (
                            <View style={styles.variantContainer}>
                              <Text style={[styles.variantHeader, { color: colors.muted }]}>
                                Color Shade: {activeVariant ? activeVariant.color : ''}
                              </Text>
                              <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.variantScroll}
                              >
                                {item.variants.map((v) => {
                                  const isChosen =
                                    (selectedVariants[String(item.id)] || item.variants![0].sku) === v.sku;
                                  return (
                                    <Pressable
                                      key={v.sku}
                                      onPress={() => {
                                        setSelectedVariants((prev) => ({
                                          ...prev,
                                          [String(item.id)]: v.sku,
                                        }));
                                      }}
                                      style={[
                                        styles.variantChip,
                                        {
                                          backgroundColor: isChosen
                                            ? colors.softPrimary
                                            : colors.surfaceSubtle,
                                          borderColor: isChosen ? colors.primary : colors.border,
                                        },
                                      ]}
                                    >
                                      <View
                                        style={[
                                          styles.variantColorDot,
                                          { backgroundColor: v.colorCode || '#333' },
                                        ]}
                                      />
                                      <Text
                                        style={[
                                          styles.variantChipText,
                                          {
                                            color: isChosen ? colors.primary : colors.inkSecondary,
                                          },
                                          isChosen && { fontWeight: '700' },
                                        ]}
                                      >
                                        {v.color} ({formatINR(v.price)})
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                              </ScrollView>
                            </View>
                          )}

                          <View style={styles.priceBreakdownRow}>
                            <Text style={[styles.partPrice, { color: colors.muted }]}>
                              Part: {formatINR(itemPrice)}
                            </Text>
                            <Text style={[styles.installPrice, { color: colors.muted }]}>
                              Fitment: {item.install > 0 ? formatINR(item.install) : "Free"}
                            </Text>
                            <Text style={[styles.gstTag, { color: colors.muted }]}>GST {item.gst}%</Text>
                          </View>
                        </View>

                        {/* Action: Quantity Stepper or Add Button */}
                        <View style={styles.accCardRight}>
                          <Text style={[styles.accPriceHighlight, { color: colors.primary }]}>
                            {formatINR(totalLinePrice)}
                          </Text>

                          {isSelected ? (
                            <View style={[styles.stepperWrap, { borderColor: colors.primary }]}>
                              <Pressable
                                style={styles.stepperBtn}
                                onPress={() => updateQuantity(item.id, -1)}
                              >
                                <Ionicons name="remove" size={16} color={colors.primary} />
                              </Pressable>
                              <Text style={[styles.stepperQty, { color: colors.ink }]}>
                                {quantity}
                              </Text>
                              <Pressable
                                style={styles.stepperBtn}
                                onPress={() => updateQuantity(item.id, 1)}
                              >
                                <Ionicons name="add" size={16} color={colors.primary} />
                              </Pressable>
                            </View>
                          ) : (
                            <Pressable
                              style={({ pressed }) => [
                                styles.addBtn,
                                { backgroundColor: colors.primary },
                                pressed && { opacity: 0.85 }
                              ]}
                              onPress={() => toggleItem(item.id)}
                            >
                              <Ionicons name="add" size={16} color="#FFFFFF" />
                              <Text style={styles.addBtnText}>Add</Text>
                            </Pressable>
                          )}
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            </View>
          </View>

          {/* Right Column: Live Quotation Summary */}
          <View style={[styles.rightColumn, isDesktop && styles.desktopRightCol]}>
            <View
              style={[
                styles.summaryCard,
                { backgroundColor: colors.surface, borderColor: colors.border }
              ]}
            >
              <View style={styles.summaryHeader}>
                <Ionicons name="receipt-outline" size={20} color={colors.primary} />
                <Text style={[styles.summaryTitle, { color: colors.ink }]}>Estimate Summary</Text>
              </View>

              {/* Selected Vehicle Info */}
              <View style={[styles.vehicleSummaryBox, { backgroundColor: colors.surfaceSubtle }]}>
                <Ionicons name="car-sport" size={18} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.vehicleSummaryName, { color: colors.ink }]}>
                    {selectedVehicle?.model}
                  </Text>
                  <Text style={[styles.vehicleSummaryVariant, { color: colors.muted }]}>
                    {selectedVehicle?.variant} • {selectedVehicle?.year}
                  </Text>
                </View>
              </View>

              {/* Selected Accessories Items List */}
              <View style={styles.selectedHeaderRow}>
                <Text style={[styles.selectedHeading, { color: colors.muted }]}>
                  SELECTED ITEMS ({selectedList.length})
                </Text>
                {selectedList.length > 3 && (
                  <Text style={[styles.scrollHintText, { color: colors.muted }]}>
                    ↕ Scroll to view all
                  </Text>
                )}
              </View>

              {selectedList.length === 0 ? (
                <View style={[styles.emptySelectedBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, borderWidth: 1 }]}>
                  <Ionicons name="cart-outline" size={24} color={colors.muted} style={{ marginBottom: 6 }} />
                  <Text style={[styles.emptySelectedText, { color: colors.muted }]}>
                    No accessories selected yet. Choose items from the catalog to build this quotation.
                  </Text>
                </View>
              ) : (
                <View style={[styles.selectedListWrapper, { borderColor: colors.border, backgroundColor: colors.surfaceSubtle }]}>
                  <ScrollView
                    style={styles.selectedItemsScrollView}
                    contentContainerStyle={styles.selectedItemsScrollContent}
                    nestedScrollEnabled={true}
                    showsVerticalScrollIndicator={true}
                  >
                    {selectedList.map((item, idx) => (
                      <View
                        key={item.accessory.id}
                        style={[
                          styles.selectedRow,
                          idx < selectedList.length - 1 && { borderBottomColor: colors.border, borderBottomWidth: 1 }
                        ]}
                      >
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={[styles.selectedItemName, { color: colors.ink }]} numberOfLines={1}>
                            {item.accessory.name}
                          </Text>
                          <Text style={[styles.selectedItemQty, { color: colors.muted }]}>
                            Qty: {item.quantity} • @ {formatINR(item.accessory.price + item.accessory.install)}
                          </Text>
                        </View>
                        <Text style={[styles.selectedItemPrice, { color: colors.ink }]}>
                          {formatINR(
                            (item.accessory.price + item.accessory.install) * item.quantity
                          )}
                        </Text>
                        <Pressable
                          onPress={() => updateQuantity(item.accessory.id, -item.quantity)}
                          style={styles.removeItemBtn}
                          hitSlop={8}
                          accessibilityLabel={`Remove ${item.accessory.name}`}
                        >
                          <Ionicons name="trash-outline" size={16} color="#DC2626" />
                        </Pressable>
                      </View>
                    ))}
                  </ScrollView>
                </View>
              )}

              {/* Gemini AI Cross-Sell Recommendations */}
              <GeminiCrossSellCard
                vehicle={selectedVehicle || null}
                selectedIds={Object.keys(selectedItems)}
                allAccessories={compatibleAccessories}
                onAddAccessory={handleAddCrossSellItem}
              />

              {/* Calculations Box */}
              <View style={[styles.calcBox, { borderTopColor: colors.border }]}>
                <View style={styles.calcRow}>
                  <Text style={[styles.calcLabel, { color: colors.muted }]}>Parts Subtotal</Text>
                  <Text style={[styles.calcValue, { color: colors.ink }]}>
                    {formatINR(partsSubtotal)}
                  </Text>
                </View>
                <View style={styles.calcRow}>
                  <Text style={[styles.calcLabel, { color: colors.muted }]}>Labour & Fitment</Text>
                  <Text style={[styles.calcValue, { color: colors.ink }]}>
                    {formatINR(labourSubtotal)}
                  </Text>
                </View>
                <View style={styles.calcRow}>
                  <Text style={[styles.calcLabel, { color: colors.muted }]}>GST (18% Total)</Text>
                  <Text style={[styles.calcValue, { color: colors.ink }]}>
                    {formatINR(gstTotal)}
                  </Text>
                </View>

                {/* Special Dealer Discount Input */}
                <View style={styles.discountRow}>
                  <Text style={[styles.calcLabel, { color: colors.muted }]}>Dealer Discount (₹)</Text>
                  <TextInput
                    style={[
                      styles.discountInput,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, color: colors.ink }
                    ]}
                    keyboardType="numeric"
                    value={discountAmount}
                    onChangeText={setDiscountAmount}
                    placeholder="0"
                    placeholderTextColor={colors.muted}
                  />
                </View>

                {/* Grand Total */}
                <View style={[styles.grandTotalRow, { borderTopColor: colors.border }]}>
                  <View>
                    <Text style={[styles.grandTotalLabel, { color: colors.ink }]}>Grand Total</Text>
                    <Text style={[styles.grandTotalSub, { color: colors.muted }]}>Inclusive of 18% GST</Text>
                  </View>
                  <Text style={[styles.grandTotalValue, { color: colors.primary }]}>
                    {formatINR(grandTotal)}
                  </Text>
                </View>
              </View>

              {/* High-Impact Actions */}
              <View style={styles.actionButtonsCol}>
                <Pressable
                  style={({ pressed }) => [
                    styles.primarySaveBtn,
                    { backgroundColor: colors.primary },
                    pressed && { opacity: 0.9 }
                  ]}
                  onPress={handleSaveEnquiry}
                  disabled={selectedList.length === 0}
                >
                  <Ionicons name="person-add-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.primarySaveBtnText}>Save as Customer Enquiry</Text>
                </Pressable>

                <View style={styles.secondaryActionsRow}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                      pressed && { opacity: 0.7 }
                    ]}
                    onPress={handlePrint}
                    disabled={selectedList.length === 0}
                  >
                    <Ionicons name="print-outline" size={16} color={colors.ink} />
                    <Text style={[styles.secondaryBtnText, { color: colors.ink }]}>Print PDF</Text>
                  </Pressable>

                  <Pressable
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                      pressed && { opacity: 0.7 }
                    ]}
                    onPress={handleShareWhatsApp}
                    disabled={selectedList.length === 0}
                  >
                    <Ionicons name="logo-whatsapp" size={16} color="#059669" />
                    <Text style={[styles.secondaryBtnText, { color: "#059669" }]}>WhatsApp</Text>
                  </Pressable>
                </View>

                {selectedList.length > 0 && (
                  <Pressable
                    style={styles.clearBtn}
                    onPress={() => setSelectedItems({})}
                  >
                    <Text style={[styles.clearBtnText, { color: colors.muted }]}>
                      Clear Selected Items
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      <BottomBar user={user} />

      <GeminiAdvisorModal
        visible={geminiModalVisible}
        onClose={() => setGeminiModalVisible(false)}
        vehicle={selectedVehicle || null}
        accessories={compatibleAccessories}
        onApplyPackage={handleApplyGeminiPackage}
        currentSelectedMap={selectedItems}
      />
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
    maxWidth: 1280,
    width: "100%",
    alignSelf: "center",
    padding: 24,
    paddingBottom: 60
  },
  mainLayout: {
    flexDirection: "column",
    gap: 20
  },
  desktopLayout: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 24
  },
  leftColumn: {
    flex: 1,
    gap: 20
  },
  desktopLeftCol: {
    flex: 2
  },
  rightColumn: {
    width: "100%"
  },
  desktopRightCol: {
    flex: 1,
    minWidth: 360,
    position: Platform.OS === "web" ? ("sticky" as any) : "relative",
    top: 80
  },
  sectionCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 16
  },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center"
  },
  stepNumText: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 14
  },
  stepHeaderCopy: {
    flex: 1
  },
  stepTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap"
  },
  stepTitle: {
    fontSize: 17,
    fontWeight: "800"
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: "800"
  },
  stepSub: {
    fontSize: 12,
    marginTop: 2
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0
  },
  vehicleScroll: {
    gap: 12,
    paddingVertical: 4
  },
  vehicleCard: {
    width: 170,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1
  },
  vehicleCardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8
  },
  checkedBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center"
  },
  vehicleModelName: {
    fontSize: 15,
    fontWeight: "800"
  },
  vehicleVariant: {
    fontSize: 11,
    marginTop: 2,
    marginBottom: 8
  },
  tagRow: {
    flexDirection: "row",
    gap: 6,
    flexWrap: "wrap"
  },
  pillTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6
  },
  pillTagText: {
    fontSize: 10,
    fontWeight: "700"
  },
  presetRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
    marginBottom: 16
  },
  presetLabel: {
    fontSize: 12,
    fontWeight: "700"
  },
  presetBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1
  },
  presetBtnText: {
    fontSize: 11.5,
    fontWeight: "700"
  },
  filterArea: {
    marginBottom: 16
  },
  categoryScroll: {
    gap: 8,
    paddingVertical: 4
  },
  categoryTab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1
  },
  categoryTabText: {
    fontSize: 12,
    fontWeight: "700"
  },
  accessoryGrid: {
    gap: 10
  },
  emptyBox: {
    padding: 30,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  emptyText: {
    fontSize: 13,
    textAlign: "center"
  },
  accCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  accCardMain: {
    flex: 1
  },
  accBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4
  },
  categoryBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: "700"
  },
  skuText: {
    fontSize: 11,
    fontWeight: "600"
  },
  accName: {
    fontSize: 15,
    fontWeight: "800"
  },
  accDesc: {
    fontSize: 11.5,
    marginTop: 3,
    lineHeight: 16
  },
  priceBreakdownRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 6,
    flexWrap: "wrap"
  },
  partPrice: {
    fontSize: 11.5,
    fontWeight: "600"
  },
  installPrice: {
    fontSize: 11.5,
    fontWeight: "600"
  },
  gstTag: {
    fontSize: 11.5,
    fontWeight: "600"
  },
  variantContainer: {
    marginTop: 8,
    marginBottom: 4,
  },
  variantHeader: {
    fontSize: 11,
    fontWeight: "600",
    marginBottom: 4,
  },
  variantScroll: {
    flexDirection: "row",
    gap: 6,
    paddingVertical: 2,
  },
  variantChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  variantColorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.2)",
  },
  variantChipText: {
    fontSize: 10.5,
  },
  accCardRight: {
    alignItems: "flex-end",
    gap: 8
  },
  accPriceHighlight: {
    fontSize: 15,
    fontWeight: "900"
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 8
  },
  addBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  stepperWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 8,
    overflow: "hidden"
  },
  stepperBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  stepperQty: {
    paddingHorizontal: 8,
    fontWeight: "900",
    fontSize: 13
  },
  summaryCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    shadowColor: "#0F172A",
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3
  },
  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: "900"
  },
  vehicleSummaryBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    marginBottom: 16
  },
  vehicleSummaryName: {
    fontSize: 14,
    fontWeight: "800"
  },
  vehicleSummaryVariant: {
    fontSize: 11.5,
    marginTop: 1
  },
  selectedHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8
  },
  selectedHeading: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  scrollHintText: {
    fontSize: 11,
    fontWeight: "600"
  },
  emptySelectedBox: {
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 16
  },
  emptySelectedText: {
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18
  },
  selectedListWrapper: {
    maxHeight: 240,
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
    marginBottom: 16
  },
  selectedItemsScrollView: {
    maxHeight: 240
  },
  selectedItemsScrollContent: {
    paddingHorizontal: 12,
    paddingVertical: 4
  },
  selectedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10
  },
  selectedItemName: {
    fontSize: 13,
    fontWeight: "700"
  },
  selectedItemQty: {
    fontSize: 11,
    marginTop: 1
  },
  selectedItemPrice: {
    fontSize: 13,
    fontWeight: "800",
    paddingRight: 6
  },
  removeItemBtn: {
    padding: 4
  },
  calcBox: {
    borderTopWidth: 1,
    paddingTop: 14,
    gap: 8
  },
  calcRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  calcLabel: {
    fontSize: 13,
    fontWeight: "600"
  },
  calcValue: {
    fontSize: 13,
    fontWeight: "700"
  },
  discountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  discountInput: {
    width: 80,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    fontSize: 13,
    fontWeight: "700",
    textAlign: "right"
  },
  grandTotalRow: {
    borderTopWidth: 2,
    paddingTop: 12,
    marginTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  grandTotalLabel: {
    fontSize: 17,
    fontWeight: "900"
  },
  grandTotalSub: {
    fontSize: 11
  },
  grandTotalValue: {
    fontSize: 22,
    fontWeight: "900"
  },
  actionButtonsCol: {
    marginTop: 20,
    gap: 10
  },
  primarySaveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    shadowColor: "#DC2626",
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3
  },
  primarySaveBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800"
  },
  secondaryActionsRow: {
    flexDirection: "row",
    gap: 10
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: "700"
  },
  clearBtn: {
    alignItems: "center",
    paddingVertical: 10,
    marginTop: 4
  },
  clearBtnText: {
    fontSize: 12.5,
    fontWeight: "600",
    textDecorationLine: "underline"
  },
  aiHeroBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16
  },
  aiHeroLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
    minWidth: 260
  },
  aiHeroIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center"
  },
  aiHeroTitle: {
    fontSize: 14,
    fontWeight: "700"
  },
  aiHeroPill: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 10,
    borderWidth: 1
  },
  aiHeroPillText: {
    fontSize: 10,
    fontWeight: "700"
  },
  aiHeroSubtitle: {
    fontSize: 12,
    marginTop: 2
  },
  aiHeroActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 8
  },
  aiHeroActionBtnText: {
    color: "#FFFFFF",
    fontSize: 12.5,
    fontWeight: "700"
  }
});
