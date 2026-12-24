import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { AppUser, loadSession } from "../data/store";
import { useTheme } from "../lib/Theme";
import { Navbar, useFloatingHeader } from "../lib/Navbar";
import { BottomBar } from "../lib/BottomBar";
import { LoadingScreen } from "../lib/LoadingScreen";

const HOD_WORKFLOW_LINKS: {
  label: string;
  sub: string;
  icon: keyof typeof Ionicons.glyphMap;
  route: string;
}[] = [
  { label: "Branch & Team Hierarchy", sub: "Managers, branches, roles & live stats", icon: "git-network-outline", route: "/branch-team" },
  { label: "Enquiries", sub: "Customer pipeline & quotations", icon: "document-text-outline", route: "/enquiries" },
  { label: "QC Work Orders", sub: "Installation checklists & timestamps", icon: "checkmark-done-circle-outline", route: "/qc" },
  { label: "Store In-Charge", sub: "Billing & stock deduction", icon: "receipt-outline", route: "/store-incharge" },
  { label: "Stock & Assets", sub: "Asset & Stock Master", icon: "cube-outline", route: "/admin-assets" },
  { label: "Parts Edit Approvals", sub: "Approve or reject edits & deletions", icon: "create-outline", route: "/parts-edit" },
  { label: "Tasks & Broadcasts", sub: "Team messages & alerts", icon: "megaphone-outline", route: "/team-hub" },
];

export default function HoDDashboard() {
  const { colors } = useTheme();
  const { scrollY, onScroll, headerSpacer, isDesktop } = useFloatingHeader();
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSession().then((session) => {
      if (!session) {
        router.replace("/login");
        return;
      }
      if (session.role !== "hod" && session.role !== "super_admin") {
        router.replace("/");
        return;
      }
      setUser(session);
      setLoading(false);
    });
  }, []);

  if (loading) return <LoadingScreen message="Loading HoD Console..." />;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Navbar user={user} title="HoD Console" scrollY={scrollY} />

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.content,
          !isDesktop && { paddingTop: headerSpacer, paddingBottom: 108 },
          isDesktop && styles.desktopContent,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.ink }]}>
            HoD Accessories Console
          </Text>
          <Text style={[styles.sub, { color: colors.muted }]}>
            The full HoD webview dashboard runs on /admin (excluding Branches, Users, System Health, and Database). Use the shortcuts below to access mobile workflow modules.
          </Text>
        </View>

        <View style={{ gap: 10 }}>
          {HOD_WORKFLOW_LINKS.map((item) => (
            <Pressable
              key={item.route}
              onPress={() => router.push(item.route as any)}
              style={({ pressed }) => [
                styles.linkRow,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { opacity: 0.85 },
              ]}
            >
              <View style={[styles.iconBox, { backgroundColor: colors.softPrimary }]}>
                <Ionicons name={item.icon} size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.linkTitle, { color: colors.ink }]}>{item.label}</Text>
                <Text style={[styles.linkSub, { color: colors.muted }]}>{item.sub}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          ))}
        </View>
      </Animated.ScrollView>

      <BottomBar user={user} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 80 },
  desktopContent: { maxWidth: 820, width: "100%", alignSelf: "center", padding: 24 },
  card: { borderRadius: 16, borderWidth: 1, padding: 18, gap: 6 },
  title: { fontSize: 18, fontWeight: "800" },
  sub: { fontSize: 12.5, lineHeight: 18 },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  linkTitle: { fontSize: 14, fontWeight: "800" },
  linkSub: { fontSize: 11.5, marginTop: 1 },
});
