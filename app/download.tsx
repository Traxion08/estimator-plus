import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Platform,
  Linking,
  Image,
  TextInput,
  useWindowDimensions
} from "react-native";
import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { customAlert } from "../lib/CustomAlert";
import { BrandLogo } from "../lib/BrandLogo";
import { loadSession, AppUser } from "../data/store";

const CUSTOM_APK_URL_KEY = "autobahn_custom_apk_download_url";

export default function DownloadPage() {
  const colors = {
    background: "#0A0A0B",
    surface: "#141416",
    surfaceSubtle: "#1C1C1F",
    border: "#2A2A2E",
    ink: "#F5F5F5",
    muted: "#A1A1AA",
    primary: "#E11D2E",
    success: "#22C55E"
  };
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;

  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [copied, setCopied] = useState(false);
  const [customUrl, setCustomUrl] = useState("");
  const [isEditingUrl, setIsEditingUrl] = useState(false);
  const [downloading, setDownloading] = useState(false);

  // Same-origin nginx proxy URL so the downloaded file is always named Autoestimator.apk
  const defaultApkUrl =
    Platform.OS === "web" && typeof window !== "undefined" && !window.location.hostname.includes("localhost")
      ? `${window.location.origin}/downloads/Autoestimator.apk`
      : "https://autobahnestimator.vercel.app/downloads/Autoestimator.apk";

  const activeApkUrl = customUrl.trim() || defaultApkUrl;

  useEffect(() => {
    if (Platform.OS !== "web") {
      router.replace("/");
      return;
    }
    loadSession().then(u => setCurrentUser(u));
    AsyncStorage.getItem(CUSTOM_APK_URL_KEY).then(saved => {
      if (saved) setCustomUrl(saved);
    });
  }, []);

  const handleSaveCustomUrl = async () => {
    if (customUrl.trim()) {
      await AsyncStorage.setItem(CUSTOM_APK_URL_KEY, customUrl.trim());
      customAlert("URL Updated", "Mobile APK download URL has been successfully updated.", undefined, "success");
    } else {
      await AsyncStorage.removeItem(CUSTOM_APK_URL_KEY);
      customAlert("Reset to Default", "Download URL restored to official server APK package.", undefined, "info");
    }
    setIsEditingUrl(false);
  };

  const handleDownload = () => {
    setDownloading(true);
    try {
      if (Platform.OS === "web" && typeof document !== "undefined") {
        // Create an explicit download link
        const a = document.createElement("a");
        a.href = activeApkUrl;
        a.download = "Autoestimator.apk";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        setTimeout(() => {
          setDownloading(false);
        }, 1200);
      } else {
        Linking.openURL(activeApkUrl)
          .catch(() => {
            customAlert("Download Link Ready", "Unable to open link automatically. Use the copy button below to download the APK.", undefined, "info");
          })
          .finally(() => {
            setDownloading(false);
          });
      }
    } catch (e) {
      setDownloading(false);
      customAlert("Download Link Ready", "If download doesn't start automatically, copy the direct APK link below.", undefined, "info");
    }
  };

  const handleShareWhatsApp = () => {
    try {
      const text = encodeURIComponent(
        `🚗 *Autoestimator - Mahindra Accessories Suite*\n\nDownload the official Android mobile app for dealership staff:\n${activeApkUrl}\n\n• Live Real-time Supabase Cloud Sync\n• Customer Quotations & PDF Generator\n• Stock & Pricing Updates`
      );
      Linking.openURL(`https://wa.me/?text=${text}`).catch(() => {
        customAlert("WhatsApp Not Found", "Could not open WhatsApp. Please ensure WhatsApp is installed on this device.", undefined, "warning");
      });
    } catch (err) {
      customAlert("Action Unavailable", "Could not initiate WhatsApp sharing.", undefined, "warning");
    }
  };

  const handleCopyLink = () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(activeApkUrl)
          .then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 3000);
          })
          .catch(() => {
            customAlert("Direct APK Link", activeApkUrl, undefined, "info");
          });
      } else {
        customAlert("Direct APK Link", activeApkUrl, undefined, "info");
      }
    } catch {
      customAlert("Direct APK Link", activeApkUrl, undefined, "info");
    }
  };

  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=${encodeURIComponent(
    activeApkUrl
  )}`;

  const isSuperAdmin = currentUser?.role === "super_admin";

  const steps = [
    {
      step: "1",
      icon: "cloud-download-outline" as const,
      title: "Download the APK",
      desc: "Click 'Download Android APK' or scan the QR code using your Android camera."
    },
    {
      step: "2",
      icon: "shield-checkmark-outline" as const,
      title: "Allow Unknown Sources",
      desc: "If Android prompts 'File might be harmful', tap 'Download anyway'. When opening, allow installation."
    },
    {
      step: "3",
      icon: "checkmark-circle-outline" as const,
      title: "Tap Install & Open",
      desc: "Tap Open -> Install. Once installed, launch the Autoestimator workspace."
    },
    {
      step: "4",
      icon: "sync-outline" as const,
      title: "Real-Time Cloud Connected",
      desc: "Sign in with your dealership staff credentials. All branches, vehicles, and quotes sync live."
    }
  ];

  if (Platform.OS !== "web") {
    return null;
  }

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(currentUser ? "/" : "/login");
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar style="light" translucent backgroundColor="transparent" />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isDesktop && styles.desktopScrollContent
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.standaloneTopBar}>
          <Pressable
            onPress={handleBack}
            style={({ pressed }) => [
              styles.backBtn,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border
              },
              pressed && { opacity: 0.78 }
            ]}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={17} color={colors.ink} />
            <Text style={[styles.backBtnText, { color: colors.ink }]}>Back</Text>
          </Pressable>
        </View>

        {/* Main Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroLogoSection}>
            <View style={styles.badgeRow}>
              <View style={styles.dealerBadge}>
                <Ionicons name="logo-android" size={14} color="#10B981" />
                <Text style={styles.dealerBadgeText}>OFFICIAL ANDROID ENTERPRISE BUILD</Text>
              </View>
            </View>

            <BrandLogo size="lg" lightMode={false} centered />

            <Text style={styles.heroTitle}>Autoestimator Mobile Suite</Text>
            <Text style={styles.heroSubtitle}>
              Direct install for dealership tablets & sales executive smartphones with 24/7 cloud sync.
            </Text>

            {/* Big Action Buttons */}
            <View style={styles.actionBtnRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.downloadBtn,
                  pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] }
                ]}
                onPress={handleDownload}
              >
                <Ionicons name="download" size={24} color="#FFFFFF" />
                <View style={styles.downloadBtnCol}>
                  <Text style={styles.downloadBtnMain}>
                    {downloading ? "Starting Download..." : "Download Android APK"}
                  </Text>
                  <Text style={styles.downloadBtnSub}>v1.0.2 Enterprise • Autoestimator.apk</Text>
                </View>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.whatsappBtn,
                  pressed && { opacity: 0.85 }
                ]}
                onPress={handleShareWhatsApp}
              >
                <Ionicons name="logo-whatsapp" size={20} color="#FFFFFF" />
                <Text style={styles.whatsappBtnText}>Share on WhatsApp</Text>
              </Pressable>
            </View>

            {/* Quick Meta Specs */}
            <View style={styles.metaRow}>
              <View style={styles.metaItem}>
                <Ionicons name="phone-portrait-outline" size={14} color="#94A3B8" />
                <Text style={styles.metaText}>Android 8.0+</Text>
              </View>
              <Text style={styles.metaDot}>•</Text>
              <View style={styles.metaItem}>
                <Ionicons name="cube-outline" size={14} color="#94A3B8" />
                <Text style={styles.metaText}>Ready to Install</Text>
              </View>
              <Text style={styles.metaDot}>•</Text>
              <View style={styles.metaItem}>
                <Ionicons name="flash-outline" size={14} color="#10B981" />
                <Text style={[styles.metaText, { color: "#10B981" }]}>Live Cloud Sync</Text>
              </View>
            </View>
          </View>

          {/* QR Code & Share Link Section */}
          <View style={[styles.shareSection, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.qrCol}>
              <View style={[styles.qrBox, { backgroundColor: "#FFFFFF" }]}>
                <Image
                  source={{ uri: qrCodeUrl }}
                  style={styles.qrImage}
                  resizeMode="contain"
                />
              </View>
              <Text style={[styles.qrNote, { color: colors.muted }]}>
                Scan with Android camera to download directly on your phone
              </Text>
            </View>

            <View style={styles.shareTextCol}>
              <Text style={[styles.shareTitle, { color: colors.ink }]}>Distribute to Dealership Team</Text>
              <Text style={[styles.shareSub, { color: colors.muted }]}>
                Share this direct download link with sales executives across all branch showrooms.
              </Text>

              <View style={[styles.urlDisplayBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                <Text style={[styles.urlDisplayText, { color: colors.ink }]} numberOfLines={1}>
                  {activeApkUrl}
                </Text>
              </View>

              <View style={styles.copyRow}>
                <Pressable
                  style={[styles.copyBtn, { borderColor: colors.border, backgroundColor: colors.surfaceSubtle }]}
                  onPress={handleCopyLink}
                >
                  <Ionicons
                    name={copied ? "checkmark" : "copy-outline"}
                    size={16}
                    color={copied ? colors.success : colors.ink}
                  />
                  <Text style={[styles.copyBtnText, { color: copied ? colors.success : colors.ink }]}>
                    {copied ? "Link Copied!" : "Copy APK Link"}
                  </Text>
                </Pressable>

                {isSuperAdmin && (
                  <Pressable
                    style={[styles.editUrlBtn, { borderColor: colors.border }]}
                    onPress={() => setIsEditingUrl(v => !v)}
                  >
                    <Ionicons name="settings-outline" size={15} color={colors.primary} />
                    <Text style={[styles.editUrlBtnText, { color: colors.primary }]}>
                      {isEditingUrl ? "Cancel" : "Configure Custom URL"}
                    </Text>
                  </Pressable>
                )}
              </View>

              {/* Super Admin Custom URL Input */}
              {isEditingUrl && isSuperAdmin && (
                <View style={[styles.customUrlBox, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                  <Text style={[styles.customUrlLabel, { color: colors.ink }]}>
                    Custom APK / EAS Cloud Build URL (Optional)
                  </Text>
                  <TextInput
                    style={[styles.customUrlInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.ink }]}
                    placeholder="https://expo.dev/artifacts/eas/...apk or GitHub release URL"
                    placeholderTextColor={colors.muted}
                    value={customUrl}
                    onChangeText={setCustomUrl}
                    autoCapitalize="none"
                  />
                  <View style={styles.customUrlActions}>
                    <Pressable
                      style={[styles.saveUrlBtn, { backgroundColor: colors.primary }]}
                      onPress={handleSaveCustomUrl}
                    >
                      <Text style={styles.saveUrlBtnText}>Save URL</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.resetUrlBtn, { borderColor: colors.border }]}
                      onPress={() => {
                        setCustomUrl("");
                        AsyncStorage.removeItem(CUSTOM_APK_URL_KEY);
                        setIsEditingUrl(false);
                      }}
                    >
                      <Text style={[styles.resetUrlBtnText, { color: colors.muted }]}>Reset to Default</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Instant Mobile Install Section (PWA) */}
        <View style={[styles.pwaCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.pwaHeader}>
            <View style={[styles.pwaBadge, { backgroundColor: "rgba(16, 185, 129, 0.15)" }]}>
              <Ionicons name="sparkles" size={14} color="#10B981" />
              <Text style={styles.pwaBadgeText}>RECOMMENDED • INSTANT INSTALL (NO PARSE ERRORS)</Text>
            </View>
            <Text style={[styles.pwaTitle, { color: colors.ink }]}>
              Install Directly on Android Phone or Tablet
            </Text>
            <Text style={[styles.pwaDesc, { color: colors.muted }]}>
              Avoid APK parsing errors. Install the official Autoestimator app directly to your phone's home screen with one tap from your mobile browser:
            </Text>
          </View>

          <View style={styles.pwaStepsRow}>
            <View style={[styles.pwaStepBox, { backgroundColor: colors.surfaceSubtle }]}>
              <Text style={[styles.pwaStepNum, { color: colors.primary }]}>1</Text>
              <Text style={[styles.pwaStepTitle, { color: colors.ink }]}>Open on Phone</Text>
              <Text style={[styles.pwaStepSub, { color: colors.muted }]}>
                Open this website in Chrome or Samsung Internet on your phone.
              </Text>
            </View>

            <View style={[styles.pwaStepBox, { backgroundColor: colors.surfaceSubtle }]}>
              <Text style={[styles.pwaStepNum, { color: colors.primary }]}>2</Text>
              <Text style={[styles.pwaStepTitle, { color: colors.ink }]}>Tap Menu (⋮)</Text>
              <Text style={[styles.pwaStepSub, { color: colors.muted }]}>
                Tap the three dots (⋮) in the top-right corner of Chrome.
              </Text>
            </View>

            <View style={[styles.pwaStepBox, { backgroundColor: colors.surfaceSubtle }]}>
              <Text style={[styles.pwaStepNum, { color: colors.primary }]}>3</Text>
              <Text style={[styles.pwaStepTitle, { color: colors.ink }]}>Install App</Text>
              <Text style={[styles.pwaStepSub, { color: colors.muted }]}>
                Select "Install App" or "Add to Home screen" to launch fullscreen!
              </Text>
            </View>
          </View>
        </View>

        {/* Installation Instructions */}
        <Text style={[styles.sectionHeading, { color: colors.ink }]}>
          How to Install Standalone APK
        </Text>

        <View style={styles.stepsGrid}>
          {steps.map(s => (
            <View
              key={s.step}
              style={[
                styles.stepCard,
                { backgroundColor: colors.surface, borderColor: colors.border }
              ]}
            >
              <View style={styles.stepHeader}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>Step {s.step}</Text>
                </View>
                <Ionicons name={s.icon} size={22} color={colors.primary} />
              </View>
              <Text style={[styles.stepTitle, { color: colors.ink }]}>{s.title}</Text>
              <Text style={[styles.stepDesc, { color: colors.muted }]}>{s.desc}</Text>
            </View>
          ))}
        </View>

        {/* EAS Build Information for Admin */}
        {isSuperAdmin && (
          <View style={[styles.easCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.easCardHeader}>
              <Ionicons name="terminal-outline" size={20} color={colors.primary} />
              <Text style={[styles.easCardTitle, { color: colors.ink }]}>
                Standalone APK Compilation (EAS Build)
              </Text>
            </View>
            <Text style={[styles.easCardDesc, { color: colors.muted }]}>
              To compile a signed native APK binary (with binary DEX bytecode and Android keystore signature), run the EAS build command in your terminal or view completed builds on your Expo dashboard:
            </Text>
            <View style={styles.codeSnippet}>
              <Text style={styles.codeSnippetText}>npx eas-cli build -p android --profile preview</Text>
            </View>

            <Pressable
              style={[styles.easLinkBtn, { borderColor: colors.border, backgroundColor: colors.surfaceSubtle }]}
              onPress={() => Linking.openURL("https://expo.dev/accounts/traxion07/projects/accessory-estimator/builds")}
            >
              <Ionicons name="open-outline" size={16} color={colors.primary} />
              <Text style={[styles.easLinkBtnText, { color: colors.primary }]}>
                Open Expo EAS Cloud Builds Dashboard →
              </Text>
            </Pressable>
          </View>
        )}

        {/* Security Note */}
        <View style={[styles.securityNotice, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
          <Ionicons name="shield-checkmark" size={24} color="#10B981" />
          <View style={styles.securityNoticeTextCol}>
            <Text style={[styles.securityNoticeTitle, { color: colors.ink }]}>
              Official Mahindra Dealership Internal Build
            </Text>
            <Text style={[styles.securityNoticeDesc, { color: colors.muted }]}>
              This application is signed for Autoestimator internal use. It securely connects to your dealership's private cloud database and uses SSL encryption for all customer quotation data.
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1
  },
  standaloneTopBar: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    ...Platform.select({
      web: { cursor: "pointer" as any }
    })
  },
  backBtnText: {
    fontSize: 13.5,
    fontWeight: "700"
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 60
  },
  desktopScrollContent: {
    maxWidth: 960,
    width: "100%",
    alignSelf: "center",
    padding: 32,
    paddingBottom: 80
  },
  heroCard: {
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 28,
    ...Platform.select({
      web: {
        boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.2)"
      },
      default: {
        elevation: 4
      }
    })
  },
  heroLogoSection: {
    backgroundColor: "#141416",
    borderBottomWidth: 1,
    borderBottomColor: "#2A2A2E",
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: "center",
    gap: 12
  },
  badgeRow: {
    marginBottom: 4
  },
  dealerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(16, 185, 129, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.3)",
    borderRadius: 6,
    paddingVertical: 5,
    paddingHorizontal: 12
  },
  dealerBadgeText: {
    color: "#10B981",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: -0.4,
    textAlign: "center",
    marginTop: 4
  },
  heroSubtitle: {
    color: "#94A3B8",
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
    maxWidth: 520
  },
  actionBtnRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    marginTop: 12,
    width: "100%"
  },
  downloadBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#E11D2E",
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 10,
    minWidth: 260,
    justifyContent: "center",
    ...Platform.select({
      web: {
        cursor: "pointer" as any
      },
      default: {
        elevation: 2
      }
    })
  },
  downloadBtnCol: {
    alignItems: "flex-start"
  },
  downloadBtnMain: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 0.2
  },
  downloadBtnSub: {
    color: "rgba(255, 255, 255, 0.8)",
    fontSize: 11,
    fontWeight: "600",
    marginTop: 1
  },
  whatsappBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#25D366",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 14,
    ...Platform.select({
      web: {
        cursor: "pointer" as any
      }
    })
  },
  whatsappBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800"
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 8
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  metaText: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "600"
  },
  metaDot: {
    color: "#475569"
  },
  shareSection: {
    padding: 24,
    borderWidth: 1,
    borderTopWidth: 0,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 24
  },
  qrCol: {
    alignItems: "center",
    gap: 8,
    maxWidth: 200
  },
  qrBox: {
    width: 170,
    height: 170,
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      web: {
        boxShadow: "0 2px 8px rgba(0, 0, 0, 0.08)"
      }
    })
  },
  qrImage: {
    width: "100%",
    height: "100%"
  },
  qrNote: {
    fontSize: 11,
    textAlign: "center",
    lineHeight: 15
  },
  shareTextCol: {
    flex: 1,
    minWidth: 260
  },
  shareTitle: {
    fontSize: 15,
    fontWeight: "800"
  },
  shareSub: {
    fontSize: 12.5,
    marginTop: 3,
    lineHeight: 18
  },
  urlDisplayBox: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 12,
    marginBottom: 10
  },
  urlDisplayText: {
    fontSize: 12,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace"
  },
  copyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap"
  },
  copyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1
  },
  copyBtnText: {
    fontSize: 13,
    fontWeight: "700"
  },
  editUrlBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1
  },
  editUrlBtnText: {
    fontSize: 12,
    fontWeight: "700"
  },
  customUrlBox: {
    marginTop: 14,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8
  },
  customUrlLabel: {
    fontSize: 12,
    fontWeight: "700"
  },
  customUrlInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13
  },
  customUrlActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4
  },
  saveUrlBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 8
  },
  saveUrlBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  resetUrlBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1
  },
  resetUrlBtnText: {
    fontSize: 12,
    fontWeight: "700"
  },
  sectionHeading: {
    fontSize: 17,
    fontWeight: "900",
    marginBottom: 16,
    letterSpacing: -0.3
  },
  stepsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24
  },
  stepCard: {
    flex: 1,
    minWidth: 200,
    padding: 18,
    borderRadius: 14,
    borderWidth: 1
  },
  stepHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12
  },
  stepBadge: {
    backgroundColor: "rgba(220, 38, 38, 0.12)",
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6
  },
  stepBadgeText: {
    color: "#DC2626",
    fontSize: 11,
    fontWeight: "900"
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 6
  },
  stepDesc: {
    fontSize: 12,
    lineHeight: 18
  },
  easCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 18,
    marginBottom: 20,
    gap: 8
  },
  easCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  easCardTitle: {
    fontSize: 14,
    fontWeight: "800"
  },
  easCardDesc: {
    fontSize: 12,
    lineHeight: 17
  },
  codeSnippet: {
    backgroundColor: "#0A0A0B",
    borderRadius: 8,
    padding: 10,
    marginTop: 4
  },
  codeSnippetText: {
    color: "#38BDF8",
    fontSize: 12,
    fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace",
    fontWeight: "600"
  },
  easLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 8,
    alignSelf: "flex-start"
  },
  easLinkBtnText: {
    fontSize: 12.5,
    fontWeight: "800"
  },
  pwaCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 22,
    marginBottom: 24,
    gap: 16
  },
  pwaHeader: {
    gap: 6
  },
  pwaBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    alignSelf: "flex-start"
  },
  pwaBadgeText: {
    color: "#10B981",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.8
  },
  pwaTitle: {
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: -0.3
  },
  pwaDesc: {
    fontSize: 13,
    lineHeight: 18
  },
  pwaStepsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10
  },
  pwaStepBox: {
    flex: 1,
    minWidth: 180,
    padding: 14,
    borderRadius: 12,
    gap: 4
  },
  pwaStepNum: {
    fontSize: 16,
    fontWeight: "900"
  },
  pwaStepTitle: {
    fontSize: 13,
    fontWeight: "800"
  },
  pwaStepSub: {
    fontSize: 11.5,
    lineHeight: 16
  },
  securityNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    padding: 18,
    borderRadius: 14,
    borderWidth: 1
  },
  securityNoticeTextCol: {
    flex: 1
  },
  securityNoticeTitle: {
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 4
  },
  securityNoticeDesc: {
    fontSize: 12,
    lineHeight: 18
  }
});