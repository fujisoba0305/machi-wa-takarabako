/** One optional link. Never fetched or interpreted as markup. */
export const RELATED_URL_MAX_LENGTH = 2048;
export function normalizeRelatedUrl(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') throw Error('関連URLはhttpまたはhttpsで入力してください。');
  const text = value.trim();
  if (!text) return null;
  if (text.length > RELATED_URL_MAX_LENGTH || /[\s\u0000-\u001f\u007f\\]/.test(text) || !/^https?:\/\//i.test(text)) throw Error('関連URLは2048文字以内の有効なhttp・https URLにしてください。');
  let url: URL; try { url = new URL(text); } catch { throw Error('関連URLを確認してください。'); }
  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) throw Error('関連URLを確認してください。');
  if (url.href.length > RELATED_URL_MAX_LENGTH) throw Error('関連URLは2048文字以内にしてください。');
  return url.href;
}
export function safeRelatedUrl(value: unknown): string | null { try { return normalizeRelatedUrl(value); } catch { return null; } }
