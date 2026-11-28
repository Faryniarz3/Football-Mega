import { APP } from "@fm/core";
import { useState } from "react";
import { Placeholder } from "./screens/Placeholder";
import { Settings } from "./screens/Settings";

const TABS = ["Matchups", "Bets", "Settings"] as const;
type Tab = (typeof TABS)[number];

export function App() {
  const [tab, setTab] = useState<Tab>("Matchups");
  return (
    <div className="app">
      <header>
        <h1>{APP.name}</h1>
      </header>
      <main>
        {tab === "Matchups" && (
          <Placeholder
            title="Matchups"
            note="Sleeper, ESPN and Yahoo matchups arrive in Phase 1."
          />
        )}
        {tab === "Bets" && (
          <Placeholder title="Bets" note="Bet slip import + live leg tracking arrive in Phase 3." />
        )}
        {tab === "Settings" && <Settings />}
      </main>
      <nav>
        {TABS.map((t) => (
          <button key={t} className={t === tab ? "active" : ""} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>
    </div>
  );
}
