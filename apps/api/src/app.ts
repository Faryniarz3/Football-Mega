import { APP, ProviderError } from "@fm/core";
import { Hono } from "hono";
import { requireAuth, type TokenStore, d1TokenStore } from "./auth.js";
import type { AppEnv } from "./env.js";
import { listProviders } from "./providers/registry.js";

export interface AppDeps {
  tokenStore: (env: AppEnv["Bindings"]) => TokenStore;
}

export function createApp(deps: AppDeps = { tokenStore: (env) => d1TokenStore(env.DB) }) {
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
  app.route("/v1", v1);

  app.notFound((c) => c.json({ error: "not_found" }, 404));
  return app;
}
