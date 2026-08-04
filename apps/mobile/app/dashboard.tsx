import { useCallback, useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { useAuth } from "../src/auth";
import { authenticatedFetch, responseBody } from "../src/api";
import { AppShell } from "../src/AppShell";
import { useTheme } from "../src/theme";
import { Card, LoadingState, PrimaryButton, SecondaryButton } from "../src/ui";

const api = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:4000";
function Stat({ label, value }: { label: string; value: string | number }) { const theme = useTheme(); return <Card style={{ width: "48%", gap: 4 }}><Text style={{ fontSize: 24, color: theme.colors.accent }}>{value}</Text><Text style={{ color: theme.colors.text }}>{label}</Text></Card>; }
function Breakdown({ title, rows }: { title: string; rows: Array<{ status?: string; outcome?: string; count: string | number }> }) { const theme = useTheme(); return <Card style={{ gap: 8 }}><Text style={{ fontSize: 16, color: theme.colors.text }}>{title}</Text>{rows.length === 0 ? <Text style={{ color: theme.colors.muted }}>No data yet</Text> : rows.map((row) => <View key={row.status ?? row.outcome} style={{ flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 1, borderColor: theme.colors.border, paddingVertical: 9 }}><Text style={{ color: theme.colors.text }}>{(row.status ?? row.outcome ?? "Unknown").replaceAll("_", " ")}</Text><Text style={{ color: theme.colors.muted }}>{row.count}</Text></View>)}</Card>; }

export default function Dashboard() {
  const { user } = useAuth(); const theme = useTheme(); const [data, setData] = useState<any>(); const [message, setMessage] = useState("");
  const load = useCallback(async () => { if (!user) return; try { const endpoint = user.role === "AGENT" ? `/api/reports/agent/${user.id}` : user.role === "MANAGER" ? "/api/reports/manager/team" : "/api/reports/admin/company"; const response = await authenticatedFetch(`${api}${endpoint}`); const body = await responseBody(response); if (!response.ok) return setMessage(body.error ?? "Could not load dashboard"); setData(body); setMessage(""); } catch { setMessage("Could not reach the API. Check that it is running."); } }, [user]);
  useEffect(() => { void load(); }, [load]); if (!user) return null;
  if (!data) return <AppShell active="home"><View style={{ padding: 16, gap: 12 }}><LoadingState /><Text style={{ color: theme.colors.muted }}>{message || "Loading dashboard..."}</Text><SecondaryButton title="Try again" onPress={() => void load()} /></View></AppShell>;
  const report = data.report; const title = user.role === "AGENT" ? "My dashboard" : user.role === "MANAGER" ? "Team dashboard" : "Company dashboard";
  return <AppShell active="home"><ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}><Text style={{ fontSize: 20, color: theme.colors.text }}>{title}</Text><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}><Stat label="Calls today" value={report.calls.today} /><Stat label="Calls this week" value={report.calls.week} /><Stat label="Calls this month" value={report.calls.month} /><Stat label="Connect rate" value={`${report.connectRate}%`} /><Stat label="Lead conversion" value={`${report.conversionRate}%`} /><Stat label="Upcoming callbacks" value={report.upcomingCallbacks} /></View><Breakdown title="Leads by status" rows={report.leadsByStatus} /><Breakdown title="Call outcomes" rows={report.outcomeBreakdown} />
    {user.role === "MANAGER" && <Card style={{ gap: 10 }}><Text style={{ fontSize: 16, color: theme.colors.text }}>Agent performance</Text>{data.perAgent.map((item: any) => <View key={item.agent.id} style={{ gap: 6, paddingVertical: 8, borderBottomWidth: 1, borderColor: theme.colors.border }}><Text style={{ color: theme.colors.text }}>{item.agent.name}</Text><Text style={{ color: theme.colors.muted }}>{item.report.calls.week} calls this week · {item.report.connectRate}% connected</Text><SecondaryButton title="View leads" onPress={() => router.push({ pathname: "/leads", params: { agentId: String(item.agent.id) } })} /></View>)}</Card>}
    {user.role === "ADMIN" && <><Breakdown title="Manager teams" rows={data.managerComparison.map((item: any) => ({ status: `${item.manager.name} · ${item.agentCount} agents`, count: `${item.report.conversionRate}%` }))} /><Breakdown title="Lead source performance" rows={data.leadSourcePerformance.map((item: any) => ({ status: item.source, count: `${item.converted}/${item.totalLeads} (${item.conversionRate}%)` }))} /><Breakdown title="Call volume: last 7 days" rows={data.callVolumeTrend.map((item: any) => ({ status: item.date, count: item.calls }))} /></>}
    <PrimaryButton title="Refresh dashboard" onPress={() => void load()} /></ScrollView></AppShell>;
}
