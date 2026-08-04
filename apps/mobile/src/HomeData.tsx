import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { authenticatedFetch, responseBody } from "./api";
import { useTheme } from "./theme";
import { Card, PrimaryButton, SecondaryButton } from "./ui";

const api = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:4000";
export function HomeData() {
  const theme = useTheme(); const [calls, setCalls] = useState<any[]>([]); const [callbacks, setCallbacks] = useState<any[]>([]); const [message, setMessage] = useState("");
  const load = async () => { try { const [callsResponse, callbacksResponse] = await Promise.all([authenticatedFetch(`${api}/api/calls/pending-log`), authenticatedFetch(`${api}/api/callbacks/mine`)]); if (!callsResponse.ok || !callbacksResponse.ok) return setMessage("Could not load callbacks."); setCalls((await responseBody(callsResponse)).calls ?? []); setCallbacks((await responseBody(callbacksResponse)).callbacks ?? []); setMessage(""); } catch { setMessage("Could not reach the API."); } };
  useFocusEffect(useCallback(() => { void load(); }, []));
  return <View style={{ gap: 12 }}>{message ? <><Text style={{ color: theme.colors.danger }}>{message}</Text><SecondaryButton title="Retry" onPress={() => void load()} /></> : null}{calls.length > 0 ? <Card style={{ gap: 8, backgroundColor: theme.colors.accentSoft }}><Text style={{ color: theme.colors.text }}>You have {calls.length} call(s) to log.</Text><SecondaryButton title="Log pending calls" onPress={() => router.push("/pending-calls")} /></Card> : null}<Text style={{ fontSize: 15, color: theme.colors.muted }}>Your callback tasks</Text>{callbacks.length === 0 ? <Card><Text style={{ color: theme.colors.muted }}>No upcoming callbacks.</Text></Card> : callbacks.slice(0, 5).map((item) => <Card key={item.id} style={{ gap: 8 }}><Text style={{ fontSize: 16, color: theme.colors.text }}>{item.lead.firstName} {item.lead.lastName}</Text><Text style={{ color: theme.colors.muted }}>{item.lead.phone}</Text><Text style={{ color: theme.colors.muted }}>{new Date(item.scheduledFor).toLocaleString()}</Text>{item.reason ? <Text style={{ color: theme.colors.muted }}>{item.reason}</Text> : null}<PrimaryButton title="Open lead and call" onPress={() => router.push({ pathname: "/lead-detail", params: { id: String(item.lead.id) } })} /><SecondaryButton title="Mark complete" onPress={async () => { await authenticatedFetch(`${api}/api/callbacks/${item.id}/complete`, { method: "PATCH" }); void load(); }} /></Card>)}</View>;
}
