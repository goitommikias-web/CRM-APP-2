import { router } from "expo-router";
import { useState } from "react";
import { Pressable, SafeAreaView, ScrollView, Text, View } from "react-native";
import { responseBody } from "../src/api";
import { useTheme } from "../src/theme";
import { AppInput, Card, PrimaryButton, SecondaryButton } from "../src/ui";

const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:4000";
type SignupRole = "AGENT" | "MANAGER";

export default function Signup() {
  const theme = useTheme();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<SignupRole>("AGENT");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submit = async () => {
    setMessage(""); setSubmitting(true);
    try {
      const response = await fetch(`${apiUrl}/api/auth/signup`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, password, role }) });
      const body = await responseBody(response);
      setMessage(response.ok ? `${role === "MANAGER" ? "Manager" : "Agent"} account created. An Admin must approve it before you can log in.` : (body.error ?? "Could not create account"));
    } catch { setMessage("Could not reach the CRM. Check your connection and try again."); } finally { setSubmitting(false); }
  };
  const RoleChoice = ({ value, title, description }: { value: SignupRole; title: string; description: string }) => <Pressable onPress={() => setRole(value)} style={({ pressed }) => ({ borderWidth: 1, borderColor: role === value ? theme.colors.accent : theme.colors.border, borderRadius: theme.radius.card, padding: 13, gap: 3, backgroundColor: role === value ? theme.colors.accentSoft : theme.colors.background, opacity: pressed ? 0.8 : 1 })}><View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}><Text style={{ color: theme.colors.text, fontSize: 16 }}>{title}</Text><Text style={{ color: theme.colors.accent }}>{role === value ? "Selected" : ""}</Text></View><Text style={{ color: theme.colors.muted, lineHeight: 19 }}>{description}</Text></Pressable>;
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}><ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 20 }} keyboardShouldPersistTaps="handled"><Card style={{ padding: 22, gap: 14, borderRadius: theme.radius.sheet }}><View style={{ gap: 5 }}><Text style={{ fontSize: 22, color: theme.colors.text }}>Create account</Text><Text style={{ color: theme.colors.muted }}>Choose the access you need. An Admin will review your request.</Text></View><AppInput value={name} onChangeText={setName} placeholder="Full name" autoCapitalize="words" /><AppInput value={email} onChangeText={setEmail} placeholder="Email" autoCapitalize="none" keyboardType="email-address" /><AppInput value={password} onChangeText={setPassword} placeholder="Password (8+ characters)" secureTextEntry /><View style={{ gap: 8 }}><Text style={{ color: theme.colors.text }}>Account type</Text><RoleChoice value="AGENT" title="Agent" description="Work assigned leads, calls, and callbacks." /><RoleChoice value="MANAGER" title="Manager" description="Manage your approved team, their leads, and reports." /></View><Text style={{ color: theme.colors.muted, fontSize: 13, lineHeight: 18 }}>Admin accounts are created by an existing company Admin. This keeps company data secure.</Text>{message ? <Text style={{ color: message.includes("created") ? theme.colors.success : theme.colors.danger, lineHeight: 20 }}>{message}</Text> : null}<PrimaryButton title={submitting ? "Creating account..." : `Create ${role === "MANAGER" ? "manager" : "agent"} account`} onPress={() => void submit()} disabled={submitting} /><SecondaryButton title="Back to login" onPress={() => router.back()} /></Card></ScrollView></SafeAreaView>;
}
