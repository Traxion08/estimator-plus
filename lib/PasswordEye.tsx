import { useEffect, useRef } from "react";
import { Animated, Platform, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export function PasswordEye({ visible, enabled, onPress, color = "#374151" }: { visible: boolean; enabled: boolean; onPress: () => void; color?: string }) {
  const progress = useRef(new Animated.Value(visible ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(progress, { toValue: visible ? 1 : 0, useNativeDriver: Platform.OS !== "web", damping: 14, stiffness: 180 }).start();
  }, [progress, visible]);
  return <Pressable accessibilityLabel={visible ? "Hide password" : "Show password"} disabled={!enabled} style={s.button} onPress={onPress}>
    {enabled && <Animated.View style={{ transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] }) }, { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ["-12deg", "0deg"] }) }] }}>
      <Ionicons name={visible ? "eye" : "eye-off"} size={21} color={color} />
    </Animated.View>}
  </Pressable>;
}

const s = StyleSheet.create({ button: { position: "absolute", right: 8, top: 0, width: 38, height: 48, alignItems: "center", justifyContent: "center" } });
