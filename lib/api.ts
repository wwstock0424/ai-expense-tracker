// 瀏覽器端：呼叫需要登入的 API。登入過期（401）時通知首頁切回登入畫面
export const AUTH_EXPIRED = "auth:expired";

export async function apiFetch(input: string, init?: RequestInit) {
  const res = await fetch(input, init);
  if (res.status === 401) window.dispatchEvent(new Event(AUTH_EXPIRED));
  return res;
}
