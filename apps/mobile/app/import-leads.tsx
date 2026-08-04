import { useState } from "react";
import { SafeAreaView, ScrollView, Text, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { useAuth } from "../src/auth";
import { authenticatedFetch, responseBody } from "../src/api";
import { useTheme } from "../src/theme";
import { Card, LoadingState, PrimaryButton, SecondaryButton } from "../src/ui";

const api = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:4000";

export default function ImportLeads() {
  const { user } = useAuth();
  const theme = useTheme();
  const [file, setFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<{ imported: number; skipped: number; errors: string[] } | null>(null);
  const chooseFile = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({ type: ["text/csv", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel"], copyToCacheDirectory: true, multiple: false });
      if (picked.canceled) return;
      setFile(picked.assets[0]); setResult(null); setMessage("");
    } catch { setMessage("Could not open the file picker. Please try again."); }
  };
  const upload = async () => {
    if (!file) return setMessage("Choose a .csv or .xlsx file first.");
    setLoading(true); setMessage("");
    try {
      const form = new FormData();
      form.append("file", { uri: file.uri, name: file.name, type: file.mimeType ?? "application/octet-stream" } as any);
      const response = await authenticatedFetch(`${api}/api/leads/import`, { method: "POST", body: form });
      const body = await responseBody(response);
      if (!response.ok) return setMessage(body.error ?? "Import failed");
      setResult(body); setMessage("");
    } catch { setMessage("Could not upload the file. Confirm the API is running and try again."); } finally { setLoading(false); }
  };
  if (user?.role === "AGENT") return <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}><View style={{ padding: 20 }}><Card><Text style={{ color: theme.colors.muted }}>Only Managers and Admins can import leads.</Text></Card></View></SafeAreaView>;
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}><ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
    <Text style={{ fontSize: 20, color: theme.colors.text }}>Import leads</Text>
    <Card style={{ gap: 12 }}><Text style={{ color: theme.colors.muted }}>Choose an Excel (.xlsx) or CSV file. The first row must contain these columns: First Name, Last Name, Phone, Email, Source.</Text>
    <PrimaryButton title="Choose file" onPress={() => void chooseFile()} />
    {file ? <View style={{ gap: 3 }}><Text style={{ color: theme.colors.text }}>Selected file</Text><Text style={{ color: theme.colors.muted }}>{file.name}</Text><Text style={{ color: theme.colors.muted }}>{file.size === undefined ? "Size unavailable" : `${Math.round(file.size / 1024)} KB`}</Text></View> : <Text style={{ color: theme.colors.muted }}>No file selected.</Text>}
    {loading ? <LoadingState /> : <SecondaryButton title="Upload leads" onPress={() => void upload()} />}
    {message ? <Text style={{ color: theme.colors.danger }}>{message}</Text> : null}
    {result ? <View style={{ gap: 6 }}><Text style={{ color: theme.colors.success }}>Import complete</Text><Text style={{ color: theme.colors.text }}>Imported: {result.imported}</Text><Text style={{ color: theme.colors.text }}>Skipped: {result.skipped}</Text>{result.errors.length > 0 ? <><Text style={{ color: theme.colors.text }}>Rows to fix</Text>{result.errors.map((error, index) => <Text key={`${error}-${index}`} style={{ color: theme.colors.muted }}>{error}</Text>)}</> : <Text style={{ color: theme.colors.success }}>All rows were imported successfully.</Text>}</View> : null}</Card>
  </ScrollView></SafeAreaView>;
}
