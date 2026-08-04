import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { AuthProvider } from "../src/auth";
import { ThemeProvider } from "../src/theme";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useEffect } from "react";

export default function RootLayout() {
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);

  return <SafeAreaProvider><ThemeProvider><AuthProvider><Stack screenOptions={{ headerShown: false }} /></AuthProvider></ThemeProvider></SafeAreaProvider>;
}
