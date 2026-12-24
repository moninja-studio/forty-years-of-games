/** ملفات داخل الحزمة (data:) تنفك هنا بدون fetch: الصفحة المعزولة تمنعه. */
export const uriOf = (asset: unknown): string => (typeof asset === 'string' ? asset : (asset as { uri: string }).uri);

export async function bytesOf(uri: string): Promise<ArrayBuffer> {
  if (!uri.startsWith('data:')) return (await fetch(uri)).arrayBuffer(); // خادم التطوير
  const raw = atob(uri.slice(uri.indexOf(',') + 1));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes.buffer;
}
