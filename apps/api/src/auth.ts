import type { MiddlewareHandler } from "hono";
import { sha256Hex } from "./crypto.js";
import type { AppEnv } from "./env.js";

/** Abstracted so auth is testable without a database. */
export interface TokenStore {
  findUserIdByTokenHash(hash: string): Promise<string | null>;
  /** Creates the user if missing, then stores a new token hash for them. */
  createToken(userId: string, label: string, tokenHash: string): Promise<void>;
}

export function d1TokenStore(db: D1Database): TokenStore {
  return {
    async findUserIdByTokenHash(hash) {
      const row = await db
        .prepare("SELECT user_id FROM api_tokens WHERE token_hash = ?")
        .bind(hash)
        .first<{ user_id: string }>();
      return row?.user_id ?? null;
    },
    async createToken(userId, label, tokenHash) {
      await db.batch([
        db
          .prepare("INSERT OR IGNORE INTO users (id, display_name) VALUES (?, ?)")
          .bind(userId, userId),
        db
          .prepare("INSERT INTO api_tokens (token_hash, user_id, label) VALUES (?, ?, ?)")
          .bind(tokenHash, userId, label),
      ]);
    },
  };
}

/** Requires `Authorization: Bearer <token>`. Sets c.var.userId. */
export function requireAuth(
  getStore: (env: AppEnv["Bindings"]) => TokenStore,
): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const header = c.req.header("Authorization") ?? "";
    const match = /^Bearer\s+(\S+)$/.exec(header);
    if (!match?.[1]) return c.json({ error: "unauthorized" }, 401);
    const userId = await getStore(c.env).findUserIdByTokenHash(await sha256Hex(match[1]));
    if (!userId) return c.json({ error: "unauthorized" }, 401);
    c.set("userId", userId);
    await next();
  };
}

export const OWNER_USER_ID = "owner";
export const MIN_SETUP_CODE_LENGTH = 16;

/** Constant-time comparison of two strings via their SHA-256 hashes. */
export async function safeEqual(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([sha256Hex(a), sha256Hex(b)]);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  return diff === 0;
}

/** 32 random bytes, base64url - the token shown once to the device. */
export function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
