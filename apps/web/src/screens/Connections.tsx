import type { ConnectionView } from "@fm/core";
import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "../lib/api";

export function Connections() {
  const [list, setList] = useState<ConnectionView[] | null>(null);
  const [username, setUsername] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<ConnectionView[]>("/v1/connections")
      .then(setList)
      .catch(() => setList(null));
  }, []);
  useEffect(load, [load]);

  async function addSleeper() {
    setBusy(true);
    setMsg("");
    try {
      await api("/v1/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "sleeper", config: { username: username.trim() } }),
      });
      setUsername("");
      setMsg("Sleeper connected.");
      load();
    } catch (e) {
      setMsg(
        e instanceof ApiError && e.code === "bad_config"
          ? "Sleeper username not found."
          : "Couldn't connect.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove(c: ConnectionView) {
    if (!confirm(`Remove ${c.label}?`)) return;
    await api(`/v1/connections/${c.id}`, { method: "DELETE" }).catch(() => undefined);
    load();
  }

  if (list === null) return null; // not signed in yet
  return (
    <section className="card">
      <h2>Connections</h2>
      {list.length === 0 && <p className="muted">Nothing connected yet.</p>}
      <ul className="plain">
        {list.map((c) => (
          <li key={c.id} className="row">
            <span>
              {c.label}{" "}
              {c.status !== "active" && (
                <small className="warn">({c.status.replace("_", " ")})</small>
              )}
            </span>
            <button className="link danger" onClick={() => void remove(c)}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <label htmlFor="sleeper">Add Sleeper (username)</label>
      <div className="row gap">
        <input
          id="sleeper"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
        />
        <button onClick={() => void addSleeper()} disabled={busy || !username.trim()}>
          Add
        </button>
      </div>
      <p className="muted small">ESPN and Yahoo are next.</p>
      {msg && <p className="muted">{msg}</p>}
    </section>
  );
}
