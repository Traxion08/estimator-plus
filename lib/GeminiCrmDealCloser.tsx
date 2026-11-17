import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Platform
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import { useTheme } from "./Theme";
import { CustomerEnquiry, Vehicle, Accessory } from "../data/store";
import { generateCrmDealStrategy, CrmDealStrategy } from "./gemini";
import { customAlert } from "./CustomAlert";

interface GeminiCrmDealCloserProps {
  enquiry: CustomerEnquiry;
  vehicle?: Vehicle;
  accessories: Accessory[];
  onAppendNotes?: (text: string) => void;
}

export function GeminiCrmDealCloser({
  enquiry,
  vehicle,
  accessories,
  onAppendNotes
}: GeminiCrmDealCloserProps) {
  const { colors } = useTheme();
  const [loading, setLoading] = useState(false);
  const [strategy, setStrategy] = useState<CrmDealStrategy | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const res = await generateCrmDealStrategy(enquiry, vehicle, accessories);
      setStrategy(res);
    } catch (e: any) {
      customAlert("AI Generation Notice", e?.message || "Failed to generate strategy.", undefined, "warning");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } else {
      customAlert("Message Ready", text, undefined, "info");
    }
  };

  const openWhatsAppWithMessage = (text: string) => {
    try {
      const cleanPhone = enquiry.phone.replace(/[^0-9]/g, "");
      const url =
        cleanPhone.length >= 10
          ? `https://wa.me/${cleanPhone.startsWith("91") ? cleanPhone : "91" + cleanPhone}?text=${encodeURIComponent(text)}`
          : `https://wa.me/?text=${encodeURIComponent(text)}`;
      Linking.openURL(url).catch(() => {
        customAlert("WhatsApp Notice", "Could not open WhatsApp on this device.", undefined, "warning");
      });
    } catch {
      customAlert("Action Error", "Could not launch WhatsApp.", undefined, "error");
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.iconWrap, { backgroundColor: colors.primaryGlow }]}>
            <Ionicons name="sparkles" size={18} color={colors.primary} />
          </View>
          <View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={[styles.title, { color: colors.ink }]}>Gemini AI Deal Intelligence</Text>
              <View style={[styles.modelPill, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
                <Text style={[styles.modelPillText, { color: colors.primary }]}>Gemini 3.8 Flash</Text>
              </View>
            </View>
            <Text style={[styles.subtitle, { color: colors.muted }]}>
              Lead conversion analysis, objection handling & 1-click WhatsApp follow-ups
            </Text>
          </View>
        </View>

        {!strategy && (
          <Pressable
            style={[styles.generateBtn, { backgroundColor: colors.primary }]}
            onPress={handleGenerate}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="flash-outline" size={15} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.generateBtnText}>Analyze Lead & Generate Pitches</Text>
              </>
            )}
          </Pressable>
        )}
      </View>

      {/* Results View */}
      {strategy && (
        <View style={styles.strategyBody}>
          {/* Temperature & Score Bar */}
          <View
            style={[
              styles.scoreRow,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }
            ]}
          >
            <View style={styles.scoreItem}>
              <Text style={[styles.scoreLabel, { color: colors.muted }]}>Lead Conversion Probability</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
                <Text style={[styles.scoreValue, { color: colors.primary }]}>{strategy.dealScore}%</Text>
                <View
                  style={[
                    styles.tempBadge,
                    {
                      backgroundColor:
                        strategy.dealTemperature === "Hot"
                          ? "#FEE2E2"
                          : strategy.dealTemperature === "Warm"
                          ? "#FEF3C7"
                          : "#E0F2FE"
                    }
                  ]}
                >
                  <Text
                    style={[
                      styles.tempBadgeText,
                      {
                        color:
                          strategy.dealTemperature === "Hot"
                            ? "#DC2626"
                            : strategy.dealTemperature === "Warm"
                            ? "#D97706"
                            : "#0284C7"
                      }
                    ]}
                  >
                    {strategy.dealTemperature === "Hot" ? "🔥 Hot Lead" : strategy.dealTemperature === "Warm" ? "⚡ Warm Lead" : "❄️ Cooling Lead"}
                  </Text>
                </View>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={[styles.scoreItem, { flex: 2 }]}>
              <Text style={[styles.scoreLabel, { color: colors.muted }]}>Strategic Insight</Text>
              <Text style={[styles.insightText, { color: colors.ink }]}>{strategy.temperatureReason}</Text>
            </View>
          </View>

          {/* Recommended Next Step */}
          {strategy.recommendedAction && (
            <View style={[styles.actionBanner, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
              <Ionicons name="compass-outline" size={17} color={colors.primary} style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.actionBannerTitle, { color: colors.primary }]}>Recommended Representative Action</Text>
                <Text style={[styles.actionBannerText, { color: colors.inkSecondary }]}>
                  {strategy.recommendedAction}
                </Text>
              </View>
            </View>
          )}

          {/* Objection Handling */}
          {strategy.objectionHandling && strategy.objectionHandling.length > 0 && (
            <View style={{ marginTop: 14 }}>
              <Text style={[styles.sectionTitle, { color: colors.ink }]}>Anticipated Customer Objections & Rebuttals</Text>
              <View style={{ gap: 8, marginTop: 8 }}>
                {strategy.objectionHandling.map((item, idx) => (
                  <View
                    key={idx}
                    style={[styles.objectionCard, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                      <Ionicons name="help-circle-outline" size={15} color={colors.warning} />
                      <Text style={[styles.objectionTitle, { color: colors.warning }]}>
                        {item.objection}
                      </Text>
                    </View>
                    <Text style={[styles.objectionResponse, { color: colors.ink }]}>
                      {item.response}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* 3 WhatsApp Message Variants */}
          <View style={{ marginTop: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <Text style={[styles.sectionTitle, { color: colors.ink }]}>
                Tailored WhatsApp Follow-up Messages
              </Text>
              <Pressable
                style={[styles.reanalyzeBtn, { borderColor: colors.border }]}
                onPress={handleGenerate}
                disabled={loading}
              >
                <Ionicons name="refresh-outline" size={13} color={colors.muted} />
                <Text style={[styles.reanalyzeBtnText, { color: colors.muted }]}>Regenerate</Text>
              </Pressable>
            </View>

            <View style={{ gap: 10 }}>
              {strategy.whatsappMessages.map(msg => (
                <View
                  key={msg.id}
                  style={[styles.msgCard, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                >
                  <View style={styles.msgHeader}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                      <Ionicons name="logo-whatsapp" size={15} color="#25D366" />
                      <Text style={[styles.msgTitle, { color: colors.ink }]}>{msg.title}</Text>
                      <View style={[styles.msgBadge, { backgroundColor: colors.backgroundSecondary }]}>
                        <Text style={[styles.msgBadgeText, { color: colors.muted }]}>{msg.badge}</Text>
                      </View>
                    </View>

                    <View style={styles.msgActions}>
                      <Pressable
                        style={[styles.actionPill, { borderColor: colors.border, backgroundColor: colors.surface }]}
                        onPress={() => copyToClipboard(msg.text, msg.id)}
                        hitSlop={6}
                      >
                        <Ionicons
                          name={copiedId === msg.id ? "checkmark-outline" : "copy-outline"}
                          size={13}
                          color={copiedId === msg.id ? colors.success : colors.ink}
                        />
                        <Text style={[styles.actionPillText, { color: copiedId === msg.id ? colors.success : colors.ink }]}>
                          {copiedId === msg.id ? "Copied" : "Copy"}
                        </Text>
                      </Pressable>

                      {onAppendNotes && (
                        <Pressable
                          style={[styles.actionPill, { borderColor: colors.border, backgroundColor: colors.surface }]}
                          onPress={() => onAppendNotes(`[AI Pitch: ${msg.title}] ${msg.text}`)}
                          hitSlop={6}
                        >
                          <Ionicons name="add-circle-outline" size={13} color={colors.ink} />
                          <Text style={[styles.actionPillText, { color: colors.ink }]}>Add to Notes</Text>
                        </Pressable>
                      )}

                      <Pressable
                        style={[styles.sendWaBtn, { backgroundColor: "#25D366" }]}
                        onPress={() => openWhatsAppWithMessage(msg.text)}
                        hitSlop={6}
                      >
                        <Ionicons name="send" size={12} color="#FFFFFF" />
                        <Text style={styles.sendWaBtnText}>Send WhatsApp</Text>
                      </Pressable>
                    </View>
                  </View>

                  <Text style={[styles.msgText, { color: colors.inkSecondary }]}>{msg.text}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginVertical: 12
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
    minWidth: 260
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center"
  },
  title: {
    fontSize: 15,
    fontWeight: "700"
  },
  subtitle: {
    fontSize: 12,
    marginTop: 1
  },
  modelPill: {
    paddingHorizontal: 8,
    paddingVertical: 1,
    borderRadius: 10,
    borderWidth: 1
  },
  modelPillText: {
    fontSize: 10,
    fontWeight: "700"
  },
  generateBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    height: 38,
    borderRadius: 8
  },
  generateBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700"
  },
  strategyBody: {
    marginTop: 14
  },
  scoreRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 16
  },
  scoreItem: {
    flex: 1,
    minWidth: 180
  },
  scoreLabel: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5
  },
  scoreValue: {
    fontSize: 22,
    fontWeight: "800"
  },
  tempBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8
  },
  tempBadgeText: {
    fontSize: 11,
    fontWeight: "700"
  },
  divider: {
    width: 1,
    height: 40
  },
  insightText: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4
  },
  actionBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 10
  },
  actionBannerTitle: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase"
  },
  actionBannerText: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700"
  },
  objectionCard: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12
  },
  objectionTitle: {
    fontSize: 12,
    fontWeight: "700"
  },
  objectionResponse: {
    fontSize: 12,
    lineHeight: 17
  },
  reanalyzeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1
  },
  reanalyzeBtnText: {
    fontSize: 11,
    fontWeight: "600"
  },
  msgCard: {
    borderRadius: 10,
    borderWidth: 1,
    padding: 12
  },
  msgHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 8
  },
  msgTitle: {
    fontSize: 13,
    fontWeight: "700"
  },
  msgBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6
  },
  msgBadgeText: {
    fontSize: 10,
    fontWeight: "600"
  },
  msgActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  actionPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    height: 28,
    borderRadius: 6,
    borderWidth: 1
  },
  actionPillText: {
    fontSize: 11,
    fontWeight: "600"
  },
  sendWaBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 6
  },
  sendWaBtnText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700"
  },
  msgText: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace"
  }
});
