import * as SecureStore from "expo-secure-store";
import { createContext, useContext, useEffect, useState, type PropsWithChildren } from "react";

const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:4000";
type User = { id: number; name: string; email: string; role: "ADMIN" | "MANAGER" | "AGENT"; isApproved: boolean };
type AuthContextValue = { user: User | null; loading: boolean; login: (email: string, password: string) => Promise<void>; logout: () => Promise<void> };
const AuthContext = createContext<AuthContextValue | null>(null);
async function request(path: string, init?: RequestInit) { const response = await fetch(`${apiUrl}${path}`, { headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) }, ...init }); let body: any = {}; try { body = await response.json(); } catch { body = { error: "The server did not return a valid response" }; } if (!response.ok) throw new Error(body.error ?? "Request failed"); return body; }
export function AuthProvider({ children }: PropsWithChildren) { const [user, setUser] = useState<User | null>(null); const [loading, setLoading] = useState(true);
  useEffect(() => { void (async () => { const token = await SecureStore.getItemAsync("accessToken"); if (token) { try { const result = await request("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } }); setUser(result.user); } catch { try { const refreshToken = await SecureStore.getItemAsync("refreshToken"); const refreshed = await request("/api/auth/refresh", { method: "POST", body: JSON.stringify({ refreshToken }) }); await SecureStore.setItemAsync("accessToken", refreshed.accessToken); const result = await request("/api/auth/me", { headers: { Authorization: `Bearer ${refreshed.accessToken}` } }); setUser(result.user); } catch { await SecureStore.deleteItemAsync("accessToken"); await SecureStore.deleteItemAsync("refreshToken"); } } } setLoading(false); })(); }, []);
  const login = async (email: string, password: string) => { const result = await request("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }); await SecureStore.setItemAsync("accessToken", result.accessToken); await SecureStore.setItemAsync("refreshToken", result.refreshToken); setUser(result.user); };
  const logout = async () => { const token = await SecureStore.getItemAsync("refreshToken"); try { await request("/api/auth/logout", { method: "POST", body: JSON.stringify({ refreshToken: token }) }); } finally { await SecureStore.deleteItemAsync("accessToken"); await SecureStore.deleteItemAsync("refreshToken"); setUser(null); } };
  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
}
export function useAuth() { const value = useContext(AuthContext); if (!value) throw new Error("useAuth must be used inside AuthProvider"); return value; }
