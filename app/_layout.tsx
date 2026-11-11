import { Stack, usePathname, router } from "expo-router";
import { useEffect, useState } from "react";
import { loadSession, AppUser } from "../data/store";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { ThemeProvider } from "../lib/Theme";
import { CustomAlertModal } from "../lib/CustomAlert";

export default function Layout() {
  const pathname = usePathname();
  const [session, setSession] = useState<AppUser | null | undefined>();

  useEffect(() => {
    loadSession().then(setSession);
  }, [pathname]);

  useEffect(() => {
    if (session === undefined) return;
    if (!session && pathname !== "/login") router.replace("/login");
    if (session && pathname === "/login") router.replace("/");
  }, [session, pathname]);

  if (session === undefined) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color="#DC2626" />
      </View>
    );
  }

  return (
    <ThemeProvider>
      <Stack screenOptions={{ headerShown: false, animation: "fade" }} />
      <CustomAlertModal />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0A0F1D"
  }
});
