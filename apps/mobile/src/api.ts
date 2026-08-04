import * as SecureStore from "expo-secure-store";
import { router } from "expo-router";

const api = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:4000";

export async function authenticatedFetch(url: string, init: RequestInit = {}) {
  const send = async () => {
    const accessToken = await SecureStore.getItemAsync("accessToken");
    return fetch(url, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${accessToken}` } });
  };
  let response = await send();
  if (response.status !== 401) return response;

  const refreshToken = await SecureStore.getItemAsync("refreshToken");
  if (refreshToken) {
    try {
      const refreshResponse = await fetch(`${api}/api/auth/refresh`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refreshToken }) });
      const refreshBody = await responseBody(refreshResponse);
      if (refreshResponse.ok && refreshBody.accessToken) {
        await SecureStore.setItemAsync("accessToken", refreshBody.accessToken);
        response = await send();
        if (response.status !== 401) return response;
      }
    } catch { /* The normal expiry path below will take the user to login. */ }
  }
  await SecureStore.deleteItemAsync("accessToken");
  await SecureStore.deleteItemAsync("refreshToken");
  router.replace("/");
  return response;
}

export async function responseBody(response: Response) {
  try { return await response.json(); } catch { return { error: "The server returned an unreadable response" }; }
}
