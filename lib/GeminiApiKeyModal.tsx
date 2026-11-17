import React, { useEffect, useState } from "react";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  ActivityIndicator,
  Platform,
  useWindowDimensions
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import { useTheme } from "./Theme";
import { getGeminiApiKey, saveGeminiApiKey, testGeminiConnection } from "./gemini";

interface GeminiApiKeyModalProps {
  visible: boolean;
  onClose: () => void;
  onKeySaved?: () => void;
}

export function GeminiApiKeyModal({ visible, onClose, onKeySaved }: GeminiApiKeyModalProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 640;

  const [keyInput, setKeyInput] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (visible) {
      setTestResult(null);
      getGeminiApiKey().then(k => setKeyInput(k || ""));
    }
  }, [visible]);

  const handleTest = async () => {
    if (!keyInput.trim()) {
      setTestResult({ success: false, message: "Please paste your Gemini API key before testing." });
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testGeminiConnection(keyInput.trim());
      setTestResult(res);
    } catch (e: any) {
      setTestResult({ success: false, message: e?.message || "Connection check failed." });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveGeminiApiKey(keyInput.trim());
      if (onKeySaved) onKeySaved();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const openAiStudio = () => {
    Linking.openURL("https://aistudio.google.com/apikey");
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View
          style={[
            styles.container,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              width: isDesktop ? 520 : "92%"
            }
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={styles.headerLeft}>
              <View style={[styles.iconWrap, { backgroundColor: colors.primaryGlow }]}>
                <Ionicons name="sparkles" size={20} color={colors.primary} />
              </View>
              <View>
                <Text style={[styles.title, { color: colors.ink }]}>Gemini 3.8 Flash Settings</Text>
                <Text style={[styles.subtitle, { color: colors.muted }]}>Google AI Studio API Key</Text>
              </View>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <Ionicons name="close" size={20} color={colors.muted} />
            </Pressable>
          </View>

          {/* Body */}
          <View style={styles.body}>
            <Text style={[styles.desc, { color: colors.inkSecondary }]}>
              Enter your Google Gemini API key to activate live AI accessory bundle generation, cross-selling insights,
              and CRM deal closing intelligence powered by{" "}
              <Text style={{ fontWeight: "700", color: colors.primary }}>Gemini 3.8 Flash</Text>.
            </Text>

            <View style={[styles.keyInputWrap, { borderColor: colors.border, backgroundColor: colors.backgroundSecondary }]}>
              <Ionicons name="key-outline" size={18} color={colors.muted} style={{ marginRight: 8 }} />
              <TextInput
                style={[styles.input, { color: colors.ink }]}
                placeholder="AIzaSy..."
                placeholderTextColor={colors.mutedLight}
                value={keyInput}
                onChangeText={setKeyInput}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry={!showKey}
              />
              <Pressable onPress={() => setShowKey(!showKey)} hitSlop={8} style={{ padding: 4 }}>
                <Ionicons name={showKey ? "eye-off-outline" : "eye-outline"} size={18} color={colors.muted} />
              </Pressable>
            </View>

            {/* Test result message */}
            {testResult && (
              <View
                style={[
                  styles.resultBadge,
                  {
                    backgroundColor: testResult.success ? colors.successLight : "#FEE2E2",
                    borderColor: testResult.success ? colors.success : "#DC2626"
                  }
                ]}
              >
                <Ionicons
                  name={testResult.success ? "checkmark-circle" : "alert-circle"}
                  size={16}
                  color={testResult.success ? colors.success : "#DC2626"}
                  style={{ marginRight: 6 }}
                />
                <Text
                  style={[
                    styles.resultText,
                    { color: testResult.success ? colors.success : "#B91C1C" }
                  ]}
                >
                  {testResult.message}
                </Text>
              </View>
            )}

            {/* Helper link */}
            <Pressable style={styles.studioLink} onPress={openAiStudio}>
              <Ionicons name="open-outline" size={15} color={colors.primary} />
              <Text style={[styles.studioLinkText, { color: colors.primary }]}>
                Get a free API key at Google AI Studio
              </Text>
            </Pressable>
          </View>

          {/* Footer actions */}
          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <Pressable
              style={[styles.testBtn, { borderColor: colors.border, backgroundColor: colors.surfaceSubtle }]}
              onPress={handleTest}
              disabled={testing}
            >
              {testing ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <>
                  <Ionicons name="flash-outline" size={15} color={colors.ink} style={{ marginRight: 6 }} />
                  <Text style={[styles.testBtnText, { color: colors.ink }]}>Test Key</Text>
                </>
              )}
            </Pressable>

            <View style={styles.footerRight}>
              <Pressable style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={onClose}>
                <Text style={[styles.cancelBtnText, { color: colors.muted }]}>Cancel</Text>
              </Pressable>

              <Pressable
                style={[styles.saveBtn, { backgroundColor: colors.primary }]}
                onPress={handleSave}
                disabled={saving}
              >
                <Text style={styles.saveBtnText}>Save Key</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(10, 15, 29, 0.75)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16
  },
  container: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    maxWidth: 540,
    ...Platform.select({
      web: { boxShadow: "0 20px 40px rgba(0,0,0,0.4)" },
      default: { elevation: 12 }
    })
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center"
  },
  title: {
    fontSize: 16,
    fontWeight: "700"
  },
  subtitle: {
    fontSize: 12
  },
  closeBtn: {
    padding: 4
  },
  body: {
    padding: 20
  },
  desc: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 16
  },
  keyInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 12
  },
  input: {
    flex: 1,
    fontSize: 13,
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace"
  },
  resultBadge: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 12
  },
  resultText: {
    fontSize: 12,
    flex: 1,
    fontWeight: "500"
  },
  studioLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4
  },
  studioLinkText: {
    fontSize: 12,
    fontWeight: "600",
    textDecorationLine: "underline"
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 1
  },
  testBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 8,
    borderWidth: 1
  },
  testBtnText: {
    fontSize: 13,
    fontWeight: "600"
  },
  footerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  cancelBtn: {
    paddingHorizontal: 14,
    height: 38,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
    borderWidth: 1
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: "600"
  },
  saveBtn: {
    paddingHorizontal: 16,
    height: 38,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8
  },
  saveBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700"
  }
});
