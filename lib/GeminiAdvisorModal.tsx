import React, { useState, useEffect } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Platform,
  useWindowDimensions
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "./Theme";
import { Vehicle, Accessory } from "../data/store";
import { formatINR } from "./QuotationPdf";
import {
  generateGeminiAccessoryBundle,
  GeminiBundleResult,
  getGeminiApiKey
} from "./gemini";
import { GeminiApiKeyModal } from "./GeminiApiKeyModal";

interface GeminiAdvisorModalProps {
  visible: boolean;
  onClose: () => void;
  vehicle: Vehicle | null;
  accessories: Accessory[];
  onApplyPackage: (selectedItemMap: Record<string, number>) => void;
  currentSelectedMap?: Record<string, number>;
}

const PERSONA_PRESETS = [
  {
    id: "monsoon",
    title: "Monsoon & All-Weather Armor",
    icon: "rainy-outline" as const,
    personaText: "All-Weather & Monsoon Road Protection",
    desc: "7D waterproof mats, body cover, ceramic paint shield, anti-rust coat"
  },
  {
    id: "offroad",
    title: "Off-Road & Adventure Shield",
    icon: "trail-sign-outline" as const,
    personaText: "Off-Road, Trail & Heavy Duty Adventure",
    desc: "Aluminium side steps, mud flaps, underbody rust protection, bumper guard"
  },
  {
    id: "executive",
    title: "Executive Luxury & Tech",
    icon: "briefcase-outline" as const,
    personaText: "Executive Daily Commuter & Tech Savvy",
    desc: "Sony Starvis 4K dashcam, Qi wireless charger, nappa seats, illuminated sills"
  },
  {
    id: "essential",
    title: "Essential Value Pack",
    icon: "shield-checkmark-outline" as const,
    personaText: "First-time Buyer Core Protection Essentials",
    desc: "Key styling, window sunshades, mud flaps, durable floor mats"
  }
];

const BUDGET_PRESETS = [
  { label: "Any Budget", value: 0 },
  { label: "Under ₹25k", value: 25000 },
  { label: "Under ₹45k", value: 45000 },
  { label: "Under ₹65k", value: 65000 }
];

export function GeminiAdvisorModal({
  visible,
  onClose,
  vehicle,
  accessories,
  onApplyPackage
}: GeminiAdvisorModalProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 800;

  const [selectedPersona, setSelectedPersona] = useState<string>("monsoon");
  const [selectedBudget, setSelectedBudget] = useState<number>(0);
  const [customQuery, setCustomQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GeminiBundleResult | null>(null);
  const [activeItemIds, setActiveItemIds] = useState<Set<number | string>>(new Set());
  const [copiedPitch, setCopiedPitch] = useState(false);
  const [apiKeyModalVisible, setApiKeyModalVisible] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(false);

  useEffect(() => {
    if (visible) {
      getGeminiApiKey().then(k => setHasApiKey(!!k));
    }
  }, [visible]);

  const handleGenerate = async () => {
    if (!vehicle) return;
    setLoading(true);
    setCopiedPitch(false);
    try {
      const preset = PERSONA_PRESETS.find(p => p.id === selectedPersona);
      const personaText = preset ? preset.personaText : "Custom Dealership Requirement";

      const bundle = await generateGeminiAccessoryBundle(vehicle, accessories, {
        persona: personaText,
        budget: selectedBudget > 0 ? selectedBudget : undefined,
        customQuery: customQuery.trim() || undefined
      });

      setResult(bundle);
      setActiveItemIds(new Set(bundle.items.map(i => i.accessoryId)));
    } catch (e) {
      // Handled
    } finally {
      setLoading(false);
    }
  };

  const toggleItem = (id: number | string) => {
    const next = new Set(activeItemIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setActiveItemIds(next);
  };

  const handleApply = () => {
    if (!result) return;
    const itemMap: Record<string, number> = {};
    result.items.forEach(item => {
      if (activeItemIds.has(item.accessoryId)) {
        itemMap[String(item.accessoryId)] = item.quantity || 1;
      }
    });
    onApplyPackage(itemMap);
    onClose();
  };

  const copySalesPitch = () => {
    if (!result?.salesPitch) return;
    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(result.salesPitch);
      setCopiedPitch(true);
      setTimeout(() => setCopiedPitch(false), 2000);
    }
  };

  // Calculations for currently checked items
  const activeItems = result?.items.filter(i => activeItemIds.has(i.accessoryId)) || [];
  const partsSub = activeItems.reduce((s, i) => s + i.price * i.quantity, 0);
  const installSub = activeItems.reduce((s, i) => s + i.install * i.quantity, 0);
  const gstSub = Math.round(((partsSub + installSub) * 18) / 100);
  const activeGrandTotal = partsSub + installSub + gstSub;

  return (
    <>
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <View style={styles.overlay}>
          <View
            style={[
              styles.container,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                width: isDesktop ? 780 : "96%",
                maxHeight: isDesktop ? "88%" : "94%"
              }
            ]}
          >
            {/* Header */}
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
              <View style={styles.headerTitleWrap}>
                <View style={[styles.geminiBadge, { backgroundColor: colors.primaryGlow }]}>
                  <Ionicons name="sparkles" size={16} color={colors.primary} />
                </View>
                <View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={[styles.title, { color: colors.ink }]}>Gemini AI Accessory Consultant</Text>
                    <View style={[styles.modelPill, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
                      <Text style={[styles.modelPillText, { color: colors.primary }]}>Gemini 3.8 Flash</Text>
                    </View>
                  </View>
                  <Text style={[styles.subtitle, { color: colors.muted }]}>
                    {vehicle ? `${vehicle.model} • ${vehicle.variant} (${vehicle.year})` : "Select a vehicle first"}
                  </Text>
                </View>
              </View>

              <View style={styles.headerRightActions}>
                <Pressable
                  style={[styles.keySettingsBtn, { borderColor: colors.border, backgroundColor: colors.backgroundSecondary }]}
                  onPress={() => setApiKeyModalVisible(true)}
                  hitSlop={6}
                >
                  <Ionicons name="key-outline" size={14} color={hasApiKey ? colors.success : colors.muted} />
                  <Text style={[styles.keySettingsText, { color: hasApiKey ? colors.success : colors.muted }]}>
                    {hasApiKey ? "API Key Active" : "Set API Key"}
                  </Text>
                </Pressable>

                <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
                  <Ionicons name="close" size={20} color={colors.muted} />
                </Pressable>
              </View>
            </View>

            {/* Scrollable Content */}
            <ScrollView style={styles.scrollBody} contentContainerStyle={{ padding: 18 }}>
              {/* Persona Selector Card */}
              <View style={[styles.card, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                <Text style={[styles.sectionHeading, { color: colors.ink }]}>1. Customer Persona & Lifestyle</Text>
                <Text style={[styles.sectionHint, { color: colors.muted }]}>
                  Choose a driving scenario or enter specific customer preferences:
                </Text>

                <View style={styles.personaGrid}>
                  {PERSONA_PRESETS.map(p => {
                    const active = selectedPersona === p.id;
                    return (
                      <Pressable
                        key={p.id}
                        style={[
                          styles.personaCard,
                          {
                            backgroundColor: active ? colors.primaryGlow : colors.surface,
                            borderColor: active ? colors.primary : colors.border
                          }
                        ]}
                        onPress={() => setSelectedPersona(p.id)}
                      >
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
                          <Ionicons name={p.icon} size={18} color={active ? colors.primary : colors.ink} />
                          <Text style={[styles.personaTitle, { color: active ? colors.primary : colors.ink }]}>
                            {p.title}
                          </Text>
                        </View>
                        <Text style={[styles.personaDesc, { color: colors.muted }]} numberOfLines={2}>
                          {p.desc}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Custom Notes */}
                <View style={{ marginTop: 12 }}>
                  <Text style={[styles.fieldLabel, { color: colors.inkSecondary }]}>
                    Custom Needs or Driving Habits (Optional):
                  </Text>
                  <TextInput
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        color: colors.ink
                      }
                    ]}
                    placeholder="e.g. Frequent night highway runs with pets, budget around ₹40,000"
                    placeholderTextColor={colors.mutedLight}
                    value={customQuery}
                    onChangeText={setCustomQuery}
                  />
                </View>

                {/* Budget Caps */}
                <View style={{ marginTop: 14 }}>
                  <Text style={[styles.fieldLabel, { color: colors.inkSecondary }]}>Budget Preference:</Text>
                  <View style={styles.budgetRow}>
                    {BUDGET_PRESETS.map(b => {
                      const active = selectedBudget === b.value;
                      return (
                        <Pressable
                          key={b.label}
                          style={[
                            styles.budgetChip,
                            {
                              backgroundColor: active ? colors.primary : colors.surface,
                              borderColor: active ? colors.primary : colors.border
                            }
                          ]}
                          onPress={() => setSelectedBudget(b.value)}
                        >
                          <Text style={[styles.budgetChipText, { color: active ? "#FFFFFF" : colors.ink }]}>
                            {b.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Generate Button */}
                <Pressable
                  style={[styles.generateBtn, { backgroundColor: colors.primary }]}
                  onPress={handleGenerate}
                  disabled={loading}
                >
                  {loading ? (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <ActivityIndicator size="small" color="#FFFFFF" />
                      <Text style={styles.generateBtnText}>Gemini 3.8 Flash is analyzing vehicle & catalog...</Text>
                    </View>
                  ) : (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Ionicons name="sparkles" size={17} color="#FFFFFF" />
                      <Text style={styles.generateBtnText}>Generate Tailored Package</Text>
                    </View>
                  )}
                </Pressable>
              </View>

              {/* Generated Result View */}
              {result && (
                <View style={{ marginTop: 18 }}>
                  {/* Package Overview */}
                  <View
                    style={[
                      styles.resultCard,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }
                    ]}
                  >
                    <View style={styles.resultHeader}>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 }}>
                          <Text style={[styles.resultPackageName, { color: colors.ink }]}>
                            {result.packageName}
                          </Text>
                          <View
                            style={[
                              styles.liveBadge,
                              { backgroundColor: result.isAiGenerated ? colors.successLight : colors.primaryGlow }
                            ]}
                          >
                            <Text
                              style={[
                                styles.liveBadgeText,
                                { color: result.isAiGenerated ? colors.success : colors.primary }
                              ]}
                            >
                              {result.isAiGenerated ? "● Live AI (Gemini 3.8 Flash)" : "● Simulated Intelligence"}
                            </Text>
                          </View>
                        </View>
                        <Text style={[styles.resultSummary, { color: colors.inkSecondary }]}>
                          {result.summary}
                        </Text>
                      </View>
                    </View>

                    {/* Sales Pitch Box */}
                    <View style={[styles.pitchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                      <View style={styles.pitchHeader}>
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                          <Ionicons name="megaphone-outline" size={15} color={colors.primary} />
                          <Text style={[styles.pitchTitle, { color: colors.primary }]}>
                            Executive Dealership Pitch
                          </Text>
                        </View>
                        <Pressable onPress={copySalesPitch} hitSlop={6} style={styles.copyPitchBtn}>
                          <Ionicons
                            name={copiedPitch ? "checkmark-done-outline" : "copy-outline"}
                            size={14}
                            color={copiedPitch ? colors.success : colors.muted}
                          />
                          <Text
                            style={[
                              styles.copyPitchText,
                              { color: copiedPitch ? colors.success : colors.muted }
                            ]}
                          >
                            {copiedPitch ? "Copied" : "Copy"}
                          </Text>
                        </Pressable>
                      </View>
                      <Text style={[styles.pitchText, { color: colors.ink }]}>"{result.salesPitch}"</Text>
                    </View>

                    {/* Dealership Margin Tip */}
                    {result.dealershipTip && (
                      <View
                        style={[
                          styles.tipBox,
                          { backgroundColor: colors.warningLight, borderColor: colors.warning }
                        ]}
                      >
                        <Ionicons name="bulb-outline" size={15} color={colors.warning} style={{ marginTop: 1 }} />
                        <Text style={[styles.tipText, { color: colors.warning }]}>
                          <Text style={{ fontWeight: "700" }}>Dealership Tip: </Text>
                          {result.dealershipTip}
                        </Text>
                      </View>
                    )}

                    {/* Itemized Recommended Accessories */}
                    <View style={{ marginTop: 14 }}>
                      <Text style={[styles.itemsHeader, { color: colors.ink }]}>
                        Recommended Items ({activeItems.length} of {result.items.length} selected):
                      </Text>

                      <View style={{ gap: 8, marginTop: 8 }}>
                        {result.items.map(item => {
                          const checked = activeItemIds.has(item.accessoryId);
                          return (
                            <Pressable
                              key={item.accessoryId}
                              style={[
                                styles.itemRow,
                                {
                                  backgroundColor: checked ? colors.surface : colors.backgroundSecondary,
                                  borderColor: checked ? colors.primary : colors.border
                                }
                              ]}
                              onPress={() => toggleItem(item.accessoryId)}
                            >
                              <View style={styles.itemRowLeft}>
                                <Ionicons
                                  name={checked ? "checkbox" : "square-outline"}
                                  size={22}
                                  color={checked ? colors.primary : colors.muted}
                                />
                                <View style={{ flex: 1 }}>
                                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                                    <Text style={[styles.itemName, { color: colors.ink }]}>
                                      {item.name}
                                    </Text>
                                    <View
                                      style={[
                                        styles.categoryPill,
                                        { backgroundColor: colors.backgroundSecondary }
                                      ]}
                                    >
                                      <Text style={[styles.categoryPillText, { color: colors.muted }]}>
                                        {item.category}
                                      </Text>
                                    </View>
                                  </View>
                                  <Text style={[styles.itemReason, { color: colors.inkSecondary }]}>
                                    {item.reason}
                                  </Text>
                                </View>
                              </View>

                              <View style={styles.itemRowRight}>
                                <Text style={[styles.itemPrice, { color: colors.ink }]}>
                                  {formatINR(item.price)}
                                </Text>
                                {item.install > 0 && (
                                  <Text style={[styles.itemInstall, { color: colors.muted }]}>
                                    +{formatINR(item.install)} fitment
                                  </Text>
                                )}
                              </View>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  </View>
                </View>
              )}
            </ScrollView>

            {/* Sticky Action Footer */}
            {result && (
              <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
                <View>
                  <Text style={[styles.totalLabel, { color: colors.muted }]}>
                    Estimated Package Total (incl. GST):
                  </Text>
                  <Text style={[styles.totalValue, { color: colors.primary }]}>
                    {formatINR(activeGrandTotal)}
                  </Text>
                </View>

                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Pressable
                    style={[styles.cancelBtn, { borderColor: colors.border }]}
                    onPress={onClose}
                  >
                    <Text style={[styles.cancelBtnText, { color: colors.muted }]}>Close</Text>
                  </Pressable>

                  <Pressable
                    style={[
                      styles.applyBtn,
                      {
                        backgroundColor: activeItems.length > 0 ? colors.primary : colors.border
                      }
                    ]}
                    onPress={handleApply}
                    disabled={activeItems.length === 0}
                  >
                    <Ionicons name="checkmark-circle-outline" size={17} color="#FFFFFF" />
                    <Text style={styles.applyBtnText}>
                      Apply {activeItems.length} Accessories
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>

      <GeminiApiKeyModal
        visible={apiKeyModalVisible}
        onClose={() => setApiKeyModalVisible(false)}
        onKeySaved={() => {
          getGeminiApiKey().then(k => setHasApiKey(!!k));
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(10, 15, 29, 0.75)",
    justifyContent: "center",
    alignItems: "center",
    padding: 12
  },
  container: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
    flex: 1,
    ...Platform.select({
      web: { boxShadow: "0 24px 48px rgba(0,0,0,0.5)" },
      default: { elevation: 16 }
    })
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1
  },
  headerTitleWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1
  },
  geminiBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center"
  },
  title: {
    fontSize: 16,
    fontWeight: "700"
  },
  subtitle: {
    fontSize: 12,
    marginTop: 1
  },
  modelPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    borderWidth: 1
  },
  modelPillText: {
    fontSize: 10,
    fontWeight: "700"
  },
  headerRightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  keySettingsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1
  },
  keySettingsText: {
    fontSize: 11,
    fontWeight: "600"
  },
  closeBtn: {
    padding: 4
  },
  scrollBody: {
    flex: 1
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: "700"
  },
  sectionHint: {
    fontSize: 12,
    marginTop: 2,
    marginBottom: 12
  },
  personaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10
  },
  personaCard: {
    flex: 1,
    minWidth: 240,
    borderWidth: 1.5,
    borderRadius: 10,
    padding: 12
  },
  personaTitle: {
    fontSize: 13,
    fontWeight: "700"
  },
  personaDesc: {
    fontSize: 11,
    lineHeight: 15
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 6
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13
  },
  budgetRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  budgetChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1
  },
  budgetChipText: {
    fontSize: 12,
    fontWeight: "600"
  },
  generateBtn: {
    marginTop: 16,
    height: 44,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center"
  },
  generateBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700"
  },
  resultCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16
  },
  resultHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 12
  },
  resultPackageName: {
    fontSize: 17,
    fontWeight: "800"
  },
  liveBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12
  },
  liveBadgeText: {
    fontSize: 10,
    fontWeight: "700"
  },
  resultSummary: {
    fontSize: 13,
    lineHeight: 18
  },
  pitchBox: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    marginVertical: 10
  },
  pitchHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6
  },
  pitchTitle: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5
  },
  copyPitchBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4
  },
  copyPitchText: {
    fontSize: 11,
    fontWeight: "600"
  },
  pitchText: {
    fontSize: 13,
    fontStyle: "italic",
    lineHeight: 18
  },
  tipBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderRadius: 8,
    borderWidth: 1,
    padding: 10,
    marginBottom: 10
  },
  tipText: {
    fontSize: 12,
    lineHeight: 16,
    flex: 1
  },
  itemsHeader: {
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 4
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 10,
    borderRadius: 10,
    borderWidth: 1
  },
  itemRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1
  },
  itemName: {
    fontSize: 13,
    fontWeight: "700"
  },
  categoryPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6
  },
  categoryPillText: {
    fontSize: 10,
    fontWeight: "600"
  },
  itemReason: {
    fontSize: 11,
    marginTop: 2
  },
  itemRowRight: {
    alignItems: "flex-end",
    marginLeft: 10
  },
  itemPrice: {
    fontSize: 13,
    fontWeight: "700"
  },
  itemInstall: {
    fontSize: 10,
    marginTop: 1
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1
  },
  totalLabel: {
    fontSize: 11
  },
  totalValue: {
    fontSize: 18,
    fontWeight: "800"
  },
  cancelBtn: {
    paddingHorizontal: 14,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
    borderWidth: 1
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: "600"
  },
  applyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 18,
    height: 40,
    borderRadius: 8,
    justifyContent: "center"
  },
  applyBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700"
  }
});
