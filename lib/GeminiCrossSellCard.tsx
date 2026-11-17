import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "./Theme";
import { Vehicle, Accessory } from "../data/store";
import { formatINR } from "./QuotationPdf";
import { generateCrossSellRecommendations, CrossSellSuggestion } from "./gemini";

interface GeminiCrossSellCardProps {
  vehicle: Vehicle | null;
  selectedIds: (number | string)[];
  allAccessories: Accessory[];
  onAddAccessory: (id: number | string) => void;
}

export function GeminiCrossSellCard({
  vehicle,
  selectedIds,
  allAccessories,
  onAddAccessory
}: GeminiCrossSellCardProps) {
  const { colors } = useTheme();
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<CrossSellSuggestion[]>([]);
  const [insight, setInsight] = useState("");
  const [minimized, setMinimized] = useState(false);

  useEffect(() => {
    if (!vehicle || selectedIds.length === 0) {
      setSuggestions([]);
      return;
    }

    let isMounted = true;
    const fetchCrossSell = async () => {
      setLoading(true);
      try {
        const res = await generateCrossSellRecommendations(vehicle, selectedIds, allAccessories);
        if (isMounted) {
          setSuggestions(res.suggestions);
          setInsight(res.insight);
        }
      } catch {
        // Handled gracefully
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    // Debounce slightly to prevent thrashing while ticking items
    const timer = setTimeout(fetchCrossSell, 350);
    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [vehicle?.id, selectedIds.length]);

  if (!vehicle || selectedIds.length === 0 || suggestions.length === 0) {
    return null;
  }

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={[styles.iconWrap, { backgroundColor: colors.primaryGlow }]}>
            <Ionicons name="sparkles" size={14} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text style={[styles.title, { color: colors.ink }]}>Gemini Cross-Sell</Text>
              <View style={[styles.pill, { backgroundColor: colors.backgroundSecondary }]}>
                <Text style={[styles.pillText, { color: colors.primary }]}>AI Recommended</Text>
              </View>
            </View>
            {insight ? (
              <Text style={[styles.insight, { color: colors.muted }]} numberOfLines={1}>
                {insight}
              </Text>
            ) : null}
          </View>
        </View>

        <Pressable onPress={() => setMinimized(!minimized)} hitSlop={6} style={{ padding: 4 }}>
          <Ionicons
            name={minimized ? "chevron-down-outline" : "chevron-up-outline"}
            size={18}
            color={colors.muted}
          />
        </Pressable>
      </View>

      {!minimized && (
        <View style={{ marginTop: 10, gap: 8 }}>
          {loading ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6 }}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={[styles.loadingText, { color: colors.muted }]}>
                Analyzing cart with Gemini 3.8 Flash...
              </Text>
            </View>
          ) : (
            suggestions.slice(0, 2).map(item => (
              <View
                key={item.accessoryId}
                style={[
                  styles.suggestionRow,
                  { backgroundColor: colors.surface, borderColor: colors.border }
                ]}
              >
                <View style={{ flex: 1, marginRight: 8 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text style={[styles.itemName, { color: colors.ink }]}>{item.name}</Text>
                    <Text style={[styles.itemPrice, { color: colors.primary }]}>
                      {formatINR(item.price)}
                    </Text>
                  </View>
                  <Text style={[styles.itemReason, { color: colors.inkSecondary }]} numberOfLines={2}>
                    {item.reason}
                  </Text>
                </View>

                <Pressable
                  style={[styles.addBtn, { backgroundColor: colors.primaryGlow, borderColor: colors.primary }]}
                  onPress={() => onAddAccessory(item.accessoryId)}
                  hitSlop={6}
                >
                  <Ionicons name="add" size={14} color={colors.primary} />
                  <Text style={[styles.addBtnText, { color: colors.primary }]}>Add</Text>
                </Pressable>
              </View>
            ))
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginVertical: 10
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1
  },
  iconWrap: {
    width: 26,
    height: 26,
    borderRadius: 7,
    justifyContent: "center",
    alignItems: "center"
  },
  title: {
    fontSize: 12,
    fontWeight: "700"
  },
  pill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6
  },
  pillText: {
    fontSize: 9,
    fontWeight: "700"
  },
  insight: {
    fontSize: 11,
    marginTop: 1
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 8,
    borderRadius: 8,
    borderWidth: 1
  },
  itemName: {
    fontSize: 12,
    fontWeight: "700"
  },
  itemPrice: {
    fontSize: 11,
    fontWeight: "700"
  },
  itemReason: {
    fontSize: 11,
    marginTop: 2
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 6,
    borderWidth: 1
  },
  addBtnText: {
    fontSize: 11,
    fontWeight: "700"
  },
  loadingText: {
    fontSize: 11
  }
});
