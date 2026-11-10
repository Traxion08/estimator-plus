import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";

export type ThemeMode = "light" | "dark";

export const lightTheme = {
  ink: "#0F172A",
  inkSecondary: "#334155",
  muted: "#64748B",
  mutedLight: "#94A3B8",
  primary: "#DC2626", // Autobahn Mahindra Red
  primaryDark: "#B91C1C",
  primaryLight: "#FEE2E2",
  primaryGlow: "rgba(220, 38, 38, 0.15)",
  background: "#F8FAFC",
  backgroundSecondary: "#F1F5F9",
  surface: "#FFFFFF",
  surfaceSubtle: "#F8FAFC",
  surfaceHover: "#F1F5F9",
  border: "#E2E8F0",
  borderStrong: "#CBD5E1",
  success: "#059669",
  successLight: "#ECFDF5",
  warning: "#D97706",
  warningLight: "#FFFBEB",
  info: "#2563EB",
  infoLight: "#EFF6FF",
  softPrimary: "#FEF2F2",
  softBlue: "#EFF6FF",
  card: "#FFFFFF",
  shadowColor: "#0F172A"
};

export const darkTheme = {
  ink: "#F8FAFC",
  inkSecondary: "#CBD5E1",
  muted: "#94A3B8",
  mutedLight: "#64748B",
  primary: "#EF4444",
  primaryDark: "#DC2626",
  primaryLight: "#3B1417",
  primaryGlow: "rgba(239, 68, 68, 0.25)",
  background: "#0A0F1D",
  backgroundSecondary: "#101626",
  surface: "#131A29",
  surfaceSubtle: "#1B2438",
  surfaceHover: "#232F48",
  border: "#243046",
  borderStrong: "#374761",
  success: "#10B981",
  successLight: "#064E3B",
  warning: "#F59E0B",
  warningLight: "#451A03",
  info: "#3B82F6",
  infoLight: "#172554",
  softPrimary: "#2D1216",
  softBlue: "#152238",
  card: "#131A29",
  shadowColor: "#000000"
};

export type ThemeColors = typeof lightTheme;

type ThemeContextValue = {
  mode: ThemeMode;
  colors: ThemeColors;
  toggle: () => void;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  mode: "light",
  colors: lightTheme,
  toggle: () => undefined,
  setMode: () => undefined
});

const KEY = "accessory-estimator-theme-v2";

async function readMode(): Promise<ThemeMode | null> {
  if (Platform.OS === "web") {
    const value = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
    return value === "dark" || value === "light" ? value : null;
  }
  const value = await AsyncStorage.getItem(KEY);
  return value === "dark" || value === "light" ? value : null;
}

async function writeMode(mode: ThemeMode) {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") localStorage.setItem(KEY, mode);
  } else {
    await AsyncStorage.setItem(KEY, mode);
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("light");

  useEffect(() => {
    readMode().then(value => {
      if (value) setModeState(value);
      else if (Platform.OS === "web" && typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches) {
        setModeState("dark");
      }
    });
  }, []);

  const setMode = (next: ThemeMode) => {
    setModeState(next);
    writeMode(next);
  };

  const toggle = () => {
    setModeState(current => {
      const next = current === "dark" ? "light" : "dark";
      writeMode(next);
      return next;
    });
  };

  const value = useMemo(
    () => ({
      mode,
      colors: mode === "dark" ? darkTheme : lightTheme,
      toggle,
      setMode
    }),
    [mode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
