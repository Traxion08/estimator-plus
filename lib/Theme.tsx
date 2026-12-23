import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";

export type ThemeMode = "light" | "dark";

export const lightTheme = {
  ink: "#0F172A",
  inkSecondary: "#334155",
  muted: "#64748B",
  mutedLight: "#94A3B8",
  primary: "#D96B43", // Muted Terracotta (Primary CTA)
  primaryDark: "#C25A34", // Hover / Pressed
  primaryLight: "#F5D0B5", // Soft Apricot (Secondary / Option)
  primaryGlow: "rgba(217, 107, 67, 0.14)",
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
  softPrimary: "#FDF4ED", // Warm Tint (Ghost / Selected)
  softBlue: "#EFF6FF",
  card: "#FFFFFF",
  shadowColor: "#0F172A"
};

export const darkTheme = {
  ink: "#FAFAFA",
  inkSecondary: "#D4D4D8",
  muted: "#A1A1AA",
  mutedLight: "#71717A",
  primary: "#D96B43", // Muted Terracotta (Primary CTA)
  primaryDark: "#C25A34", // Hover / Pressed
  primaryLight: "#3D261C", // Soft Apricot dark equivalent
  primaryGlow: "rgba(217, 107, 67, 0.18)",
  background: "#121215",
  backgroundSecondary: "#18181C",
  surface: "#18181D",
  surfaceSubtle: "#222228",
  surfaceHover: "#2A2A32",
  border: "#27272E",
  borderStrong: "#3F3F46",
  success: "#10B981",
  successLight: "#064E3B",
  warning: "#F59E0B",
  warningLight: "#451A03",
  info: "#3B82F6",
  infoLight: "#172554",
  softPrimary: "#2B1E18", // Warm Tint dark equivalent
  softBlue: "#172030",
  card: "#18181D",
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
  const [mode, setModeState] = useState<ThemeMode>("dark");

  useEffect(() => {
    readMode().then(value => {
      if (value) setModeState(value);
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
