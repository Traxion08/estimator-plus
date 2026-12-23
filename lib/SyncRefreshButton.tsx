import React, { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "./Theme";
import { playClickSound } from "./feedback";

interface SyncRefreshButtonProps {
  syncing: boolean;
  onPress: () => void;
  label?: string;
  compact?: boolean;
}

export function SyncRefreshButton({
  syncing,
  onPress,
  label = "Sync",
  compact = false,
}: SyncRefreshButtonProps) {
  const { colors } = useTheme();
  const spinAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (syncing) {
      spinAnim.setValue(0);
      const loop = Animated.loop(
        Animated.timing(spinAnim, {
          toValue: 1,
          duration: 750,
          easing: Easing.linear,
          useNativeDriver: false,
        })
      );
      loop.start();
      return () => loop.stop();
    } else {
      spinAnim.stopAnimation();
      spinAnim.setValue(0);
    }
  }, [syncing, spinAnim]);

  const spin = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <Pressable
      onPress={() => {
        if (syncing) return;
        playClickSound();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={syncing ? "Syncing live data" : "Sync live data"}
      style={({ pressed }) => [
        styles.btn,
        compact && styles.compactBtn,
        {
          backgroundColor: syncing ? colors.softPrimary : colors.surfaceSubtle,
          borderColor: syncing ? colors.primary : colors.border,
        },
        pressed && !syncing && { transform: [{ scale: 0.94 }], opacity: 0.85 },
      ]}
    >
      <Animated.View style={{ transform: [{ rotate: spin }] }}>
        <Ionicons
          name="sync-outline"
          size={15}
          color={syncing ? colors.primary : colors.ink}
        />
      </Animated.View>
      {!compact && (
        <Text
          style={[
            styles.label,
            { color: syncing ? colors.primary : colors.ink },
          ]}
        >
          {syncing ? "Syncing..." : label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  compactBtn: {
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
  },
});
