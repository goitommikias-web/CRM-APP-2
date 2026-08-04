import { ScrollView, Text } from "react-native";
import { AppShell } from "../src/AppShell";
import { HomeData } from "../src/HomeData";
import { useTheme } from "../src/theme";

export default function Callbacks() { const theme = useTheme(); return <AppShell active="work"><ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}><Text style={{ fontSize: 20, color: theme.colors.text }}>Today’s callbacks</Text><HomeData /></ScrollView></AppShell>; }
