import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { AppShell } from "../src/AppShell";
import { useAuth } from "../src/auth";
import { authenticatedFetch, responseBody } from "../src/api";
import { useTheme } from "../src/theme";
import { Card, PrimaryButton, SecondaryButton } from "../src/ui";

const api = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:4000";

export default function Team() {
  const { user } = useAuth(); const theme = useTheme(); const [people, setPeople] = useState<any[]>([]); const [loading, setLoading] = useState(true); const [message, setMessage] = useState("");
  const load = useCallback(async () => { setLoading(true); try { const endpoint = user?.role === "ADMIN" ? "/api/admin/users" : "/api/manager/team"; const response = await authenticatedFetch(`${api}${endpoint}`); const body = await responseBody(response); if (!response.ok) return setMessage(body.error ?? "Could not load team"); setPeople(user?.role === "ADMIN" ? (body.users ?? []) : (body.agents ?? [])); setMessage(""); } catch { setMessage("Could not reach the API."); } finally { setLoading(false); } }, [user?.role]);
  useEffect(() => { void load(); }, [load]);
  if (user?.role === "AGENT") return <AppShell active="work"><View style={{ padding: 16 }}><Card><Text style={{ color: theme.colors.muted }}>Your callbacks are available in this tab.</Text></Card></View></AppShell>;
  const agents = people.filter((person) => person.role === "AGENT"); const pending = people.filter((person) => !person.isApproved);
  return <AppShell active="work"><ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}><Text style={{ fontSize: 22, color: theme.colors.text }}>{user?.role === "ADMIN" ? "Team & administration" : "My team"}</Text>{loading ? <ActivityIndicator color={theme.colors.accent} /> : null}{message ? <Card><Text style={{ color: theme.colors.danger }}>{message}</Text><SecondaryButton title="Retry" onPress={() => void load()} /></Card> : null}
    <Card style={{ gap: 8 }}><Text style={{ fontSize: 15, color: theme.colors.text }}>Team performance</Text><PrimaryButton title="View team report" onPress={() => router.push("/dashboard")} /></Card>
    {user?.role === "ADMIN" && <Card style={{ gap: 8 }}><Text style={{ fontSize: 15, color: theme.colors.text }}>Administration</Text><PrimaryButton title={`Pending approvals (${pending.length})`} onPress={() => router.push("/admin")} /><SecondaryButton title="Manage scripts" onPress={() => router.push("/scripts")} /></Card>}
    <Text style={{ fontSize: 15, color: theme.colors.muted }}>Agents</Text>{agents.length === 0 && !loading ? <Card><Text style={{ color: theme.colors.muted }}>No agents found.</Text></Card> : agents.map((person) => <Card key={person.id} style={{ gap: 6 }}><Text style={{ fontSize: 16, color: theme.colors.text }}>{person.name}</Text><Text style={{ color: theme.colors.muted }}>{person.email}</Text><Text style={{ color: person.isApproved ? theme.colors.success : theme.colors.warning }}>{person.isApproved ? "Approved" : "Pending approval"}</Text><SecondaryButton title="View leads" onPress={() => router.push({ pathname: "/team-leads", params: { agentId: String(person.id), agentName: person.name } })} /></Card>)}</ScrollView></AppShell>;
}
