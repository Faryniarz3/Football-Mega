import {
  APP,
  type ConnectionMatchups,
  type ConnectionView,
  type FetchLike,
  type MatchupsResponse,
  type ProviderId,
  ProviderError,
} from "@fm/core";
import { Hono } from "hono";
import {
  MIN_SETUP_CODE_LENGTH,
  OWNER_USER_ID,
  d1TokenStore,
  newToken,
  requireAuth,
  safeEqual,
  type TokenStore,
} from "./auth.js";
import { decryptJson, encryptJson, importKey, sha256Hex } from "./crypto.js";
import type { AppEnv, Env } from "./env.js";
import { getProvider, listProviders } from "./providers/registry.js";
import { type ConnectionRow, type ConnectionStore, d1ConnectionStore } from "./store.js";

export interface AppDeps {
  tokenStore: (env: Env) => TokenStore;
  connections: (env: Env) => ConnectionStore;
  /** Outbound fetch used by providers (swapped for fixtures in tests). */
  fetch: FetchLike;
}

const defaultDeps: AppDeps = {
  tokenStore: (env) => d1TokenStore(env.DB),
  connections: (env) => d1ConnectionStore(env.DB),
  fetch: (url, init) => fetch(url, init),
};

function toView(r: ConnectionRow): ConnectionView {
  return {
    id: r.id,
    provider: r.provider as ProviderId,
    label: r.label,
    status: r.status,
    lastError: r.lastError,
    createdAt: r.createdAt,
  };
}

export function createApp(overrides: Partial<AppDeps> = {}) {
  const deps: AppDeps = { ...defaultDeps, ...overrides };
  const app = new Hono<AppEnv>().basePath("/api");

  app.onError((err, c) => {
    if (err instanceof ProviderError) {
      const status = err.code === "auth_expired" ? 401 : err.code === "bad_config" ? 400 : 502;
      return c.json({ error: err.code, provider: err.provider, message: err.message }, status);
    }
    console.error(err);
    return c.json({ error: "internal" }, 500);
  });

  app.get("/health", (c) => c.json({ ok: true, app: APP.name, version: APP.version }));

  // Device setup: trade the owner's setup passphrase for an access token (no command line needed).
  app.post("/setup/claim", async (c) => {
    const configured = c.env.SETUP_CODE;
    if (!configured || configured.length < MIN_SETUP_CODE_LENGTH) {
      return c.json({ error: "setup_disabled" }, 404);
    }
    const body = (await c.req.json().catch(() => null)) as {
      code?: unknown;
      label?: unknown;
    } | null;
    const code = typeof body?.code === "string" ? body.code : "";
    if (!(await safeEqual(code, configured))) return c.json({ error: "bad_code" }, 401);
    const label =
      typeof body?.label === "string" && body.label.trim()
        ? body.label.trim().slice(0, 40)
        : "device";
    const token = newToken();
    await deps.tokenStore(c.env).createToken(OWNER_USER_ID, label, await sha256Hex(token));
    return c.json({ token, userId: OWNER_USER_ID }, 201);
  });

  const v1 = new Hono<AppEnv>();
  v1.use("*", requireAuth(deps.tokenStore));

  v1.get("/me", (c) => c.json({ userId: c.var.userId }));

  v1.get("/providers", (c) =>
    c.json(
      listProviders().map((p) => ({
        id: p.id,
        displayName: p.displayName,
        requiresCredentials: p.requiresCredentials,
      })),
    ),
  );

  v1.get("/connections", async (c) => {
    const rows = await deps.connections(c.env).list(c.var.userId);
    return c.json(rows.map(toView));
  });

  v1.post("/connections", async (c) => {
    const body = (await c.req.json().catch(() => null)) as {
      provider?: unknown;
      label?: unknown;
      config?: unknown;
      credentials?: unknown;
    } | null;
    const provider = typeof body?.provider === "string" ? getProvider(body.provider) : undefined;
    if (!provider) return c.json({ error: "unknown_provider" }, 400);

    const config = await provider.resolveConfig(body?.config, deps.fetch);
    const id = crypto.randomUUID();
    let credentialsEnc: string | null = null;
    if (provider.requiresCredentials) {
      if (body?.credentials == null) return c.json({ error: "credentials_required" }, 400);
      credentialsEnc = await encryptJson(
        await importKey(c.env.CREDENTIALS_KEY),
        body.credentials,
        id,
      );
    }
    const label =
      typeof body?.label === "string" && body.label.trim()
        ? body.label.trim().slice(0, 60)
        : provider.displayName;

    const store = deps.connections(c.env);
    await store.insert({
      id,
      userId: c.var.userId,
      provider: provider.id,
      label,
      config,
      credentialsEnc,
    });
    const created = (await store.list(c.var.userId)).find((r) => r.id === id);
    return c.json(created ? toView(created) : { id }, 201);
  });

  v1.delete("/connections/:id", async (c) => {
    const removed = await deps.connections(c.env).remove(c.var.userId, c.req.param("id"));
    return removed ? c.body(null, 204) : c.json({ error: "not_found" }, 404);
  });

  v1.get("/matchups", async (c) => {
    const weekParam = c.req.query("week");
    const week = weekParam === undefined ? undefined : Number(weekParam);
    if (week !== undefined && (!Number.isInteger(week) || week < 1 || week > 25)) {
      return c.json({ error: "bad_week" }, 400);
    }
    const store = deps.connections(c.env);
    const rows = (await store.list(c.var.userId)).filter((r) => r.status !== "disabled");

    const results = await Promise.all(
      rows.map(async (row): Promise<ConnectionMatchups> => {
        const base = {
          connectionId: row.id,
          provider: row.provider as ProviderId,
          label: row.label,
        };
        const provider = getProvider(row.provider);
        if (!provider) {
          return {
            ...base,
            ok: false,
            error: { code: "internal", message: "Provider not available" },
          };
        }
        try {
          const credentials =
            row.credentialsEnc === null
              ? null
              : await decryptJson(
                  await importKey(c.env.CREDENTIALS_KEY),
                  row.credentialsEnc,
                  row.id,
                );
          const matchups = await provider.getMatchups(
            { config: row.config, credentials, fetch: deps.fetch },
            week,
          );
          if (row.status !== "active") await store.setStatus(c.var.userId, row.id, "active", null);
          return { ...base, ok: true, matchups };
        } catch (err) {
          if (err instanceof ProviderError) {
            if (err.code === "auth_expired") {
              await store.setStatus(c.var.userId, row.id, "auth_expired", err.message);
            }
            return { ...base, ok: false, error: { code: err.code, message: err.message } };
          }
          console.error(err);
          return { ...base, ok: false, error: { code: "internal", message: "Unexpected error" } };
        }
      }),
    );
    return c.json({ results } satisfies MatchupsResponse);
  });

  app.route("/v1", v1);
  app.notFound((c) => c.json({ error: "not_found" }, 404));
  return app;
}
