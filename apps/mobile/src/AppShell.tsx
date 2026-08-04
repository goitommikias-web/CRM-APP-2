import type { PropsWithChildren } from "react";
import { SafeAreaView, View } from "react-native";
import { BottomTabBar } from "./BottomTabBar";
import { useTheme } from "./theme";

export function AppShell({ children, active }: PropsWithChildren<{ active: "home" | "leads" | "work" | "profile" }>) {
  const theme = useTheme();
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}><View style={{ flex: 1 }}>{children}</View><BottomTabBar active={active} /></SafeAreaView>;
}
