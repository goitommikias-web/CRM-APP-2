import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { useAuth } from "./auth";
import { useTheme } from "./theme";

type Tab = "home" | "leads" | "work" | "profile";
function OutlineIcon({ kind, color }: { kind: "home" | "leads" | "team" | "callbacks" | "profile"; color: string }) {
  if (kind === "home") return <Text style={{ fontSize: 24, lineHeight: 25, color }}>⌂</Text>;
  if (kind === "callbacks") return <Text style={{ fontSize: 23, lineHeight: 25, color }}>◷</Text>;
  if (kind === "leads" || kind === "team") return <View style={{ width: 23, height: 24, alignItems: "center" }}><View style={{ width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: color }} />{kind === "team" ? <><View style={{ position: "absolute", left: 1, top: 5, width: 7, height: 7, borderRadius: 4, borderWidth: 1.3, borderColor: color }} /><View style={{ position: "absolute", right: 1, top: 5, width: 7, height: 7, borderRadius: 4, borderWidth: 1.3, borderColor: color }} /></> : null}<View style={{ marginTop: 3, width: kind === "team" ? 20 : 15, height: 9, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderWidth: 1.5, borderBottomWidth: 0, borderColor: color }} /></View>;
  return <View style={{ width: 23, height: 24, alignItems: "center" }}><View style={{ width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: color }} /><View style={{ marginTop: 3, width: 15, height: 10, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderWidth: 1.5, borderBottomWidth: 0, borderColor: color }} /></View>;
}

export function BottomTabBar({ active }: { active: Tab }) {
  const { user } = useAuth(); const theme = useTheme(); if (!user) return null;
  const work = user.role === "AGENT" ? { label: "Callbacks", kind: "callbacks" as const, route: "/callbacks" } : { label: "Team", kind: "team" as const, route: "/team" };
  const tabs: Array<{ key: Tab; label: string; kind: "home" | "leads" | "team" | "callbacks" | "profile"; route: string }> = [{ key: "home", label: "Home", kind: "home", route: "/dashboard" }, { key: "leads", label: "Leads", kind: "leads", route: "/leads" }, { key: "work", ...work }, { key: "profile", label: "You", kind: "profile", route: "/profile" }];
  return <View style={{ paddingHorizontal: 16, paddingBottom: 12, backgroundColor: theme.colors.background }}><View style={{ flexDirection: "row", justifyContent: "space-around", backgroundColor: theme.colors.surface, borderRadius: theme.radius.pill, borderWidth: 1, borderColor: theme.colors.border, paddingVertical: 8 }}>{tabs.map((tab) => { const selected = tab.key === active; const color = selected ? theme.colors.accent : theme.colors.muted; return <Pressable key={tab.key} onPress={() => router.replace(tab.route as never)} style={({ pressed }) => ({ alignItems: "center", gap: 3, minWidth: 58, paddingHorizontal: 9, paddingVertical: 5, borderRadius: theme.radius.pill, backgroundColor: selected ? theme.colors.accentSoft : "transparent", opacity: pressed ? 0.65 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] })}><OutlineIcon kind={tab.kind} color={color} /><Text style={{ fontSize: 12, color }}>{tab.label}</Text></Pressable>; })}</View></View>;
}
