import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, Modal, Pressable, SafeAreaView, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useAuth } from "../src/auth";
import { authenticatedFetch, responseBody } from "../src/api";
import { useTheme } from "../src/theme";
import { AppInput, Card, PrimaryButton, SecondaryButton, StatusPill } from "../src/ui";

const api = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:4000";
const outcomes = ["INTERESTED", "NOT_INTERESTED", "CALLBACK", "VOICEMAIL", "WRONG_NUMBER", "NO_ANSWER"] as const;

function localDate(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function beginningOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export default function LeadDetail() {
  const { id, logCallId } = useLocalSearchParams<{ id: string; logCallId?: string }>();
  const { user } = useAuth();
  const theme = useTheme();
  const [lead, setLead] = useState<any>();
  const [calls, setCalls] = useState<any[]>([]);
  const [callPage, setCallPage] = useState(1);
  const [callPages, setCallPages] = useState(1);
  const [leadNotes, setLeadNotes] = useState("");
  const [message, setMessage] = useState("");
  const [scripts, setScripts] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [pendingCallId, setPendingCallId] = useState<number | null>(null);
  const [showOutcome, setShowOutcome] = useState(false);
  const [showCallback, setShowCallback] = useState(false);
  const [outcome, setOutcome] = useState<(typeof outcomes)[number]>("INTERESTED");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [callNotes, setCallNotes] = useState("");
  const [callbackDate, setCallbackDate] = useState(localDate());
  const [callbackTime, setCallbackTime] = useState("09:00");
  const [callbackReason, setCallbackReason] = useState("");
  const [callbackAgentId, setCallbackAgentId] = useState<number | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => beginningOfMonth(new Date()));
  const [agentPickerOpen, setAgentPickerOpen] = useState(false);
  const leftForDialer = useRef(false);

  const headers = useCallback(async () => ({ Authorization: `Bearer ${await SecureStore.getItemAsync("accessToken")}` }), []);
  const load = useCallback(async () => {
    try {
      const h = await headers();
      const [leadResponse, scriptsResponse] = await Promise.all([authenticatedFetch(`${api}/api/leads/${id}`, { headers: h }), authenticatedFetch(`${api}/api/scripts`, { headers: h })]);
      const body = await responseBody(leadResponse);
      if (!leadResponse.ok) return setMessage(body.error ?? "Could not load lead");
      setLead(body.lead);
      setCalls(body.lead.calls ?? []);
      setCallPage(body.callPagination?.page ?? 1);
      setCallPages(body.callPagination?.pages ?? 1);
      setLeadNotes(body.lead.notes ?? "");
      if (scriptsResponse.ok) setScripts((await responseBody(scriptsResponse)).scripts ?? []);
    } catch {
      setMessage("Could not reach the API. Check that it is running.");
    }
  }, [headers, id]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!logCallId) return;
    setPendingCallId(Number(logCallId));
    setShowOutcome(true);
  }, [logCallId]);
  useEffect(() => {
    if (!user || user.role === "AGENT") return;
    void (async () => {
      const endpoint = user.role === "ADMIN" ? "/api/admin/users" : "/api/manager/team";
      const response = await authenticatedFetch(`${api}${endpoint}`, { headers: await headers() });
      if (!response.ok) return;
      const body = await responseBody(response);
      const available = user.role === "ADMIN" ? (body.users ?? []).filter((entry: any) => entry.role === "AGENT") : (body.agents ?? []);
      setAgents(available);
      const assignedAgentId = lead?.assignedAgent?.id;
      setCallbackAgentId(available.some((agent: any) => agent.id === assignedAgentId) ? assignedAgentId : (available[0]?.id ?? null));
    })();
  }, [headers, lead?.assignedAgent?.id, user]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && leftForDialer.current && pendingCallId) {
        leftForDialer.current = false;
        setShowOutcome(true);
      }
    });
    return () => subscription.remove();
  }, [pendingCallId]);

  const saveLead = async (data: object) => {
    try {
      const response = await authenticatedFetch(`${api}/api/leads/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json", ...(await headers()) }, body: JSON.stringify(data) });
      const body = await responseBody(response);
      if (!response.ok) return setMessage(body.error ?? "Save failed");
      setLead(body.lead);
      setMessage("Saved");
    } catch { setMessage("Could not save. Check the API and try again."); }
  };
  const startCall = async () => {
    try {
      const response = await authenticatedFetch(`${api}/api/calls/log-attempt`, { method: "POST", headers: { "Content-Type": "application/json", ...(await headers()) }, body: JSON.stringify({ leadId: Number(id) }) });
      const body = await responseBody(response);
      if (!response.ok) return setMessage(body.error ?? "Could not create call attempt");
      setPendingCallId(body.call.id);
      await SecureStore.setItemAsync("pendingCallId", String(body.call.id));
      leftForDialer.current = true;
      await Linking.openURL(`tel:${lead.phone}`);
    } catch {
      leftForDialer.current = false;
      setShowOutcome(true);
      setMessage("The call attempt was saved. Log the outcome below.");
    }
  };
  const saveOutcome = async () => {
    if (!pendingCallId) return;
    const response = await authenticatedFetch(`${api}/api/calls/${pendingCallId}/outcome`, { method: "PATCH", headers: { "Content-Type": "application/json", ...(await headers()) }, body: JSON.stringify({ outcome, durationMinutes, notes: callNotes }) });
    const body = await responseBody(response);
    if (!response.ok) return setMessage(body.error ?? "Outcome save failed");
    await SecureStore.deleteItemAsync("pendingCallId");
    setPendingCallId(null); setShowOutcome(false); setCallNotes(""); setDurationMinutes(""); setMessage("Call outcome saved");
    await load();
  };
  const scheduleCallback = async () => {
    try {
      const response = await authenticatedFetch(`${api}/api/leads/${id}/callbacks`, { method: "POST", headers: { "Content-Type": "application/json", ...(await headers()) }, body: JSON.stringify({ scheduledFor: `${callbackDate}T${callbackTime}:00`, reason: callbackReason, ...(user?.role === "AGENT" ? {} : { agentId: callbackAgentId }) }) });
      const body = await responseBody(response);
      if (!response.ok) return setMessage(body.error ?? "Could not schedule callback");
      setShowCallback(false); setCallbackReason(""); setMessage("Callback scheduled"); await load();
    } catch { setMessage("Could not save callback. Check the API and try again."); }
  };
  const loadMoreCalls = async () => {
    if (callPage >= callPages) return;
    try {
      const response = await authenticatedFetch(`${api}/api/leads/${id}/calls?page=${callPage + 1}`);
      const body = await responseBody(response);
      if (!response.ok) return setMessage(body.error ?? "Could not load more calls");
      setCalls((current) => [...current, ...(body.calls ?? [])]);
      setCallPage(body.pagination?.page ?? callPage + 1);
      setCallPages(body.pagination?.pages ?? callPages);
    } catch { setMessage("Could not load more calls. Try again."); }
  };

  const selectedAgent = agents.find((agent) => agent.id === callbackAgentId);
  const firstWeekday = visibleMonth.getDay();
  const daysInVisibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate();
  const calendarCells = [...Array.from({ length: firstWeekday }, () => null), ...Array.from({ length: daysInVisibleMonth }, (_, index) => index + 1)];
  const openCalendar = () => {
    const selected = new Date(`${callbackDate}T12:00:00`);
    setVisibleMonth(beginningOfMonth(selected));
    setCalendarOpen((current) => !current);
  };

  if (!lead) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}><Text style={{ padding: 20, color: theme.colors.muted }}>{message || "Loading..."}</Text></SafeAreaView>;
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}><ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
    <View style={{ gap: 4 }}><Text style={{ fontSize: 22, color: theme.colors.text }}>{lead.firstName} {lead.lastName}</Text><Text style={{ color: theme.colors.muted }}>{lead.phone} · {lead.email || "No email"}</Text></View>
    {scripts.length > 0 && <Card style={{ gap: 8, backgroundColor: theme.colors.accentSoft }}><Text style={{ color: theme.colors.text }}>Active scripts</Text>{scripts.slice(0, 2).map((script) => <View key={script.id} style={{ gap: 3 }}><Text style={{ color: theme.colors.text }}>{script.title}</Text><Text style={{ color: theme.colors.muted }}>{script.body}</Text></View>)}</Card>}
    <PrimaryButton title="Call lead" onPress={() => void startCall()} /><SecondaryButton title="Schedule callback" onPress={() => setShowCallback(true)} />
    <Card style={{ gap: 10 }}><View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text style={{ color: theme.colors.text }}>Status</Text><StatusPill value={lead.status} /></View><SecondaryButton title="Mark contacted" onPress={() => void saveLead({ status: "CONTACTED" })} /><SecondaryButton title="Mark interested" onPress={() => void saveLead({ status: "INTERESTED" })} /></Card>
    <Card style={{ gap: 10 }}><Text style={{ color: theme.colors.text }}>Notes</Text><AppInput multiline value={leadNotes} onChangeText={setLeadNotes} placeholder="Lead notes" style={{ minHeight: 100, textAlignVertical: "top", paddingTop: 12 }} /><PrimaryButton title="Save notes" onPress={() => void saveLead({ notes: leadNotes })} /></Card>
    {message ? <Text style={{ color: theme.colors.muted }}>{message}</Text> : null}<Text style={{ fontSize: 16, color: theme.colors.text }}>Call history</Text>
    {calls.length === 0 ? <Text style={{ color: theme.colors.muted }}>No call attempts yet</Text> : calls.map((call: any) => <Card key={call.id} style={{ padding: 12 }}><Text style={{ color: theme.colors.text }}>{call.outcome ?? call.status} · {call.durationSeconds ? `${Math.round(call.durationSeconds / 60)} min` : "no duration"}{call.notes ? ` · ${call.notes}` : ""}</Text></Card>)}
    {callPage < callPages ? <SecondaryButton title="Load more calls" onPress={() => void loadMoreCalls()} /> : null}
    <Text style={{ fontSize: 16, color: theme.colors.text }}>Callbacks</Text>{(lead.callbacks ?? []).length === 0 ? <Text style={{ color: theme.colors.muted }}>No callbacks scheduled</Text> : lead.callbacks.map((callback: any) => <Card key={callback.id} style={{ padding: 12 }}><Text style={{ color: theme.colors.text }}>{new Date(callback.scheduledFor).toLocaleString()} · {callback.completed ? "completed" : "upcoming"}{callback.reason ? ` · ${callback.reason}` : ""}</Text></Card>)}
  </ScrollView>
  <Modal visible={showOutcome} transparent><View style={{ flex: 1, justifyContent: "center", backgroundColor: "#0008", padding: 24 }}><View style={{ backgroundColor: theme.colors.surface, borderRadius: theme.radius.sheet, padding: 20, gap: 8 }}><Text style={{ fontSize: 20, color: theme.colors.text }}>Log call outcome</Text>{outcomes.map((value) => <SecondaryButton key={value} title={`${outcome === value ? "Selected: " : ""}${value.replaceAll("_", " ")}`} onPress={() => setOutcome(value)} />)}<AppInput value={durationMinutes} onChangeText={setDurationMinutes} keyboardType="numeric" placeholder="Approximate minutes" /><AppInput value={callNotes} onChangeText={setCallNotes} multiline placeholder="Call notes" style={{ minHeight: 70, textAlignVertical: "top" }} /><PrimaryButton title="Save outcome" onPress={() => void saveOutcome()} /></View></View></Modal>
  <Modal visible={showCallback} transparent><View style={{ flex: 1, justifyContent: "center", backgroundColor: "#0008", padding: 24 }}><ScrollView style={{ backgroundColor: theme.colors.surface, maxHeight: "80%", borderRadius: theme.radius.sheet }} contentContainerStyle={{ padding: 20, gap: 12 }}><Text style={{ fontSize: 20, color: theme.colors.text }}>Schedule callback</Text><View style={{ gap: 6 }}><Text style={{ color: theme.colors.muted }}>Callback date</Text><Pressable onPress={openCalendar} style={{ minHeight: 54, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.background, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text style={{ color: theme.colors.text }}>{new Date(`${callbackDate}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "long", day: "numeric", year: "numeric" })}</Text><Text style={{ color: theme.colors.accent, fontSize: 20 }}>⌄</Text></Pressable>{calendarOpen && <View style={{ borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, padding: 10, gap: 8, backgroundColor: theme.colors.background }}><View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Pressable accessibilityLabel="Previous month" onPress={() => setVisibleMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))} style={{ paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ fontSize: 24, color: theme.colors.accent }}>‹</Text></Pressable><Text style={{ color: theme.colors.text }}>{visibleMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</Text><Pressable accessibilityLabel="Next month" onPress={() => setVisibleMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))} style={{ paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ fontSize: 24, color: theme.colors.accent }}>›</Text></Pressable></View><View style={{ flexDirection: "row" }}>{["S", "M", "T", "W", "T", "F", "S"].map((day, index) => <View key={`${day}-${index}`} style={{ width: "14.285%", alignItems: "center", paddingVertical: 2 }}><Text style={{ color: theme.colors.muted, fontSize: 12 }}>{day}</Text></View>)}</View><View style={{ flexDirection: "row", flexWrap: "wrap" }}>{calendarCells.map((day, index) => <View key={`${day ?? "blank"}-${index}`} style={{ width: "14.285%", aspectRatio: 1, padding: 2 }}>{day !== null && <Pressable onPress={() => { setCallbackDate(dateKey(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day))); setCalendarOpen(false); }} style={{ flex: 1, borderRadius: 99, alignItems: "center", justifyContent: "center", backgroundColor: callbackDate === dateKey(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day)) ? theme.colors.accent : "transparent" }}><Text style={{ color: callbackDate === dateKey(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day)) ? "#FFFFFF" : theme.colors.text }}>{day}</Text></Pressable>}</View>)}</View></View>}</View><View style={{ gap: 6 }}><Text style={{ color: theme.colors.muted }}>Choose time</Text><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{["09:00", "12:00", "15:00", "18:00"].map((time) => <View key={time} style={{ width: "47%" }}><SecondaryButton title={`${callbackTime === time ? "Selected: " : ""}${time}`} onPress={() => setCallbackTime(time)} /></View>)}</View></View>{user?.role !== "AGENT" && <View style={{ gap: 6 }}><Text style={{ color: theme.colors.muted }}>Assign to agent</Text><Pressable onPress={() => setAgentPickerOpen((current) => !current)} style={{ minHeight: 54, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.background, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text style={{ color: selectedAgent ? theme.colors.text : theme.colors.muted }}>{selectedAgent?.name ?? "Choose an agent"}</Text><Text style={{ color: theme.colors.accent, fontSize: 20 }}>⌄</Text></Pressable>{agentPickerOpen && <View style={{ borderWidth: 1, borderColor: theme.colors.border, borderRadius: 12, overflow: "hidden" }}>{agents.map((agent, index) => <Pressable key={agent.id} onPress={() => { setCallbackAgentId(agent.id); setAgentPickerOpen(false); }} style={{ paddingHorizontal: 14, paddingVertical: 13, flexDirection: "row", justifyContent: "space-between", borderBottomWidth: index === agents.length - 1 ? 0 : 1, borderColor: theme.colors.border, backgroundColor: callbackAgentId === agent.id ? theme.colors.accentSoft : theme.colors.surface }}><Text style={{ color: theme.colors.text }}>{agent.name}</Text><Text style={{ color: theme.colors.accent }}>{callbackAgentId === agent.id ? "Selected" : ""}</Text></Pressable>)}</View>}</View>}<AppInput value={callbackReason} onChangeText={setCallbackReason} multiline placeholder="Reason (optional)" style={{ minHeight: 70, textAlignVertical: "top" }} /><PrimaryButton title="Save callback" onPress={() => void scheduleCallback()} /><SecondaryButton title="Cancel" onPress={() => setShowCallback(false)} /></ScrollView></View></Modal>
  </SafeAreaView>;
}
