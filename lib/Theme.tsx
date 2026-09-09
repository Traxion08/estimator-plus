import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";

export type ThemeMode = "light" | "dark";
export const lightTheme = { ink:"#3b2024", muted:"#6f4b50", primary:"#b5121b", primaryDark:"#8f0d14", background:"#f6f6f4", surface:"#ffffff", border:"#e2dfe0", success:"#15803d", softPrimary:"#fff1f1" };
export const darkTheme = { ink:"#ffffff", muted:"#c7cbd1", primary:"#d71920", primaryDark:"#ef4b50", background:"#25272b", surface:"#34373d", border:"#4a4e56", success:"#4ade80", softPrimary:"#4a2528" };
type ThemeContextValue = { mode: ThemeMode; colors: typeof lightTheme; toggle: () => void };
const ThemeContext = createContext<ThemeContextValue>({ mode:"light", colors:lightTheme, toggle:() => undefined });
const KEY = "accessory-estimator-theme";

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
  } else await AsyncStorage.setItem(KEY, mode);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>("light");
  useEffect(() => { readMode().then(value => { if (value) setMode(value); }); }, []);
  const value = useMemo(() => ({
    mode, colors: mode === "dark" ? darkTheme : lightTheme,
    toggle: () => setMode(current => { const next = current === "dark" ? "light" : "dark"; writeMode(next); return next; })
  }), [mode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
export const useTheme = () => useContext(ThemeContext);
