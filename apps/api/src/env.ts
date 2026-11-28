export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** base64-encoded 32-byte AES key. Set via `wrangler secret put CREDENTIALS_KEY`. */
  CREDENTIALS_KEY: string;
}

export interface AppVariables {
  userId: string;
}

export type AppEnv = { Bindings: Env; Variables: AppVariables };
