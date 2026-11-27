import { Stack, usePathname, router } from "expo-router";
import { useEffect, useState } from "react";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { loadSession, AppUser, recordHeartbeat } from "../data/store";
import { ThemeProvider } from "../lib/Theme";
import { CustomAlertModal } from "../lib/CustomAlert";
import { LoadingScreen } from "../lib/LoadingScreen";

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function Layout() {
  const pathname = usePathname();
  const [session, setSession] = useState<AppUser | null | undefined>();

  useEffect(() => {
    loadSession().then(s => {
      setSession(s);
      SplashScreen.hideAsync().catch(() => {});
    });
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
    return (
      <SafeAreaProvider>
        <LoadingScreen message="Loading Autoestimator workspace..." />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <Stack screenOptions={{ headerShown: false, animation: "fade" }} />
        <CustomAlertModal />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
