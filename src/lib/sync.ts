/**
 * Cloud sync for progress, backed by a single locked-down Supabase table in
 * the "sua-twi" project. There are no accounts: a device holds a secret,
 * high-entropy *sync code* that is the only key to its row. The database
 * exposes just two SECURITY DEFINER functions (sprint_pull / sprint_push);
 * direct table access is denied by RLS, so the code below can't read anyone
 * else's data or enumerate rows.
 *
 * The publishable key here is the project's PUBLIC key — it is designed to be
 * shipped to browsers and is safe to embed; the real protection is the sync
 * code plus RLS. Both values can be overridden with NEXT_PUBLIC_ env vars.
 */
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://uemliukizlidpzposlqa.supabase.co";
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_6O_VDoge8UxDXVcnUYNE4A_SHdHsl6n";

export const cloudConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

async function rpc<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`sync ${fn} failed (${res.status}) ${detail}`.trim());
  }
  return res.json() as Promise<T>;
}

export interface CloudSnapshot {
  payload: unknown;
  updatedAt: string;
}

/** Read the saved blob for a sync code, or null if the code has none yet. */
export async function cloudPull(syncId: string): Promise<CloudSnapshot | null> {
  const rows = await rpc<Array<{ payload: unknown; updated_at: string }>>("sprint_pull", { p_sync_id: syncId });
  if (!rows || rows.length === 0) return null;
  return { payload: rows[0].payload, updatedAt: rows[0].updated_at };
}

/** Insert or overwrite the blob for a sync code. Returns the server timestamp. */
export async function cloudPush(syncId: string, payload: unknown): Promise<string> {
  return rpc<string>("sprint_push", { p_sync_id: syncId, p_payload: payload });
}

// Unambiguous alphabet (no O/0/I/1/L) so codes read cleanly aloud or on paper.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Canonical form: XXXXXX-XXXXXX-XXXXXX-XXXXXX. Generation and user input both pass through this. */
export function canonicalCode(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return clean.match(/.{1,6}/g)?.join("-") ?? clean;
}

export function isValidCode(raw: string): boolean {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").length >= 16;
}

/** A fresh 24-character sync code with ~118 bits of entropy. */
export function generateSyncCode(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let s = "";
  for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
  return canonicalCode(s);
}
