import { Pressable, StyleSheet } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useTheme } from "./Theme";

type PasswordEyeProps = {
  enabled: boolean;
  visible: boolean;
  onPress: () => void;
  color?: string;
};

export function PasswordEye({ enabled, visible, onPress, color }: PasswordEyeProps) {
  const { colors } = useTheme();
  const iconColor = color || colors.muted;

  if (!enabled) return null;

  return (
    <Pressable
      style={styles.btn}
      onPress={onPress}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      accessibilityRole="button"
      accessibilityLabel={visible ? "Hide password" : "Show password"}
    >
      <Ionicons
        name={visible ? "eye-off-outline" : "eye-outline"}
        size={20}
        color={iconColor}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    position: "absolute",
    right: 14,
    top: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 10
  }
});
