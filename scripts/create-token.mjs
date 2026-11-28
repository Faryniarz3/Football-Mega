#!/usr/bin/env node
// Creates a user (if missing) + a new access token for the phone app / iOS Shortcut.
// Usage:  pnpm token:create <userId> <label> [--remote]
//   e.g.  pnpm token:create owner iphone --remote
// The token is printed ONCE. Only its SHA-256 hash is stored.
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";

const args = process.argv.slice(2);
const remote = args.includes("--remote");
const [userId, label] = args.filter((a) => !a.startsWith("--"));
if (!userId || !label || !/^[a-z0-9_-]+$/i.test(userId) || !/^[a-z0-9 _-]+$/i.test(label)) {
  console.error(
    "Usage: pnpm token:create <userId> <label> [--remote]  (letters, numbers, - and _ only)",
  );
  process.exit(1);
}

const token = randomBytes(24).toString("base64url");
const hash = createHash("sha256").update(token).digest("hex");
const sql =
  `INSERT OR IGNORE INTO users(id, display_name) VALUES('${userId}', '${userId}'); ` +
  `INSERT INTO api_tokens(token_hash, user_id, label) VALUES('${hash}', '${userId}', '${label}');`;

execFileSync(
  "npx",
  ["wrangler", "d1", "execute", "football-mega", remote ? "--remote" : "--local", "--command", sql],
  { cwd: new URL("../apps/api", import.meta.url), stdio: ["ignore", "ignore", "inherit"] },
);
console.log(
  `\nToken for ${userId} (${label}) - paste into Settings, store it somewhere safe:\n\n  ${token}\n`,
);
