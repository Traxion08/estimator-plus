import { useEffect, useRef, useState } from "react";
import { Animated, Image, Modal, Pressable, Text, View, StyleSheet, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { AppUser, clearSession } from "../data/store";
import { useTheme } from "./Theme";
import { ThemeSwitch } from "./ThemeSwitch";

export function ProfileDrawer({ user }: { user: AppUser | null }) {
  const [open, setOpen] = useState(false);
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const slideX = useRef(new Animated.Value(-width)).current;
  const closeDrawer = () => {
    Animated.timing(slideX, { toValue: -width, duration: 240, useNativeDriver: true }).start(() => setOpen(false));
  };
  useEffect(() => {
    if (open) {
      slideX.setValue(-width);
      Animated.timing(slideX, { toValue: 0, duration: 280, useNativeDriver: true }).start();
    }
  }, [open, slideX, width]);
  const signOut = async () => {
    closeDrawer();
    await clearSession();
    router.replace("/login");
  };
  const profileAsset = user?.role === "admin" || user?.role === "user"
    ? require("../assets/autobahn-logo.png")
    : require("../assets/autobahn-mark.png");

  return <>
    <Pressable accessibilityLabel="Open profile menu" style={[s.profileButton, { backgroundColor: colors.primary, borderColor: colors.surface }]} onPress={() => setOpen(true)}>
      <Image source={profileAsset} style={user?.role === "admin" || user?.role === "user" ? s.profileFullLogo : s.profileLogo} resizeMode="contain" />
    </Pressable>
    <Modal visible={open} transparent animationType="none" onRequestClose={closeDrawer}>
      <View style={s.overlay}>
        <Pressable style={s.dismiss} onPress={closeDrawer} />
        <Animated.View style={[s.drawer, { backgroundColor: colors.surface, transform: [{ translateX: slideX }] }]}>
          <View style={s.drawerHeader}>
            <View style={[s.largeAvatar, { backgroundColor: colors.primary }]}><Image source={profileAsset} style={user?.role === "admin" || user?.role === "user" ? s.largeFullLogo : s.largeAvatarLogo} resizeMode="contain" /></View>
            <View style={s.identity}><Text style={[s.name, { color: colors.ink }]}>{user?.name || "User"}</Text><Text style={[s.email, { color: colors.muted }]}>{user?.email || ""}</Text></View>
            <Pressable onPress={closeDrawer}><Text style={[s.close, { color: colors.muted }]}>×</Text></Pressable>
          </View>
          <View style={[s.rule, { backgroundColor: colors.border }]} />
          {user?.role !== "user" && <Pressable style={s.menuItem} onPress={() => { closeDrawer(); router.push("/admin"); }}><Text style={s.menuIcon}>⚙</Text><Text style={[s.menuText, { color: colors.ink }]}>Admin console</Text><Text style={[s.chevron, { color: colors.muted }]}>›</Text></Pressable>}
          <View style={s.menuItem}><Text style={s.menuIcon}>◐</Text><Text style={[s.menuText, { color: colors.ink }]}>Dark mode</Text><ThemeSwitch /></View>
          <Pressable style={s.menuItem} onPress={signOut}><Text style={s.menuIcon}>↪</Text><Text style={[s.menuText, { color: colors.primary }]}>Sign out</Text></Pressable>
        </Animated.View>
      </View>
    </Modal>
  </>;
}

const s = StyleSheet.create({
  profileButton: { position: "absolute", left: 0, top: 8, zIndex: 20, width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", borderWidth: 3, overflow: "hidden", shadowColor: "#000", shadowOpacity: 0.16, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 20 },
  profileLogo: { width: 36, height: 36, alignSelf: "center" },
  profileFullLogo: { width: 52, height: 52 },
  overlay: { flex: 1, flexDirection: "row", backgroundColor: "rgba(0,0,0,0.38)" },
  dismiss: { flex: 1 },
  drawer: { width: "100%", height: "100%", padding: 22, paddingTop: 64, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 12, elevation: 8 },
  drawerHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  largeAvatar: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  largeAvatarLogo: { width: 40, height: 40, alignSelf: "center" },
  largeFullLogo: { width: 48, height: 48 },
  identity: { flex: 1 },
  name: { fontSize: 17, fontWeight: "800" },
  email: { fontSize: 12, marginTop: 3 },
  close: { fontSize: 30, lineHeight: 30 },
  rule: { height: 1, marginVertical: 22 },
  menuItem: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12 },
  menuIcon: { width: 25, textAlign: "center", fontSize: 21, color: "#d71920" },
  menuText: { flex: 1, fontSize: 15, fontWeight: "800" },
  chevron: { fontSize: 26 },
});
