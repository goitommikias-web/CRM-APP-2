import { createContext, createElement, useContext, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import * as SecureStore from "expo-secure-store";

const shared = { radius: { card: 14, sheet: 20, pill: 999 }, spacing: { screen: 16, gap: 12, card: 14 } };
export const lightTheme = { ...shared, colors: { background: "#F6F8F7", surface: "#FFFFFF", surfaceMuted: "#EEF4F2", accent: "#2F7D73", accentSoft: "#DDEEEA", text: "#172321", muted: "#6F7C79", border: "#DCE4E1", danger: "#B34A4A", success: "#3C8A62", warning: "#B7791F" } };
export const darkTheme = { ...shared, colors: { background: "#111918", surface: "#1B2624", surfaceMuted: "#223331", accent: "#6CC1B2", accentSoft: "#1E4943", text: "#E7F0ED", muted: "#AABAB5", border: "#31443F", danger: "#EF8A8A", success: "#78C99A", warning: "#E6B76A" } };
export const theme = lightTheme;
type Theme = typeof lightTheme;
type ThemeContextValue = { theme: Theme; mode: "light" | "dark"; toggleMode: () => void };
const ThemeContext = createContext<ThemeContextValue | null>(null);
export function ThemeProvider({ children }: PropsWithChildren) { const [mode, setMode] = useState<"light" | "dark">("light"); useEffect(() => { void SecureStore.getItemAsync("themeMode").then((saved) => { if (saved === "light" || saved === "dark") setMode(saved); }); }, []); useEffect(() => { void SecureStore.setItemAsync("themeMode", mode); }, [mode]); const value = useMemo(() => ({ theme: mode === "light" ? lightTheme : darkTheme, mode, toggleMode: () => setMode((current) => current === "light" ? "dark" : "light") }), [mode]); return createElement(ThemeContext.Provider, { value }, children); }
export function useTheme() { const value = useContext(ThemeContext); if (!value) throw new Error("useTheme must be used inside ThemeProvider"); return value.theme; }
export function useThemeMode() { const value = useContext(ThemeContext); if (!value) throw new Error("useThemeMode must be used inside ThemeProvider"); return value; }
