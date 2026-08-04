import { Redirect, router } from "expo-router";
import { SafeAreaView, Text, View } from "react-native";
import { useState } from "react";
import { useAuth } from "../src/auth";
import { useTheme } from "../src/theme";
import { AppInput, Card, LoadingState, PrimaryButton, SecondaryButton } from "../src/ui";

export default function Index() {
  const { user, loading, login } = useAuth();
  const theme = useTheme();
  const [email, setEmail] = useState("admin@crm.local"); const [password, setPassword] = useState("Password123!"); const [error, setError] = useState("");
  if (loading) return <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}><LoadingState /></SafeAreaView>;
  if (user) return <Redirect href="/dashboard" />;
  const submit = async () => { setError(""); try { await login(email, password); } catch (reason) { setError(reason instanceof Error ? reason.message : "Login failed"); } };
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}><View style={{ flex: 1, justifyContent: "center", padding: 20 }}><Card style={{ padding: 22, gap: 14, borderRadius: theme.radius.sheet }}><Text style={{ fontSize: 22, color: theme.colors.text }}>Welcome back</Text><Text style={{ color: theme.colors.muted }}>Sign in to manage your leads and follow-ups.</Text><AppInput value={email} onChangeText={setEmail} placeholder="Email" autoCapitalize="none" keyboardType="email-address" /><AppInput value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry />{error ? <Text style={{ color: theme.colors.danger }}>{error}</Text> : null}<PrimaryButton title="Log in" onPress={() => void submit()} /><SecondaryButton title="Create account" onPress={() => router.push("/signup")} /></Card></View></SafeAreaView>;
}
