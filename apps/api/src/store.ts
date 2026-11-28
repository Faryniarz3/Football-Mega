/**
 * All SQL lives here, behind an interface, so routes are testable with an in-memory store.
 * Every query is scoped by user_id - one user can never read another user's rows.
 */

export type ConnectionStatus = "active" | "auth_expired" | "disabled";

export interface ConnectionRow {
  id: string;
  userId: string;
  provider: string;
  label: string;
  config: unknown;
  credentialsEnc: string | null;
  status: ConnectionStatus;
  lastError: string | null;
  createdAt: string;
}

export interface ConnectionStore {
  list(userId: string): Promise<ConnectionRow[]>;
  insert(row: Omit<ConnectionRow, "createdAt" | "status" | "lastError">): Promise<void>;
  remove(userId: string, id: string): Promise<boolean>;
  setStatus(
    userId: string,
    id: string,
    status: ConnectionStatus,
    lastError: string | null,
  ): Promise<void>;
}

interface DbRow {
  id: string;
  user_id: string;
  provider: string;
  label: string;
  config_json: string;
  credentials_enc: string | null;
  status: ConnectionStatus;
  last_error: string | null;
  created_at: string;
}

export function d1ConnectionStore(db: D1Database): ConnectionStore {
  return {
    async list(userId) {
      const { results } = await db
        .prepare("SELECT * FROM connections WHERE user_id = ? ORDER BY created_at")
        .bind(userId)
        .all<DbRow>();
      return results.map((r) => ({
        id: r.id,
        userId: r.user_id,
        provider: r.provider,
        label: r.label,
        config: JSON.parse(r.config_json) as unknown,
        credentialsEnc: r.credentials_enc,
        status: r.status,
        lastError: r.last_error,
        createdAt: r.created_at,
      }));
    },
    async insert(row) {
      await db
        .prepare(
          "INSERT INTO connections (id, user_id, provider, label, config_json, credentials_enc) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(
          row.id,
          row.userId,
          row.provider,
          row.label,
          JSON.stringify(row.config),
          row.credentialsEnc,
        )
        .run();
    },
    async remove(userId, id) {
      const res = await db
        .prepare("DELETE FROM connections WHERE id = ? AND user_id = ?")
        .bind(id, userId)
        .run();
      return res.meta.changes > 0;
    },
    async setStatus(userId, id, status, lastError) {
      await db
        .prepare(
          "UPDATE connections SET status = ?, last_error = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND user_id = ?",
        )
        .bind(status, lastError, id, userId)
        .run();
    },
  };
}

/** In-memory implementation for tests. */
export function memoryConnectionStore(): ConnectionStore {
  const rows: ConnectionRow[] = [];
  return {
    async list(userId) {
      return rows.filter((r) => r.userId === userId);
    },
    async insert(row) {
      rows.push({ ...row, status: "active", lastError: null, createdAt: new Date().toISOString() });
    },
    async remove(userId, id) {
      const i = rows.findIndex((r) => r.id === id && r.userId === userId);
      if (i < 0) return false;
      rows.splice(i, 1);
      return true;
    },
    async setStatus(userId, id, status, lastError) {
      const r = rows.find((x) => x.id === id && x.userId === userId);
      if (r) Object.assign(r, { status, lastError });
    },
  };
}
