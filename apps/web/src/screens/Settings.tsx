import { useEffect, useState } from "react";
import { api, getToken, setToken } from "../lib/api";

type Health = { ok: boolean; app: string; version: string };

export function Settings() {
  const [token, setTokenInput] = useState(getToken() ?? "");
  const [health, setHealth] = useState<string>("checking...");
  const [auth, setAuth] = useState<string>("");

  useEffect(() => {
    api<Health>("/health")
      .then((h) => setHealth(`${h.app} v${h.version} - online`))
      .catch(() => setHealth("API unreachable"));
  }, []);

  async function save() {
    setToken(token.trim() || null);
    try {
      const me = await api<{ userId: string }>("/v1/me");
      setAuth(`Signed in as ${me.userId}`);
    } catch {
      setAuth("Token rejected");
    }
  }

  return (
    <section className="card">
      <h2>Settings</h2>
      <p className="muted">{health}</p>
      <label htmlFor="token">Access token</label>
      <input
        id="token"
        type="password"
        value={token}
        onChange={(e) => setTokenInput(e.target.value)}
        autoComplete="off"
      />
      <button onClick={save}>Save</button>
      {auth && <p className="muted">{auth}</p>}
    </section>
  );
}
