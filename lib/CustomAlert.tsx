import React, { useEffect, useState, useCallback, useRef } from "react";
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
import Ionicons from "@expo/vector-icons/Ionicons";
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
const pendingQueue: AlertData[] = [];

function notify(data: AlertData | null) {
  if (listeners.size === 0 && data) {
    // Queue until CustomAlertModal mounts instead of falling back to OS Alert
    pendingQueue.push(data);
    return;
  }
  listeners.forEach(fn => {
    try {
      fn(data);
    } catch {
      // Safe guard against listener errors
    }
  });
}

function inferType(title: string, message?: string, buttons?: AlertButton[]): AlertType {
  const combined = `${title || ""} ${message || ""}`.toLowerCase();

  if (
    buttons?.some(b => b.style === "destructive") ||
    combined.includes("delete") ||
    combined.includes("remove") ||
    combined.includes("revert")
  ) {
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
    combined.includes("restored") ||
    combined.includes("billed") ||
    combined.includes("finalized")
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
 * Drop-in branded replacement for React Native Alert.alert & window.confirm.
 * Renders uniformly across Web, iOS, and Android using our Autobahn UI theme.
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
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: title || "Notification",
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
  const activeIdRef = useRef<string | null>(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.94)).current;
  const isNativeDriver = Platform.OS !== "web";

  const showAlert = useCallback(
    (alert: AlertData) => {
      activeIdRef.current = alert.id;
      setCurrent(alert);
      fadeAnim.setValue(0);
      scaleAnim.setValue(0.94);
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 180, useNativeDriver: isNativeDriver }),
        Animated.spring(scaleAnim, { toValue: 1, friction: 8, tension: 75, useNativeDriver: isNativeDriver })
      ]).start();
    },
    [fadeAnim, scaleAnim, isNativeDriver]
  );

  const close = useCallback(
    (callback?: () => void) => {
      const closingId = activeIdRef.current;
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 0, duration: 130, useNativeDriver: isNativeDriver }),
        Animated.timing(scaleAnim, { toValue: 0.94, duration: 130, useNativeDriver: isNativeDriver })
      ]).start(() => {
        if (activeIdRef.current === closingId) {
          activeIdRef.current = null;
          setCurrent(null);
        }
        if (callback) {
          try {
            callback();
          } catch {
            // Prevent action exceptions from crashing alert
          }
        }
      });
    },
    [fadeAnim, scaleAnim, isNativeDriver]
  );

  useEffect(() => {
    const handler: Listener = alert => {
      if (alert) {
        showAlert(alert);
      } else {
        close();
      }
    };

    listeners.add(handler);
    if (pendingQueue.length > 0) {
      const next = pendingQueue.shift();
      if (next) showAlert(next);
    }

    return () => {
      listeners.delete(handler);
    };
  }, [showAlert, close]);

  if (!current) return null;

  const handleAction = (btn: AlertButton) => {
    close(btn.onPress);
  };

  const getIconConfig = () => {
    switch (current.type) {
      case "success":
        return {
          name: "checkmark-circle" as const,
          color: colors.success || "#10B981",
          bg: mode === "dark" ? "rgba(16, 185, 129, 0.16)" : "#ECFDF5",
          border: mode === "dark" ? "rgba(16, 185, 129, 0.35)" : "#A7F3D0"
        };
      case "error":
        return {
          name: "alert-circle" as const,
          color: colors.primary || "#DC2626",
          bg: mode === "dark" ? "rgba(239, 68, 68, 0.16)" : "#FEF2F2",
          border: mode === "dark" ? "rgba(239, 68, 68, 0.35)" : "#FECACA"
        };
      case "warning":
        return {
          name: "warning" as const,
          color: colors.warning || "#F59E0B",
          bg: mode === "dark" ? "rgba(245, 158, 11, 0.16)" : "#FFFBEB",
          border: mode === "dark" ? "rgba(245, 158, 11, 0.35)" : "#FDE68A"
        };
      case "info":
      default:
        return {
          name: "information-circle" as const,
          color: colors.info || "#3B82F6",
          bg: mode === "dark" ? "rgba(59, 130, 246, 0.16)" : "#EFF6FF",
          border: mode === "dark" ? "rgba(59, 130, 246, 0.35)" : "#BFDBFE"
        };
    }
  };

  const iconCfg = getIconConfig();
  const cardWidth = Math.min(width * 0.9, 400);

  return (
    <Modal visible transparent statusBarTranslucent animationType="none" onRequestClose={() => close()}>
      <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
        <Pressable style={styles.backdropDismiss} onPress={() => close()} />
        <Animated.View
          style={[
            styles.card,
            {
              width: cardWidth,
              backgroundColor: colors.surface,
              borderColor: colors.borderStrong || colors.border,
              transform: [{ scale: scaleAnim }]
            }
          ]}
        >
          {/* Branded Top Accent Bar */}
          <View style={[styles.accentBar, { backgroundColor: iconCfg.color }]} />

          {/* Top Eyebrow Brand Label */}
          <Text style={[styles.brandEyebrow, { color: colors.muted }]}>
            AUTOESTIMATOR • MAHINDRA
          </Text>

          {/* Icon Badge */}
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
                btnBorder = colors.primaryDark || colors.primary;
                textColor = "#FFFFFF";
              } else if (isPrimary) {
                if (current.type === "success") {
                  btnBg = colors.success || "#10B981";
                  btnBorder = colors.success || "#10B981";
                  textColor = "#FFFFFF";
                } else {
                  btnBg = colors.primary;
                  btnBorder = colors.primaryDark || colors.primary;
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
                    pressed && { opacity: 0.84, transform: [{ scale: 0.99 }] }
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
                    numberOfLines={1}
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
    backgroundColor: "rgba(5, 10, 20, 0.76)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20
  },
  backdropDismiss: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    paddingTop: 22,
    paddingBottom: 22,
    paddingHorizontal: 22,
    alignItems: "center",
    overflow: "hidden",
    position: "relative",
    ...Platform.select({
      web: {
        boxShadow: "0 24px 55px rgba(0, 0, 0, 0.52)"
      },
      default: {
        elevation: 16
      }
    })
  },
  accentBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 4
  },
  brandEyebrow: {
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 14,
    marginTop: 4
  },
  iconWrapper: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: -0.3,
    marginBottom: 8
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginBottom: 22,
    paddingHorizontal: 4
  },
  buttonsRow: {
    width: "100%",
    flexDirection: "row",
    gap: 10,
    marginTop: 4
  },
  buttonsCol: {
    flexDirection: "column"
  },
  actionBtn: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16
  },
  actionBtnText: {
    fontSize: 14,
    letterSpacing: 0.2
  }
});
