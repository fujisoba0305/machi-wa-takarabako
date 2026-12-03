// A deadline releases the UI; it does not cancel Supabase or clear saved sessions.
export const AUTH_WAIT_MS = 15000;
export async function withAuthDeadline<T>(operation: PromiseLike<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([operation, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('認証に時間がかかっています。保存データは消さず、この画面を再読み込みしてから再試行してください。')), AUTH_WAIT_MS);
    })]);
  } finally { clearTimeout(timer); }
}
export function navigateToOAuth(url: string) { window.location.assign(url); }
