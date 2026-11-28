import { describe, expect, it } from "vitest";
import { decryptJson, encryptJson, importKey, sha256Hex } from "./crypto.js";

const keyB64 = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));

describe("credentials crypto", () => {
  it("round-trips JSON", async () => {
    const key = await importKey(keyB64);
    const blob = await encryptJson(key, { espn_s2: "abc", swid: "{X}" }, "conn_1");
    expect(blob.startsWith("v1.")).toBe(true);
    expect(await decryptJson(key, blob, "conn_1")).toEqual({ espn_s2: "abc", swid: "{X}" });
  });

  it("rejects a blob moved to a different row", async () => {
    const key = await importKey(keyB64);
    const blob = await encryptJson(key, { t: 1 }, "conn_1");
    await expect(decryptJson(key, blob, "conn_2")).rejects.toThrow();
  });

  it("rejects wrong-size keys", async () => {
    await expect(importKey(btoa("short"))).rejects.toThrow(/32 bytes/);
  });

  it("hashes tokens", async () => {
    expect(await sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});
