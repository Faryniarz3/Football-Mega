import { useEffect, useState } from "react";
import { ApiError, api, getToken, setToken } from "../lib/api";
import { Connections } from "./Connections";

type Health = { ok: boolean; app: string; version: string };

function deviceLabel(): string {
  const ua = navigator.userAgent;
  return /iPhone/.test(ua)
    ? "iPhone"
    : /iPad/.test(ua)
      ? "iPad"
      : /Mac/.test(ua)
        ? "Mac"
        : "device";
}

export function Settings() {
  const [health, setHealth] = useState("checking...");
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [code, setCode] = useState("");
  const [manual, setManual] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Health>("/health")
      .then((h) => setHealth(`${h.app} v${h.version} - online`))
      .catch(() => setHealth("API unreachable"));
    if (!getToken()) return setSignedIn(false);
    api("/v1/me")
      .then(() => setSignedIn(true))
      .catch(() => setSignedIn(false));
  }, []);

  async function claim() {
    setBusy(true);
    setMsg("");
    try {
      const { token } = await api<{ token: string }>("/setup/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, label: deviceLabel() }),
      });
      setToken(token);
      setCode("");
      setSignedIn(true);
    } catch (e) {
      setMsg(
        e instanceof ApiError && e.status === 401
          ? "That setup code isn't right."
          : e instanceof ApiError && e.code === "setup_disabled"
            ? "Setup code isn't configured on the server yet."
            : "Couldn't reach the server.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function useManualToken() {
    setToken(code.trim() || null);
    try {
      await api("/v1/me");
      setCode("");
      setSignedIn(true);
    } catch {
      setToken(null);
      setMsg("Token rejected.");
    }
  }

  function signOut() {
    if (!confirm("Sign this device out?")) return;
    setToken(null);
    setSignedIn(false);
  }

  return (
    <div className="stack">
      <section className="card">
        <h2>This device</h2>
        <p className="muted small">{health}</p>
        {signedIn === true && (
          <div className="row">
            <span>Signed in ✓</span>
            <button className="link danger" onClick={signOut}>
              Sign out
            </button>
          </div>
        )}
        {signedIn === false && (
          <>
            <label htmlFor="code">{manual ? "Access token" : "Setup code"}</label>
            <input
              id="code"
              type="password"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
            />
            <button
              onClick={() => void (manual ? useManualToken() : claim())}
              disabled={busy || !code}
            >
              Sign in
            </button>
            <button className="link" onClick={() => setManual(!manual)}>
              {manual ? "Use setup code instead" : "I have an access token"}
            </button>
          </>
        )}
        {msg && <p className="warn">{msg}</p>}
      </section>
      {signedIn && <Connections />}
    </div>
  );
}
