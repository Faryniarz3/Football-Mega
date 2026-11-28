export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** base64-encoded 32-byte AES key. Set via `wrangler secret put CREDENTIALS_KEY`. */
  CREDENTIALS_KEY: string;
  /**
   * Owner's setup passphrase (min 16 chars), synced from the GitHub secret SETUP_CODE.
   * Lets a new device claim an access token without any command line. Unset = setup disabled.
   */
  SETUP_CODE?: string;
}

export interface AppVariables {
  userId: string;
}

export type AppEnv = { Bindings: Env; Variables: AppVariables };
