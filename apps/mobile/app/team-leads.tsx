import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { authenticatedFetch, responseBody } from "../src/api";
import { AppShell } from "../src/AppShell";
import { useTheme } from "../src/theme";
import { AppInput, Card, SecondaryButton } from "../src/ui";

const api = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:4000";

export default function TeamLeads() {
  const { agentId, agentName } = useLocalSearchParams<{ agentId: string; agentName?: string }>();
  const theme = useTheme(); const [items, setItems] = useState<any[]>([]); const [search, setSearch] = useState(""); const [loading, setLoading] = useState(true); const [message, setMessage] = useState("");
  const load = useCallback(async () => { if (!agentId) return; setLoading(true); try { const response = await authenticatedFetch(`${api}/api/leads?assignedAgentId=${encodeURIComponent(agentId)}&search=${encodeURIComponent(search)}&pageSize=100`); const body = await responseBody(response); if (!response.ok) return setMessage(body.error ?? "Could not load this Agent's leads"); setItems(body.leads ?? []); setMessage(""); } catch { setMessage("Could not reach the API."); } finally { setLoading(false); } }, [agentId, search]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  return <AppShell active="work"><View style={{ flex: 1, padding: 16, gap: 12 }}><View style={{ gap: 4 }}><Text style={{ fontSize: 22, color: theme.colors.text }}>{agentName ?? "Agent"}'s leads</Text><Text style={{ color: theme.colors.muted }}>Leads assigned to this team member</Text></View><SecondaryButton title="Back to team" onPress={() => router.replace("/team")} /><AppInput placeholder={`Search ${agentName ?? "Agent"}'s leads`} value={search} onChangeText={setSearch} onSubmitEditing={() => void load()} />{message ? <Card><Text style={{ color: theme.colors.danger }}>{message}</Text><SecondaryButton title="Retry" onPress={() => void load()} /></Card> : null}<FlatList data={items} keyExtractor={(item) => String(item.id)} contentContainerStyle={{ gap: 2, paddingBottom: 12 }} ListHeaderComponent={!loading ? <Text style={{ color: theme.colors.muted, paddingBottom: 6 }}>{items.length} lead{items.length === 1 ? "" : "s"}</Text> : null} ListEmptyComponent={loading ? <ActivityIndicator color={theme.colors.accent} style={{ padding: 24 }} /> : <Card><Text style={{ color: theme.colors.muted }}>No leads assigned to {agentName ?? "this Agent"}.</Text></Card>} renderItem={({ item }) => <Pressable onPress={() => router.push({ pathname: "/lead-detail", params: { id: String(item.id) } })} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}><Card style={{ paddingVertical: 12, marginBottom: 8, flexDirection: "row", justifyContent: "space-between", gap: 8 }}><View style={{ flex: 1 }}><Text style={{ color: theme.colors.text, fontSize: 16 }}>{item.firstName} {item.lastName}</Text><Text style={{ color: theme.colors.muted }}>{item.phone}</Text></View><Text style={{ color: item.status === "INTERESTED" ? theme.colors.success : item.status === "DEAD" ? theme.colors.danger : theme.colors.accent, fontSize: 12 }}>{item.status.replaceAll("_", " ")}</Text></Card></Pressable>} /></View></AppShell>;
}
