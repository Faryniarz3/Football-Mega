import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { sha256Hex } from "./crypto.js";

async function appWithToken(token: string, userId: string) {
  const hash = await sha256Hex(token);
  return createApp({
    tokenStore: () => ({ findUserIdByTokenHash: async (h) => (h === hash ? userId : null) }),
  });
}

const env = {} as never;

describe("api", () => {
  it("health is public", async () => {
    const app = await appWithToken("t", "u");
    const res = await app.request("/api/health", {}, env);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true });
  });

  it("v1 rejects missing and bad tokens", async () => {
    const app = await appWithToken("good", "u1");
    expect((await app.request("/api/v1/me", {}, env)).status).toBe(401);
    const bad = await app.request("/api/v1/me", { headers: { Authorization: "Bearer nope" } }, env);
    expect(bad.status).toBe(401);
  });

  it("v1 accepts a valid token", async () => {
    const app = await appWithToken("good", "u1");
    const res = await app.request("/api/v1/me", { headers: { Authorization: "Bearer good" } }, env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ userId: "u1" });
  });
});
