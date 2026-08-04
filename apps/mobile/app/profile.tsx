import { ScrollView, Switch, Text, View } from "react-native";
import { router } from "expo-router";
import { AppShell } from "../src/AppShell";
import { useAuth } from "../src/auth";
import { useTheme, useThemeMode } from "../src/theme";
import { Card, SecondaryButton } from "../src/ui";

export default function Profile() {
  const { user, logout } = useAuth(); const theme = useTheme(); const { mode, toggleMode } = useThemeMode();
  const initials = user?.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase() ?? "?";
  const signOut = async () => { await logout(); router.replace("/"); };
  return <AppShell active="profile"><ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}><Text style={{ fontSize: 20, color: theme.colors.text }}>You</Text><Card style={{ alignItems: "center", gap: 8 }}><View style={{ width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.accentSoft }}><Text style={{ fontSize: 22, color: theme.colors.accent }}>{initials}</Text></View><Text style={{ fontSize: 18, color: theme.colors.text }}>{user?.name}</Text><Text style={{ color: theme.colors.muted }}>{user?.email}</Text><Text style={{ color: theme.colors.muted }}>{user?.role}</Text></Card><Card style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><View><Text style={{ color: theme.colors.text }}>Dark appearance</Text><Text style={{ color: theme.colors.muted }}>Use a calmer low-light view</Text></View><Switch value={mode === "dark"} onValueChange={toggleMode} trackColor={{ false: theme.colors.border, true: theme.colors.accent }} /></Card><SecondaryButton title="Log out" danger onPress={() => void signOut()} /></ScrollView></AppShell>;
}
