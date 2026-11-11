import { Stack, usePathname, router } from "expo-router";
import { useEffect, useState } from "react";
import { loadSession, AppUser, recordHeartbeat } from "../data/store";
import { View, StyleSheet } from "react-native";
import { ThemeProvider } from "../lib/Theme";
import { CustomAlertModal } from "../lib/CustomAlert";
import { LoadingScreen } from "../lib/LoadingScreen";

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

  // Real-time staff presence heartbeat
  useEffect(() => {
    if (!session) return;
    recordHeartbeat(session, pathname);
    const interval = setInterval(() => {
      recordHeartbeat(session, pathname);
    }, 45000);
    return () => clearInterval(interval);
  }, [session, pathname]);

  if (session === undefined) {
    return <LoadingScreen message="Loading Autoestimator workspace..." />;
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
