import type { MiddlewareHandler } from "hono";
import { sha256Hex } from "./crypto.js";
import type { AppEnv } from "./env.js";

/** Abstracted so auth is testable without a database. */
export interface TokenStore {
  findUserIdByTokenHash(hash: string): Promise<string | null>;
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
