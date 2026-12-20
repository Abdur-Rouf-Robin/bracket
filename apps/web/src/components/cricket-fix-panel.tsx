'use client';

import { useEffect, useRef, useState } from 'react';
import type { CricketInningsView } from '@bracket/shared';
import type { CricketCopy } from '@/lib/cricket-copy';

type Person = { id: string; name: string; substitute?: boolean };

const field =
  'h-9 w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-2 text-sm text-[var(--color-ink)]';

const saveBtn =
  'h-9 shrink-0 rounded-lg bg-[var(--color-accent)] px-3 text-sm font-semibold text-[var(--color-accent-fg)] disabled:opacity-40';

type Props = {
  copy: CricketCopy;
  maxOvers: number;
  maxOversPerBowler: number;
  maxBowlersAtLimit: number;
  strikeRotationMode: 'AUTO' | 'MANUAL';
  innings: CricketInningsView[];
  squads: Array<{ id: string; name: string }>;
  rosterFor: (teamId: string) => Person[];
  extrasFor: (teamId: string) => Person[];
  onLimits: (body: {
    maxOvers: number;
    maxOversPerBowler: number;
    maxBowlersAtLimit: number;
  }) => Promise<unknown>;
  onCrease: (body: { strikerId: string; nonStrikerId?: string }) => Promise<unknown>;
  onRename: (body: { playerId: string; name: string }) => Promise<unknown>;
  onReassign: (body: {
    ballId: string;
    batsmanId: string;
    bowlerId: string;
    bowlerScope: 'ball' | 'over' | 'innings';
  }) => Promise<unknown>;
  onStrike: (mode: 'AUTO' | 'MANUAL') => Promise<unknown>;
  onSubstitute: (body: { fromId: string; toId: string; moveScore?: boolean }) => Promise<unknown>;
  onCollapse: () => void;
};

export function CricketFixPanel({
  copy,
  maxOvers,
  maxOversPerBowler,
  maxBowlersAtLimit,
  strikeRotationMode,
  innings,
  squads,
  rosterFor,
  extrasFor,
  onLimits,
  onCrease,
  onRename,
  onReassign,
  onStrike,
  onSubstitute,
  onCollapse,
}: Props) {
  const [pending, setPending] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [strike, setStrike] = useState(strikeRotationMode);
  const jobs = useRef<Record<string, () => Promise<unknown> | false | null>>({});
  const live = innings.find((inn) => inn.status === 'IN_PROGRESS') ?? innings.at(-1) ?? null;
  const [inningsId, setInningsId] = useState(live?.id ?? '');
  const current = innings.find((inn) => inn.id === inningsId) ?? live;
  const teams = squads.filter((team) => team.id);
  const [teamId, setTeamId] = useState(teams[0]?.id ?? '');
  const team = teams.find((item) => item.id === teamId) ?? teams[0] ?? null;
  const activeTeamId = team?.id ?? '';
  const battingThis = !!current && activeTeamId === current.battingTeamId;
  const bowlingThis = !!current && activeTeamId === current.bowlingTeamId;
  const teamPeople = current
    ? squadPeople(current, rosterFor, extrasFor).filter((player) =>
        battingThis ? player.side === 'bat' : bowlingThis ? player.side === 'bowl' : false,
      )
    : [];

  useEffect(() => {
    setStrike(strikeRotationMode);
  }, [strikeRotationMode]);

  useEffect(() => {
    jobs.current.strike = () => (strike === strikeRotationMode ? null : onStrike(strike));
  });

  async function saveAll() {
    setNote('');
    setPending('save');
    try {
      for (const job of Object.values(jobs.current)) {
        const task = job();
        if (task === false) return;
        if (task) await task;
      }
      onCollapse();
    } catch {
      // The scoreboard mutation shows the error.
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-3">
      <p className="text-xs text-[var(--color-muted)]">{copy.fixHint}</p>

      <section className="space-y-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">{copy.fixGeneral}</p>
        <div className="space-y-1">
          <p className="text-xs font-semibold">{copy.strikeRotation}</p>
          <div className="flex gap-2">
            {(['AUTO', 'MANUAL'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`h-9 rounded-lg px-3 text-sm font-semibold disabled:opacity-40 ${
                  strike === mode
                    ? 'bg-[var(--color-accent)] text-[var(--color-accent-fg)]'
                    : 'border border-[var(--color-line)] bg-[var(--color-paper)]'
                }`}
                disabled={pending != null}
                onClick={() => setStrike(mode)}
              >
                {mode === 'AUTO' ? copy.autoRules : copy.manual}
              </button>
            ))}
          </div>
        </div>

        <LimitFields
          key={`${maxOvers}-${maxOversPerBowler}-${maxBowlersAtLimit}`}
          copy={copy}
          maxOvers={maxOvers}
          maxOversPerBowler={maxOversPerBowler}
          maxBowlersAtLimit={maxBowlersAtLimit}
          jobs={jobs}
          onSave={(body) => onLimits(body)}
          onNote={setNote}
        />

        {current && innings.length > 1 && (
          <label className="block space-y-1">
            <span className="text-xs font-semibold">{copy.fixInnings}</span>
            <select
              className={field}
              value={current.id}
              onChange={(e) => setInningsId(e.target.value)}
            >
              {innings.map((inn) => (
                <option key={inn.id} value={inn.id}>
                  {inn.isSuperOver ? copy.superOver : `${copy.innings} ${inn.inningsNumber}`}
                  {' · '}
                  {inn.battingTeamName}
                </option>
              ))}
            </select>
          </label>
        )}
      </section>

      {team && (
        <section className="space-y-3 border-t border-[var(--color-line)] pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">{copy.team}</p>
          <div className="grid grid-cols-2 gap-2">
            {teams.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={item.id === activeTeamId}
                className={`h-9 rounded-lg px-3 text-sm font-semibold disabled:opacity-40 ${
                  item.id === activeTeamId
                    ? 'bg-[var(--color-accent)] text-[var(--color-accent-fg)]'
                    : 'border border-[var(--color-line)] bg-[var(--color-paper)]'
                }`}
                disabled={pending != null}
                onClick={() => setTeamId(item.id)}
              >
                {item.name || copy.team}
              </button>
            ))}
          </div>

          <NameFields
            copy={copy}
            teamId={activeTeamId}
            squads={squads}
            rosterFor={rosterFor}
            extrasFor={extrasFor}
            jobs={jobs}
            onRename={onRename}
          />

          {current?.status === 'IN_PROGRESS' && battingThis && (
            <CreaseFields
              key={`${current.id}:${current.strikerId ?? ''}:${current.nonStrikerId ?? ''}`}
              copy={copy}
              innings={current}
              batting={rosterFor(current.battingTeamId)}
              jobs={jobs}
              onSave={(body) => onCrease(body)}
              onNote={setNote}
            />
          )}

          {current && (battingThis || bowlingThis) && (
            <BallFields
              key={current.id}
              copy={copy}
              innings={current}
              role={battingThis ? 'bat' : 'bowl'}
              batting={rosterFor(current.battingTeamId)}
              bowling={rosterFor(current.bowlingTeamId)}
              jobs={jobs}
              onSave={(body) => onReassign(body)}
            />
          )}

          {current?.status === 'IN_PROGRESS' && teamPeople.length > 0 && (
            <SwapFields
              key={`${current.id}:${activeTeamId}:replace`}
              jobKey="replace"
              title={copy.fixExchange}
              hint={copy.fixExchangeHint}
              copy={copy}
              people={teamPeople}
              jobs={jobs}
              onSave={(body) => onSubstitute({ ...body, moveScore: true })}
              onNote={setNote}
            />
          )}

          {current?.status === 'IN_PROGRESS' && teamPeople.length > 0 && (
            <SwapFields
              key={`${current.id}:${activeTeamId}:exchange`}
              jobKey="exchange"
              title={copy.fixSub}
              hint={copy.fixSubHint}
              copy={copy}
              people={teamPeople}
              jobs={jobs}
              onSave={(body) => onSubstitute({ ...body, moveScore: false })}
              onNote={setNote}
            />
          )}
        </section>
      )}

      {note && <p className="text-xs text-red-700">{note}</p>}
      <button type="button" className={saveBtn} disabled={pending != null} onClick={() => void saveAll()}>
        {pending === 'save' ? '…' : copy.fixSave}
      </button>
    </div>
  );
}

type Job = () => Promise<unknown> | false | null;
type Jobs = { current: Record<string, Job> };
type Tagged = Person & { side: 'bat' | 'bowl'; extra: boolean };

function squadPeople(
  innings: CricketInningsView,
  rosterFor: (teamId: string) => Person[],
  extrasFor: (teamId: string) => Person[],
): Tagged[] {
  return [
    ...rosterFor(innings.battingTeamId).map((player) => ({ ...player, side: 'bat' as const, extra: false })),
    ...extrasFor(innings.battingTeamId).map((player) => ({ ...player, side: 'bat' as const, extra: true })),
    ...rosterFor(innings.bowlingTeamId).map((player) => ({ ...player, side: 'bowl' as const, extra: false })),
    ...extrasFor(innings.bowlingTeamId).map((player) => ({ ...player, side: 'bowl' as const, extra: true })),
  ];
}

function LimitFields({
  copy,
  maxOvers,
  maxOversPerBowler,
  maxBowlersAtLimit,
  jobs,
  onSave,
  onNote,
}: {
  copy: CricketCopy;
  maxOvers: number;
  maxOversPerBowler: number;
  maxBowlersAtLimit: number;
  jobs: Jobs;
  onSave: (body: {
    maxOvers: number;
    maxOversPerBowler: number;
    maxBowlersAtLimit: number;
  }) => Promise<unknown>;
  onNote: (note: string) => void;
}) {
  const [overs, setOvers] = useState(String(maxOvers));
  const [perBowler, setPerBowler] = useState(String(maxOversPerBowler));
  const [atLimit, setAtLimit] = useState(String(maxBowlersAtLimit));

  useEffect(() => {
    jobs.current.limits = () => {
      const nextOvers = Number(overs);
      const nextPer = Number(perBowler);
      const nextAt = Number(atLimit);
      const same = nextOvers === maxOvers && nextPer === maxOversPerBowler && nextAt === maxBowlersAtLimit;
      if (same) return null;
      if (!Number.isInteger(nextOvers) || nextOvers < 0 || nextOvers > 300) {
        onNote(copy.fixTotalOvers);
        return false;
      }
      if (!Number.isInteger(nextPer) || nextPer < 1 || nextPer > 999) {
        onNote(copy.maxOversBowler);
        return false;
      }
      if (!Number.isInteger(nextAt) || nextAt < 1 || nextAt > 30) {
        onNote(copy.bowlersAtMax);
        return false;
      }
      return onSave({
        maxOvers: nextOvers,
        maxOversPerBowler: nextPer,
        maxBowlersAtLimit: nextAt,
      });
    };
  });

  return (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="space-y-1">
          <span className="text-xs font-semibold">{copy.fixTotalOvers}</span>
          <input
            type="number"
            min={0}
            max={300}
            className={field}
            value={overs}
            onChange={(e) => setOvers(e.target.value)}
            aria-label={copy.fixTotalOvers}
          />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-semibold">{copy.maxOversBowler}</span>
          <input
            type="number"
            min={1}
            max={999}
            className={field}
            value={perBowler}
            onChange={(e) => setPerBowler(e.target.value)}
            aria-label={copy.maxOversBowler}
          />
        </label>
        <label className="space-y-1">
          <span className="text-xs font-semibold">{copy.bowlersAtMax}</span>
          <input
            type="number"
            min={1}
            max={30}
            className={field}
            value={atLimit}
            onChange={(e) => setAtLimit(e.target.value)}
            aria-label={copy.bowlersAtMax}
          />
        </label>
      </div>
      <p className="text-[11px] text-[var(--color-muted)]">{copy.fixUnlimited}</p>
    </div>
  );
}

function PersonOptions({ people, label }: { people: Tagged[]; label: string }) {
  if (people.length === 0) return null;
  return (
    <optgroup label={label}>
      {people.map((player) => (
        <option key={`${player.side}:${player.id}`} value={player.id}>{player.name}</option>
      ))}
    </optgroup>
  );
}

function SwapFields({
  jobKey,
  title,
  hint,
  copy,
  people,
  jobs,
  onSave,
  onNote,
}: {
  jobKey: string;
  title: string;
  hint: string;
  copy: CricketCopy;
  people: Tagged[];
  jobs: Jobs;
  onSave: (body: { fromId: string; toId: string }) => Promise<unknown>;
  onNote: (note: string) => void;
}) {
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const targets = people.filter((player) => player.id !== fromId);

  useEffect(() => {
    jobs.current[jobKey] = () => {
      if (!fromId || !toId) return null;
      if (fromId === toId) {
        onNote(title);
        return false;
      }
      return onSave({ fromId, toId });
    };
  });

  if (people.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold">{title}</p>
      <p className="text-xs text-[var(--color-muted)]">{hint}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-xs text-[var(--color-muted)]">{copy.player}</span>
          <select
            className={field}
            value={fromId}
            onChange={(e) => {
              setFromId(e.target.value);
              setToId('');
            }}
            aria-label={title}
          >
            <option value="">{copy.player}</option>
            <PersonOptions people={people.filter((player) => !player.extra)} label={copy.fixPlaying} />
            <PersonOptions people={people.filter((player) => player.extra)} label={copy.fixAdditional} />
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-xs text-[var(--color-muted)]">{copy.player}</span>
          <select
            className={field}
            value={toId}
            onChange={(e) => setToId(e.target.value)}
            aria-label={copy.player}
          >
            <option value="">{copy.player}</option>
            <PersonOptions people={targets.filter((player) => !player.extra)} label={copy.fixPlaying} />
            <PersonOptions people={targets.filter((player) => player.extra)} label={copy.fixAdditional} />
          </select>
        </label>
      </div>
    </div>
  );
}

function CreaseFields({
  copy,
  innings,
  batting,
  jobs,
  onSave,
  onNote,
}: {
  copy: CricketCopy;
  innings: CricketInningsView;
  batting: Person[];
  jobs: Jobs;
  onSave: (body: { strikerId: string; nonStrikerId?: string }) => Promise<unknown>;
  onNote: (note: string) => void;
}) {
  const out = new Set(innings.batting.filter((row) => row.isOut).map((row) => row.playerId));
  const [striker, setStriker] = useState(innings.strikerId ?? '');
  const [nonStriker, setNonStriker] = useState(innings.nonStrikerId ?? '');
  const options = (selected: string) =>
    batting.filter((player) => !out.has(player.id) || player.id === selected);

  useEffect(() => {
    jobs.current.crease = () => {
      const same = striker === (innings.strikerId ?? '') && nonStriker === (innings.nonStrikerId ?? '');
      if (same) return null;
      if (!striker || (nonStriker && striker === nonStriker)) {
        onNote(copy.fixCrease);
        return false;
      }
      return onSave({
        strikerId: striker,
        ...(nonStriker ? { nonStrikerId: nonStriker } : {}),
      });
    };
  });

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold">{copy.fixCrease}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-xs text-[var(--color-muted)]">{copy.fixStriker}</span>
          <select
            className={field}
            value={striker}
            onChange={(e) => setStriker(e.target.value)}
            aria-label={copy.fixStriker}
          >
            <option value="">{copy.fixStriker}</option>
            {options(striker).map((player) => (
              <option key={player.id} value={player.id}>
                {player.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-xs text-[var(--color-muted)]">{copy.fixNonStriker}</span>
          <select
            className={field}
            value={nonStriker}
            onChange={(e) => setNonStriker(e.target.value)}
            aria-label={copy.fixNonStriker}
          >
            <option value="">{copy.fixNonStriker}</option>
            {options(nonStriker).map((player) => (
              <option key={player.id} value={player.id}>
                {player.name}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}

function BallFields({
  copy,
  innings,
  role,
  batting,
  bowling,
  jobs,
  onSave,
}: {
  copy: CricketCopy;
  innings: CricketInningsView;
  role: 'bat' | 'bowl';
  batting: Person[];
  bowling: Person[];
  jobs: Jobs;
  onSave: (body: {
    ballId: string;
    batsmanId: string;
    bowlerId: string;
    bowlerScope: 'ball' | 'over' | 'innings';
  }) => Promise<unknown>;
}) {
  const newestFirst = [...innings.balls].reverse();
  const [ballId, setBallId] = useState(newestFirst[0]?.id ?? '');
  const ball = innings.balls.find((item) => item.id === ballId) ?? newestFirst[0];
  const [batsmanId, setBatsmanId] = useState(ball?.batsmanId ?? '');
  const [bowlerId, setBowlerId] = useState(ball?.bowlerId ?? '');
  const [scope, setScope] = useState<'ball' | 'over' | 'innings'>('ball');
  const [seenRole, setSeenRole] = useState(role);
  if (seenRole !== role) {
    setSeenRole(role);
    if (role !== 'bowl') setScope('ball');
  }

  function pick(id: string) {
    const next = innings.balls.find((item) => item.id === id);
    setBallId(id);
    setBatsmanId(next?.batsmanId ?? '');
    setBowlerId(next?.bowlerId ?? '');
    setScope('ball');
  }

  useEffect(() => {
    jobs.current.ball = () => {
      if (!ball) return null;
      const same = batsmanId === ball.batsmanId && bowlerId === ball.bowlerId && scope === 'ball';
      if (same) return null;
      if (!batsmanId || !bowlerId) return null;
      return onSave({
        ballId: ball.id,
        batsmanId,
        bowlerId,
        bowlerScope: scope,
      });
    };
  });

  if (!ball) {
    return <p className="text-xs text-[var(--color-muted)]">{copy.fixNoBalls}</p>;
  }

  const batsmen = withPerson(batting, ball.batsmanId, ball.batsmanName);
  const bowlers = withPerson(bowling, ball.bowlerId, ball.bowlerName);

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold">{copy.fixBall}</p>
      <label className="block space-y-1">
        <span className="text-xs text-[var(--color-muted)]">{copy.fixPickBall}</span>
        <select
          className={field}
          value={ball.id}
          onChange={(e) => pick(e.target.value)}
          aria-label={copy.fixPickBall}
        >
          {newestFirst.map((item) => (
            <option key={item.id} value={item.id}>
              {item.overNumber - 1}.{item.ballInOver} {item.display} · {item.batsmanName} / {item.bowlerName}
            </option>
          ))}
        </select>
      </label>
      {role === 'bat' ? (
        <label className="block space-y-1">
          <span className="text-xs text-[var(--color-muted)]">{copy.fixBatsman}</span>
          <select
            className={field}
            value={batsmanId}
            onChange={(e) => setBatsmanId(e.target.value)}
            aria-label={copy.fixBatsman}
          >
            {batsmen.map((player) => (
              <option key={player.id} value={player.id}>
                {player.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <>
          <label className="block space-y-1">
            <span className="text-xs text-[var(--color-muted)]">{copy.fixBowler}</span>
            <select
              className={field}
              value={bowlerId}
              onChange={(e) => setBowlerId(e.target.value)}
              aria-label={copy.fixBowler}
            >
              {bowlers.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[var(--color-muted)]">{copy.fixBowlerScope}</span>
            <select
              className={field}
              value={scope}
              onChange={(e) => setScope(e.target.value as 'ball' | 'over' | 'innings')}
              aria-label={copy.fixBowlerScope}
            >
              <option value="ball">{copy.fixScopeBall}</option>
              <option value="over">{copy.fixScopeOver}</option>
              <option value="innings">{copy.fixScopeInnings}</option>
            </select>
          </label>
        </>
      )}
    </div>
  );
}

function NameFields({
  copy,
  teamId,
  squads,
  rosterFor,
  extrasFor,
  jobs,
  onRename,
}: {
  copy: CricketCopy;
  teamId: string;
  squads: Array<{ id: string; name: string }>;
  rosterFor: (teamId: string) => Person[];
  extrasFor: (teamId: string) => Person[];
  jobs: Jobs;
  onRename: (body: { playerId: string; name: string }) => Promise<unknown>;
}) {
  const teams = squads.filter(
    (team) => team.id && (rosterFor(team.id).length > 0 || extrasFor(team.id).length > 0),
  );
  const playing = rosterFor(teamId);
  const extras = extrasFor(teamId);
  const people = [...playing, ...extras];
  const [playerId, setPlayerId] = useState(people[0]?.id ?? '');
  const [seenTeam, setSeenTeam] = useState(teamId);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  if (seenTeam !== teamId) {
    setSeenTeam(teamId);
    setPlayerId(people[0]?.id ?? '');
  }
  const selected = people.find((player) => player.id === playerId) ?? people[0] ?? null;
  const shown = selected ? (drafts[selected.id] ?? selected.name) : '';

  useEffect(() => {
    for (const key of Object.keys(jobs.current)) {
      if (key.startsWith('name:')) delete jobs.current[key];
    }
    for (const team of teams) {
      for (const player of [...rosterFor(team.id), ...extrasFor(team.id)]) {
        const raw = drafts[player.id];
        if (raw == null) continue;
        const trimmed = raw.trim().replace(/\s+/g, ' ');
        jobs.current[`name:${player.id}`] = () => {
          if (!trimmed || trimmed === player.name) return null;
          return onRename({ playerId: player.id, name: trimmed });
        };
      }
    }
  });

  if (teams.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold">{copy.fixNames}</p>
      <label className="block space-y-1">
        <span className="text-xs text-[var(--color-muted)]">{copy.player}</span>
        <select
          className={field}
          value={selected?.id ?? ''}
          onChange={(e) => setPlayerId(e.target.value)}
          aria-label={copy.player}
        >
          {playing.length > 0 && (
            <optgroup label={copy.fixPlaying}>
              {playing.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.name}
                </option>
              ))}
            </optgroup>
          )}
          {extras.length > 0 && (
            <optgroup label={copy.fixAdditional}>
              {extras.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>
      {selected && (
        <input
          className={field}
          value={shown}
          maxLength={80}
          aria-label={selected.name}
          onChange={(e) => setDrafts((prev) => ({ ...prev, [selected.id]: e.target.value }))}
        />
      )}
    </div>
  );
}

function withPerson(players: Person[], id: string, name: string) {
  if (players.some((player) => player.id === id)) return players;
  return [{ id, name }, ...players];
}
