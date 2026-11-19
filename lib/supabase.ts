import { createClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

export const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL || "https://dgvmhaamsqiiwjhuacpk.supabase.co";

export const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRndm1oYWFtc3FpaXdqaHVhY3BrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQyODU4MDYsImV4cCI6MjEwOTg2MTgwNn0.FZSuhvb_fh6d8EVEzdiEKlNwL2uW71WaKcsYY9_f4oM";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      storage: Platform.OS === "web" && typeof window !== "undefined" ? window.localStorage : AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  }
);
