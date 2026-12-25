import { Platform, StyleSheet } from "react-native";
import { lightTheme } from "./Theme";

export const colors = lightTheme;

export const shadow = Platform.select({
  web: {
    boxShadow: "0 4px 20px -2px rgba(15, 23, 42, 0.08), 0 2px 6px -1px rgba(15, 23, 42, 0.04)"
  },
  default: {
    elevation: 3,
    shadowColor: "#0F172A",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 }
  }
});

export const softShadow = Platform.select({
  web: {
    boxShadow: "0 2px 8px rgba(15, 23, 42, 0.05)"
  },
  default: {
    elevation: 1,
    shadowColor: "#0F172A",
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 }
  }
});

export const cardGlow = Platform.select({
  web: {
    boxShadow: "0 10px 25px -5px rgba(217, 107, 67, 0.16), 0 8px 10px -6px rgba(217, 107, 67, 0.10)"
  },
  default: {
    elevation: 4,
    shadowColor: "#C25A34",
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 }
  }
});

export const common = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 56,
    maxWidth: 1080,
    width: "100%",
    alignSelf: "center"
  },
  back: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 16
  },
  title: {
    color: colors.ink,
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: -0.6
  },
  subtitle: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 4,
    marginBottom: 24
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    ...shadow
  }
});
