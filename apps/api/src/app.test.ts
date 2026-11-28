import type { MatchupsResponse } from "@fm/core";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { sha256Hex } from "./crypto.js";
import { memoryConnectionStore } from "./store.js";
import { sleeperFixtureFetch } from "./test-helpers/sleeper.js";

const KEY = btoa(String.fromCharCode(...new Uint8Array(32)));

async function setup(envOverride: Record<string, unknown> = {}) {
  const callEnv = { CREDENTIALS_KEY: KEY, ...envOverride } as never;
  const tokens = new Map([
    [await sha256Hex("tok-a"), "user-a"],
    [await sha256Hex("tok-b"), "user-b"],
  ]);
  const store = memoryConnectionStore();
  const app = createApp({
    tokenStore: () => ({
      findUserIdByTokenHash: async (h) => tokens.get(h) ?? null,
      createToken: async (userId, _label, hash) => void tokens.set(hash, userId),
    }),
    connections: () => store,
    fetch: sleeperFixtureFetch(),
  });
  const call = (path: string, token: string | null, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (init.body) headers.set("Content-Type", "application/json");
    return app.request(path, { ...init, headers }, callEnv);
  };
  return { call };
}

describe("auth", () => {
  it("health is public, v1 requires a valid token", async () => {
    const { call } = await setup();
    expect((await call("/api/health", null)).status).toBe(200);
    expect((await call("/api/v1/me", null)).status).toBe(401);
    expect((await call("/api/v1/me", "wrong")).status).toBe(401);
    expect(await (await call("/api/v1/me", "tok-a")).json()).toEqual({ userId: "user-a" });
  });
});

describe("connections + matchups", () => {
  it("connects Sleeper by username and returns live matchups", async () => {
    const { call } = await setup();
    const created = await call("/api/v1/connections", "tok-a", {
      method: "POST",
      body: JSON.stringify({ provider: "sleeper", config: { username: "test_user" } }),
    });
    expect(created.status).toBe(201);
    expect(await created.json()).toMatchObject({
      provider: "sleeper",
      label: "Sleeper",
      status: "active",
    });

    const res = await call("/api/v1/matchups?week=12", "tok-a");
    const body = (await res.json()) as MatchupsResponse;
    expect(body.results).toHaveLength(1);
    const r = body.results[0]!;
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.matchups[0]?.me.points).toBe(53.2);
  });

  it("rejects an unknown Sleeper user with a clear error", async () => {
    const { call } = await setup();
    const res = await call("/api/v1/connections", "tok-a", {
      method: "POST",
      body: JSON.stringify({ provider: "sleeper", config: { username: "nobody" } }),
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "bad_config" });
  });

  it("rejects unknown providers and bad weeks", async () => {
    const { call } = await setup();
    const res = await call("/api/v1/connections", "tok-a", {
      method: "POST",
      body: JSON.stringify({ provider: "myspace", config: {} }),
    });
    expect(res.status).toBe(400);
    expect((await call("/api/v1/matchups?week=99", "tok-a")).status).toBe(400);
  });

  it("users never see each other's connections", async () => {
    const { call } = await setup();
    const created = (await (
      await call("/api/v1/connections", "tok-a", {
        method: "POST",
        body: JSON.stringify({ provider: "sleeper", config: { username: "test_user" } }),
      })
    ).json()) as { id: string };
    expect(await (await call("/api/v1/connections", "tok-b")).json()).toEqual([]);
    expect(
      (await call(`/api/v1/connections/${created.id}`, "tok-b", { method: "DELETE" })).status,
    ).toBe(404);
    expect(
      (await call(`/api/v1/connections/${created.id}`, "tok-a", { method: "DELETE" })).status,
    ).toBe(204);
  });
});

describe("device setup", () => {
  const CODE = "correct horse battery staple";
  const claim = (call: Awaited<ReturnType<typeof setup>>["call"], code: string) =>
    call("/api/setup/claim", null, {
      method: "POST",
      body: JSON.stringify({ code, label: "iphone" }),
    });

  it("is disabled when no SETUP_CODE is configured", async () => {
    const { call } = await setup();
    expect((await claim(call, CODE)).status).toBe(404);
  });

  it("is disabled when SETUP_CODE is too short", async () => {
    const { call } = await setup({ SETUP_CODE: "short" });
    expect((await claim(call, "short")).status).toBe(404);
  });

  it("rejects a wrong code", async () => {
    const { call } = await setup({ SETUP_CODE: CODE });
    expect((await claim(call, "wrong code wrong code")).status).toBe(401);
  });

  it("issues a working owner token for the right code", async () => {
    const { call } = await setup({ SETUP_CODE: CODE });
    const res = await claim(call, CODE);
    expect(res.status).toBe(201);
    const { token } = (await res.json()) as { token: string };
    expect(token.length).toBeGreaterThan(30);
    expect(await (await call("/api/v1/me", token)).json()).toEqual({ userId: "owner" });
  });
});
