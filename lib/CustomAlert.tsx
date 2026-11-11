import React, { useEffect, useState, useCallback } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  Animated,
  useWindowDimensions,
  Platform
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "./Theme";

export type AlertType = "success" | "error" | "warning" | "info";

export interface AlertButton {
  text: string;
  onPress?: () => void;
  style?: "default" | "cancel" | "destructive";
}

export interface AlertData {
  id: string;
  title: string;
  message?: string;
  type: AlertType;
  buttons: AlertButton[];
}

type Listener = (alert: AlertData | null) => void;
const listeners = new Set<Listener>();

function notify(data: AlertData | null) {
  listeners.forEach(fn => fn(data));
}

function inferType(title: string, message?: string, buttons?: AlertButton[]): AlertType {
  const combined = `${title} ${message || ""}`.toLowerCase();
  
  if (buttons?.some(b => b.style === "destructive") || combined.includes("delete") || combined.includes("remove")) {
    return "warning";
  }
  if (
    combined.includes("success") ||
    combined.includes("saved") ||
    combined.includes("updated") ||
    combined.includes("created") ||
    combined.includes("recorded") ||
    combined.includes("added") ||
    combined.includes("exported") ||
    combined.includes("initiated") ||
    combined.includes("restored")
  ) {
    return "success";
  }
  if (
    combined.includes("error") ||
    combined.includes("invalid") ||
    combined.includes("incomplete") ||
    combined.includes("cannot") ||
    combined.includes("failed") ||
    combined.includes("required") ||
    combined.includes("empty")
  ) {
    return "error";
  }
  if (combined.includes("warning") || combined.includes("caution") || combined.includes("attention")) {
    return "warning";
  }
  return "info";
}

/**
 * Drop-in, beautifully branded replacement for React Native's Alert.alert.
 * Works seamlessly across Web, iOS, and Android.
 */
export function customAlert(
  title: string,
  message?: string,
  buttons?: AlertButton[],
  explicitType?: AlertType
) {
  const resolvedButtons: AlertButton[] =
    buttons && buttons.length > 0 ? buttons : [{ text: "OK", style: "default" }];

  const type = explicitType || inferType(title, message, resolvedButtons);

  notify({
    id: String(Date.now()),
    title,
    message,
    type,
    buttons: resolvedButtons
  });
}

export const showSuccess = (title: string, message?: string, onOk?: () => void) => {
  customAlert(title, message, [{ text: "Got It", onPress: onOk, style: "default" }], "success");
};

export const showError = (title: string, message?: string, onOk?: () => void) => {
  customAlert(title, message, [{ text: "Dismiss", onPress: onOk, style: "cancel" }], "error");
};

export const showConfirm = (
  title: string,
  message: string,
  onConfirm: () => void,
  onCancel?: () => void,
  confirmLabel: string = "Confirm",
  isDestructive: boolean = false
) => {
  customAlert(
    title,
    message,
    [
      { text: "Cancel", onPress: onCancel, style: "cancel" },
      { text: confirmLabel, onPress: onConfirm, style: isDestructive ? "destructive" : "default" }
    ],
    isDestructive ? "warning" : "info"
  );
};

export function CustomAlertModal() {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const [current, setCurrent] = useState<AlertData | null>(null);
  const [fadeAnim] = useState(new Animated.Value(0));
  const [scaleAnim] = useState(new Animated.Value(0.92));

  const close = useCallback(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 0, duration: 150, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 0.95, duration: 150, useNativeDriver: true })
    ]).start(() => {
      setCurrent(null);
    });
  }, [fadeAnim, scaleAnim]);

  useEffect(() => {
    const handler: Listener = alert => {
      if (alert) {
        setCurrent(alert);
        fadeAnim.setValue(0);
        scaleAnim.setValue(0.92);
        Animated.parallel([
          Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
          Animated.spring(scaleAnim, { toValue: 1, friction: 8, tension: 70, useNativeDriver: true })
        ]).start();
      } else {
        close();
      }
    };

    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, [close, fadeAnim, scaleAnim]);

  if (!current) return null;

  const handleAction = (btn: AlertButton) => {
    close();
    if (btn.onPress) {
      setTimeout(() => {
        btn.onPress?.();
      }, 180);
    }
  };

  const getIconConfig = () => {
    switch (current.type) {
      case "success":
        return {
          name: "checkmark-circle" as const,
          color: colors.success,
          bg: mode === "dark" ? "rgba(16, 185, 129, 0.15)" : "#ECFDF5",
          border: mode === "dark" ? "rgba(16, 185, 129, 0.3)" : "#A7F3D0"
        };
      case "error":
        return {
          name: "alert-circle" as const,
          color: colors.primary,
          bg: mode === "dark" ? "rgba(239, 68, 68, 0.15)" : "#FEF2F2",
          border: mode === "dark" ? "rgba(239, 68, 68, 0.3)" : "#FECACA"
        };
      case "warning":
        return {
          name: "warning" as const,
          color: colors.warning,
          bg: mode === "dark" ? "rgba(245, 158, 11, 0.15)" : "#FFFBEB",
          border: mode === "dark" ? "rgba(245, 158, 11, 0.3)" : "#FDE68A"
        };
      case "info":
      default:
        return {
          name: "information-circle" as const,
          color: colors.info,
          bg: mode === "dark" ? "rgba(59, 130, 246, 0.15)" : "#EFF6FF",
          border: mode === "dark" ? "rgba(59, 130, 246, 0.3)" : "#BFDBFE"
        };
    }
  };

  const iconCfg = getIconConfig();
  const cardWidth = Math.min(width * 0.88, 380);

  return (
    <Modal visible transparent animationType="none" onRequestClose={close}>
      <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
        <Pressable style={styles.backdropDismiss} onPress={close} />
        <Animated.View
          style={[
            styles.card,
            {
              width: cardWidth,
              backgroundColor: colors.surface,
              borderColor: colors.borderStrong,
              opacity: fadeAnim,
              transform: [{ scale: scaleAnim }]
            }
          ]}
        >
          {/* Top Decorative Icon */}
          <View
            style={[
              styles.iconWrapper,
              { backgroundColor: iconCfg.bg, borderColor: iconCfg.border }
            ]}
          >
            <Ionicons name={iconCfg.name} size={30} color={iconCfg.color} />
          </View>

          {/* Title */}
          <Text style={[styles.title, { color: colors.ink }]}>{current.title}</Text>

          {/* Message */}
          {current.message ? (
            <Text style={[styles.message, { color: colors.inkSecondary }]}>
              {current.message}
            </Text>
          ) : null}

          {/* Action Buttons */}
          <View
            style={[
              styles.buttonsRow,
              current.buttons.length > 2 && styles.buttonsCol
            ]}
          >
            {current.buttons.map((btn, idx) => {
              const isDestructive = btn.style === "destructive";
              const isCancel = btn.style === "cancel";
              const isPrimary = !isCancel && !isDestructive;

              let btnBg = colors.surfaceSubtle;
              let btnBorder = colors.border;
              let textColor = colors.ink;

              if (isDestructive) {
                btnBg = colors.primary;
                btnBorder = colors.primaryDark;
                textColor = "#FFFFFF";
              } else if (isPrimary) {
                if (current.type === "success") {
                  btnBg = colors.success;
                  btnBorder = colors.success;
                  textColor = "#FFFFFF";
                } else {
                  btnBg = colors.primary;
                  btnBorder = colors.primaryDark;
                  textColor = "#FFFFFF";
                }
              }

              return (
                <Pressable
                  key={idx}
                  onPress={() => handleAction(btn)}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    {
                      backgroundColor: btnBg,
                      borderColor: btnBorder
                    },
                    current.buttons.length <= 2 && { flex: 1 },
                    pressed && { opacity: 0.82 }
                  ]}
                  accessibilityLabel={btn.text}
                >
                  <Text
                    style={[
                      styles.actionBtnText,
                      {
                        color: textColor,
                        fontWeight: isCancel ? "600" : "800"
                      }
                    ]}
                  >
                    {btn.text}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(5, 10, 20, 0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20
  },
  backdropDismiss: {
    ...StyleSheet.absoluteFill
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    paddingTop: 26,
    paddingBottom: 22,
    paddingHorizontal: 22,
    alignItems: "center",
    ...Platform.select({
      web: {
        boxShadow: "0 20px 45px rgba(0, 0, 0, 0.45)"
      },
      default: {
        elevation: 12
      }
    })
  },
  iconWrapper: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14
  },
  title: {
    fontSize: 17.5,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: -0.3,
    marginBottom: 8
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginBottom: 20,
    paddingHorizontal: 6
  },
  buttonsRow: {
    width: "100%",
    flexDirection: "row",
    gap: 10,
    marginTop: 6
  },
  buttonsCol: {
    flexDirection: "column"
  },
  actionBtn: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16
  },
  actionBtnText: {
    fontSize: 14.5,
    letterSpacing: 0.2
  }
});
