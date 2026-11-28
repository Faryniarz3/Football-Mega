import type {
  ConnectionMatchups,
  FantasyMatchup,
  FantasyTeamScore,
  MatchupsResponse,
} from "@fm/core";
import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "../lib/api";
import { describePlayer, loadPlayers } from "../lib/players";

type Players = Awaited<ReturnType<typeof loadPlayers>>;
const REFRESH_MS = 60_000;

/** Short labels so long slot names (SUPER_FLEX, REC_FLEX) fit the column. */
const SLOT_LABELS: Record<string, string> = {
  SUPER_FLEX: "SF",
  REC_FLEX: "W/T",
  WRRB_FLEX: "W/R",
  IDP_FLEX: "IDP",
};
const slotLabel = (slot: string) => SLOT_LABELS[slot] ?? slot.replace(/_/g, "/");

const fmt = (n: number) => n.toFixed(2).replace(/\.?0+$/, "") || "0";

function TeamLines({
  team,
  players,
  showBench,
}: {
  team: FantasyTeamScore;
  players: Players;
  showBench: boolean;
}) {
  const rows = team.roster.filter((s) => s.isStarter || showBench);
  return (
    <ul className="roster">
      {rows.map((s, i) => {
        if (!s.player) {
          return (
            <li key={i} className="empty">
              <span className="slot">{slotLabel(s.slot)}</span>
              <span>Empty slot</span>
              <span />
            </li>
          );
        }
        const p = describePlayer(s.player, players);
        return (
          <li key={i} className={s.isStarter ? "" : "bench"}>
            <span className="slot">{slotLabel(s.slot)}</span>
            <span>
              {p.name}
              <small className="muted">
                {" "}
                {[p.position, p.nflTeam].filter(Boolean).join(" · ")}
              </small>
            </span>
            <span className="pts">{fmt(s.points)}</span>
          </li>
        );
      })}
    </ul>
  );
}

function MatchupCard({
  m,
  label,
  players,
}: {
  m: FantasyMatchup;
  label: string;
  players: Players;
}) {
  const [open, setOpen] = useState(false);
  const [bench, setBench] = useState(false);
  const opp = m.opponent;
  const state = !opp
    ? ""
    : m.me.points > opp.points
      ? "winning"
      : m.me.points < opp.points
        ? "losing"
        : "";
  const empties = m.me.roster.filter((s) => s.isStarter && !s.player).length;
  return (
    <section className="card">
      <div className="row muted small">
        <span>
          {label} · {m.league.name}
        </span>
        <span>Wk {m.week}</span>
      </div>
      <button className="score" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="team">{m.me.teamName}</span>
        <span className={`pts big ${state}`}>{fmt(m.me.points)}</span>
        <span className="team muted">{opp ? opp.teamName : "No opponent"}</span>
        <span className="pts big muted">{opp ? fmt(opp.points) : "-"}</span>
      </button>
      {empties > 0 && (
        <p className="warn">
          ⚠ {empties} empty starting slot{empties > 1 ? "s" : ""}
        </p>
      )}
      {open && (
        <>
          <TeamLines team={m.me} players={players} showBench={bench} />
          <button className="link" onClick={() => setBench(!bench)}>
            {bench ? "Hide bench" : "Show bench"}
          </button>
          {opp && (
            <>
              <h3 className="muted small">{opp.teamName}</h3>
              <TeamLines team={opp} players={players} showBench={false} />
            </>
          )}
        </>
      )}
    </section>
  );
}

function ErrorCard({ r }: { r: Extract<ConnectionMatchups, { ok: false }> }) {
  const msg =
    r.error.code === "auth_expired"
      ? "Login expired - reconnect in Settings."
      : r.error.code === "rate_limited"
        ? "Platform is rate limiting - will retry shortly."
        : r.error.message;
  return (
    <section className="card error">
      <strong>{r.label}</strong>
      <p className="muted">{msg}</p>
    </section>
  );
}

export function Matchups() {
  const [data, setData] = useState<MatchupsResponse | null>(null);
  const [players, setPlayers] = useState<Players>({});
  const [error, setError] = useState<string | null>(null);
  const [updated, setUpdated] = useState<Date | null>(null);

  const refresh = useCallback(async () => {
    try {
      setData(await api<MatchupsResponse>("/v1/matchups"));
      setUpdated(new Date());
      setError(null);
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 401
          ? "Add your access token in Settings."
          : "Couldn't load matchups.",
      );
    }
  }, []);

  useEffect(() => {
    void loadPlayers().then(setPlayers);
    void refresh();
    const id = setInterval(
      () => document.visibilityState === "visible" && void refresh(),
      REFRESH_MS,
    );
    const onVis = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [refresh]);

  if (error)
    return (
      <section className="card">
        <p className="muted">{error}</p>
      </section>
    );
  if (!data) return <p className="muted">Loading…</p>;
  if (data.results.length === 0) {
    return (
      <section className="card">
        <p className="muted">No leagues connected yet. Add one in Settings.</p>
      </section>
    );
  }
  return (
    <div className="stack">
      <div className="row muted small">
        <span>
          {updated
            ? `Updated ${updated.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
            : ""}
        </span>
        <button className="link" onClick={() => void refresh()}>
          Refresh
        </button>
      </div>
      {data.results.map((r) =>
        r.ok ? (
          r.matchups.length ? (
            r.matchups.map((m) => (
              <MatchupCard
                key={`${r.connectionId}-${m.league.leagueId}`}
                m={m}
                label={r.label}
                players={players}
              />
            ))
          ) : (
            <section key={r.connectionId} className="card">
              <p className="muted">{r.label}: no matchups this week.</p>
            </section>
          )
        ) : (
          <ErrorCard key={r.connectionId} r={r} />
        ),
      )}
    </div>
  );
}
