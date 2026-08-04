import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { authenticatedFetch, responseBody } from "../src/api";
import { AppShell } from "../src/AppShell";
import { useAuth } from "../src/auth";
import { useTheme } from "../src/theme";
import { AppInput } from "../src/ui";

const api = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:4000";

export default function Leads() {
  const { agentId } = useLocalSearchParams<{ agentId?: string }>();
  const { user } = useAuth();
  const theme = useTheme();
  const [items, setItems] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const loadingRef = useRef(false);
  const [message, setMessage] = useState("");
  const load = useCallback(async (requestedPage = 1, append = false) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    try {
      const agentQuery = agentId ? `&assignedAgentId=${encodeURIComponent(agentId)}` : "";
      const response = await authenticatedFetch(`${api}/api/leads?search=${encodeURIComponent(search)}${agentQuery}&page=${requestedPage}&pageSize=25`);
      const body = await responseBody(response);
      if (!response.ok) return setMessage(body.error ?? "Could not load leads");
      setItems((current) => append ? [...current, ...(body.leads ?? [])] : (body.leads ?? []));
      setPage(body.pagination?.page ?? requestedPage); setPages(body.pagination?.pages ?? 1); setMessage("");
    } catch { setMessage("Could not reach the API. Check that it is running."); } finally { loadingRef.current = false; setLoading(false); }
  }, [agentId, search]);
  useFocusEffect(useCallback(() => { void load(1); }, [load]));
  const searchNow = () => { setPage(1); void load(1); };
  const nextPage = () => { if (!loading && page < pages) void load(page + 1, true); };
  return <AppShell active="leads"><View style={{ flex: 1, padding: 16 }}>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text style={{ fontSize: 20, color: theme.colors.text }}>{agentId ? "Agent leads" : "Leads"}</Text></View>
    <AppInput placeholder="Search leads" value={search} onChangeText={setSearch} onSubmitEditing={searchNow} style={{ marginVertical: 12 }} />
    {message ? <Pressable onPress={() => void load(1)}><Text>{message} Tap to retry.</Text></Pressable> : null}
    <FlatList data={items} keyExtractor={(item) => String(item.id)} renderItem={({ item }) => <Pressable onPress={() => router.push({ pathname: "/lead-detail", params: { id: String(item.id) } })} style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1, borderBottomWidth: 1, borderColor: theme.colors.border })}><View style={{ paddingVertical: 14, flexDirection: "row", justifyContent: "space-between", gap: 8 }}><Text style={{ fontSize: 16, color: theme.colors.text }}>{item.firstName} {item.lastName}</Text><Text style={{ alignSelf: "flex-start", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, color: item.status === "INTERESTED" ? theme.colors.success : item.status === "DEAD" ? theme.colors.danger : theme.colors.accent, backgroundColor: theme.colors.surfaceMuted, fontSize: 12 }}>{item.status.replaceAll("_", " ")}</Text></View></Pressable>}
      onEndReached={nextPage} onEndReachedThreshold={0.4} ListEmptyComponent={!loading ? <Text>No leads match this search.</Text> : null} ListFooterComponent={loading ? <ActivityIndicator style={{ padding: 16 }} /> : page < pages ? <Text style={{ padding: 16 }}>Scroll for more leads</Text> : items.length > 0 ? <Text style={{ padding: 16 }}>All leads loaded</Text> : null} />
    {user?.role !== "AGENT" && !agentId ? <Pressable accessibilityRole="button" accessibilityLabel="Import leads" onPress={() => router.push("/import-leads")} style={({ pressed }) => ({ position: "absolute", right: 20, bottom: 18, width: 58, height: 58, borderRadius: 29, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.accent, borderWidth: 1, borderColor: theme.colors.surface, elevation: 6, opacity: pressed ? 0.75 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}><Text style={{ color: theme.colors.surface, fontSize: 32, fontWeight: "400", lineHeight: 36 }}>+</Text></Pressable> : null}
  </View></AppShell>;
}
