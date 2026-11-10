import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  useWindowDimensions,
  Platform,
  Linking,
  Alert
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useTheme } from "../lib/Theme";
import { Navbar } from "../lib/Navbar";
import { BottomBar } from "../lib/BottomBar";
import { BrandLogo } from "../lib/BrandLogo";

export default function DownloadPage() {
  const { colors, mode } = useTheme();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;
  const [copied, setCopied] = useState(false);

  // Direct download URL for the APK
  const apkDownloadUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/downloads/autobahn-mahindra.apk`
      : "/downloads/autobahn-mahindra.apk";

  const handleDownload = () => {
    if (Platform.OS === "web") {
      // Create download trigger on web
      const link = document.createElement("a");
      link.href = apkDownloadUrl;
      link.download = "autobahn-mahindra-estimator.apk";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      Linking.openURL(apkDownloadUrl).catch(() => {
        Alert.alert("Download", "APK download started in browser.");
      });
    }
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(
      `🚗 *Autobahn Mahindra Accessories Estimator*\n\nDownload the official Android mobile app for dealership staff:\n${apkDownloadUrl}\n\n• Live Real-time Sync\n• Customer Quotations & PDF\n• Stock & Pricing Updates`
    );
    Linking.openURL(`https://wa.me/?text=${text}`);
  };

  const handleCopyLink = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(apkDownloadUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } else {
      Alert.alert("Link Copied", apkDownloadUrl);
    }
  };

  const steps = [
    {
      step: "1",
      icon: "cloud-download-outline" as const,
      title: "Download the APK",
      desc: "Tap the 'Download Android APK' button above to save the installation file onto your device."
    },
    {
      step: "2",
      icon: "shield-checkmark-outline" as const,
      title: "Allow Installation",
      desc: "If Android prompts 'File might be harmful', tap 'Download anyway'. When opening, allow installation from your browser."
    },
    {
      step: "3",
      icon: "checkmark-circle-outline" as const,
      title: "Tap Install & Launch",
      desc: "Tap Open -> Install. Once installed, tap Open to launch the Autobahn Mahindra workspace."
    },
    {
      step: "4",
      icon: "sync-outline" as const,
      title: "Real-Time Cloud Connected",
      desc: "Sign in with your staff account. All vehicles, prices, and enquiries will sync live with HQ."
    }
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <Navbar user={null} showBack onBackPress={() => router.replace("/")} />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          isDesktop && styles.desktopScrollContent
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Main Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroLogoSection}>
            <View style={styles.badgeRow}>
              <View style={styles.dealerBadge}>
                <Ionicons name="logo-android" size={14} color="#10B981" />
                <Text style={styles.dealerBadgeText}>OFFICIAL ANDROID APPLICATION</Text>
              </View>
            </View>

            <BrandLogo size="md" lightMode={false} centered />

            <Text style={styles.heroTitle}>Autobahn Mahindra Mobile Estimator</Text>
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
                <Ionicons name="download" size={22} color="#FFFFFF" />
                <View style={styles.downloadBtnCol}>
                  <Text style={styles.downloadBtnMain}>Download Android APK</Text>
                  <Text style={styles.downloadBtnSub}>v1.0.0 Enterprise • Direct Install</Text>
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
                <Text style={styles.metaText}>Size: ~45 MB</Text>
              </View>
              <Text style={styles.metaDot}>•</Text>
              <View style={styles.metaItem}>
                <Ionicons name="flash-outline" size={14} color="#10B981" />
                <Text style={[styles.metaText, { color: "#10B981" }]}>Supabase Realtime</Text>
              </View>
            </View>
          </View>

          {/* Share & Copy Link Section */}
          <View style={[styles.shareSection, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.shareTextCol}>
              <Text style={[styles.shareTitle, { color: colors.ink }]}>Distribute to Dealership Team</Text>
              <Text style={[styles.shareSub, { color: colors.muted }]}>
                Share this page or the direct download link with your sales executives.
              </Text>
            </View>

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
          </View>
        </View>

        {/* Installation Instructions */}
        <Text style={[styles.sectionHeading, { color: colors.ink }]}>
          How to Install on Android Phone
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

        {/* Security Note */}
        <View style={[styles.securityNotice, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
          <Ionicons name="shield-checkmark" size={24} color="#10B981" />
          <View style={styles.securityNoticeTextCol}>
            <Text style={[styles.securityNoticeTitle, { color: colors.ink }]}>
              Official Mahindra Dealership Internal Build
            </Text>
            <Text style={[styles.securityNoticeDesc, { color: colors.muted }]}>
              This application is signed for Autobahn Mahindra internal use. It securely connects to your dealership's private cloud database and uses SSL encryption for all customer quotation data.
            </Text>
          </View>
        </View>
      </ScrollView>

      <BottomBar user={null} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1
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
    backgroundColor: "#0A0F1D",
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
    backgroundColor: "#DC2626",
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 14,
    minWidth: 260,
    justifyContent: "center",
    ...Platform.select({
      web: {
        boxShadow: "0 4px 14px rgba(220, 38, 38, 0.4)"
      },
      default: {
        elevation: 4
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
    borderRadius: 14
  },
  whatsappBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800"
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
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
    padding: 20,
    borderWidth: 1,
    borderTopWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 16
  },
  shareTextCol: {
    flex: 1,
    minWidth: 240
  },
  shareTitle: {
    fontSize: 14,
    fontWeight: "800"
  },
  shareSub: {
    fontSize: 12,
    marginTop: 2
  },
  copyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1
  },
  copyBtnText: {
    fontSize: 13,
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
