'use client';

import { useState } from 'react';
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
  rosterFor: (teamId: string) => Person[];
  extrasFor: (teamId: string) => Person[];
  onLimits: (body: {
    maxOvers: number;
    maxOversPerBowler: number;
    maxBowlersAtLimit: number;
  }) => Promise<unknown>;
  onCrease: (body: { strikerId: string; nonStrikerId?: string }) => Promise<unknown>;
  onRename: (body: { playerId: string; name: string }) => Promise<unknown>;
  onReplace: (body: { fromId: string; toId: string }) => Promise<unknown>;
  onReassign: (body: {
    ballId: string;
    batsmanId: string;
    bowlerId: string;
    bowlerScope: 'ball' | 'over' | 'innings';
  }) => Promise<unknown>;
  onStrike: (mode: 'AUTO' | 'MANUAL') => Promise<unknown>;
  onSubstitute: (body: { fromId: string; toId: string }) => Promise<unknown>;
};

export function CricketFixPanel({
  copy,
  maxOvers,
  maxOversPerBowler,
  maxBowlersAtLimit,
  strikeRotationMode,
  innings,
  rosterFor,
  extrasFor,
  onLimits,
  onCrease,
  onRename,
  onReplace,
  onReassign,
  onStrike,
  onSubstitute,
}: Props) {
  const [pending, setPending] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const live = innings.find((inn) => inn.status === 'IN_PROGRESS') ?? innings.at(-1) ?? null;
  const [inningsId, setInningsId] = useState(live?.id ?? '');
  const current = innings.find((inn) => inn.id === inningsId) ?? live;

  async function run(key: string, task: () => Promise<unknown>) {
    setNote('');
    setPending(key);
    try {
      await task();
    } catch {
      // The scoreboard mutation shows the error.
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] p-3">
      <p className="text-xs text-[var(--color-muted)]">{copy.fixHint}</p>

      <div className="space-y-1">
        <p className="text-xs font-semibold">{copy.strikeRotation}</p>
        <div className="flex gap-2">
          {(['AUTO', 'MANUAL'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`h-9 rounded-lg px-3 text-sm font-semibold disabled:opacity-40 ${
                strikeRotationMode === mode
                  ? 'bg-[var(--color-accent)] text-[var(--color-accent-fg)]'
                  : 'border border-[var(--color-line)] bg-[var(--color-paper)]'
              }`}
              disabled={pending != null || strikeRotationMode === mode}
              onClick={() => run('strike', () => onStrike(mode))}
            >
              {pending === 'strike' && strikeRotationMode !== mode
                ? '…'
                : mode === 'AUTO'
                  ? copy.autoRules
                  : copy.manual}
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
        busy={pending === 'limits'}
        disabled={pending != null}
        onSave={(body) => run('limits', () => onLimits(body))}
        onNote={setNote}
      />

      {current && (
        <div className="space-y-3">
          {innings.length > 1 && (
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

          {current.status === 'IN_PROGRESS' && (
            <CreaseFields
              key={`${current.id}:${current.strikerId ?? ''}:${current.nonStrikerId ?? ''}`}
              copy={copy}
              innings={current}
              batting={rosterFor(current.battingTeamId)}
              busy={pending === 'crease'}
              disabled={pending != null}
              onSave={(body) => run('crease', () => onCrease(body))}
              onNote={setNote}
            />
          )}

          <BallFields
            key={current.id}
            copy={copy}
            innings={current}
            batting={rosterFor(current.battingTeamId)}
            bowling={rosterFor(current.bowlingTeamId)}
            busy={pending === 'ball'}
            disabled={pending != null}
            onSave={(body) => run('ball', () => onReassign(body))}
          />
        </div>
      )}

      {current?.status === 'IN_PROGRESS' &&
        (extrasFor(current.battingTeamId).length > 0 || extrasFor(current.bowlingTeamId).length > 0) && (
        <SubFields
          key={`${current.id}:sub`}
          copy={copy}
          playing={[...rosterFor(current.battingTeamId), ...rosterFor(current.bowlingTeamId)]}
          battingIds={rosterFor(current.battingTeamId).map((player) => player.id)}
          battingExtras={extrasFor(current.battingTeamId)}
          bowlingExtras={extrasFor(current.bowlingTeamId)}
          busy={pending === 'sub'}
          disabled={pending != null}
          onSave={(body) => run('sub', () => onSubstitute(body))}
          onNote={setNote}
        />
      )}

      {current?.status === 'IN_PROGRESS' && (
        <ExchangeFields
          key={`${current.id}:${current.batting.map((row) => row.playerId).join()}`}
          copy={copy}
          innings={current}
          squad={rosterFor(current.battingTeamId)}
          busy={pending === 'replace'}
          disabled={pending != null}
          onSave={(body) => run('replace', () => onReplace(body))}
          onNote={setNote}
        />
      )}

      <div className="space-y-2">
        <p className="text-xs font-semibold">{copy.fixNames}</p>
        {(current
          ? rosterFor(current.battingTeamId).filter(
              (player) =>
                player.id === current.strikerId || player.id === current.nonStrikerId,
            )
          : []
        ).map((player) => (
          <NameRow
            key={`${player.id}:${player.name}`}
            player={player}
            save={copy.fixSave}
            busy={pending === player.id}
            disabled={pending != null}
            onSave={(name) => run(player.id, () => onRename({ playerId: player.id, name }))}
          />
        ))}
      </div>

      {note && <p className="text-xs text-red-700">{note}</p>}
    </div>
  );
}

function LimitFields({
  copy,
  maxOvers,
  maxOversPerBowler,
  maxBowlersAtLimit,
  busy,
  disabled,
  onSave,
  onNote,
}: {
  copy: CricketCopy;
  maxOvers: number;
  maxOversPerBowler: number;
  maxBowlersAtLimit: number;
  busy: boolean;
  disabled: boolean;
  onSave: (body: {
    maxOvers: number;
    maxOversPerBowler: number;
    maxBowlersAtLimit: number;
  }) => void;
  onNote: (note: string) => void;
}) {
  const [overs, setOvers] = useState(String(maxOvers));
  const [perBowler, setPerBowler] = useState(String(maxOversPerBowler));
  const [atLimit, setAtLimit] = useState(String(maxBowlersAtLimit));

  function save() {
    const nextOvers = Number(overs);
    const nextPer = Number(perBowler);
    const nextAt = Number(atLimit);
    if (!Number.isInteger(nextOvers) || nextOvers < 0 || nextOvers > 300) {
      onNote(copy.fixTotalOvers);
      return;
    }
    if (!Number.isInteger(nextPer) || nextPer < 1 || nextPer > 999) {
      onNote(copy.maxOversBowler);
      return;
    }
    if (!Number.isInteger(nextAt) || nextAt < 1 || nextAt > 30) {
      onNote(copy.bowlersAtMax);
      return;
    }
    onNote('');
    onSave({
      maxOvers: nextOvers,
      maxOversPerBowler: nextPer,
      maxBowlersAtLimit: nextAt,
    });
  }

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
      <button type="button" className={saveBtn} disabled={disabled} onClick={save}>
        {busy ? '…' : copy.fixSave}
      </button>
    </div>
  );
}

function SubFields({
  copy,
  playing,
  battingIds,
  battingExtras,
  bowlingExtras,
  busy,
  disabled,
  onSave,
  onNote,
}: {
  copy: CricketCopy;
  playing: Person[];
  battingIds: string[];
  battingExtras: Person[];
  bowlingExtras: Person[];
  busy: boolean;
  disabled: boolean;
  onSave: (body: { fromId: string; toId: string }) => void;
  onNote: (note: string) => void;
}) {
  const [fromId, setFromId] = useState(playing[0]?.id ?? '');
  const extras = battingIds.includes(fromId) ? battingExtras : bowlingExtras;
  const [toId, setToId] = useState('');

  function save() {
    if (!fromId || !toId || fromId === toId) {
      onNote(copy.fixSub);
      return;
    }
    onNote('');
    onSave({ fromId, toId });
  }

  if (playing.length === 0 || (battingExtras.length === 0 && bowlingExtras.length === 0)) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold">{copy.fixSub}</p>
      <p className="text-xs text-[var(--color-muted)]">{copy.fixSubHint}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-xs text-[var(--color-muted)]">{copy.fixPlaying}</span>
          <select
            className={field}
            value={fromId}
            onChange={(e) => {
              setFromId(e.target.value);
              setToId('');
            }}
            aria-label={copy.fixPlaying}
          >
            {playing.map((player) => (
              <option key={player.id} value={player.id}>{player.name}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-xs text-[var(--color-muted)]">{copy.fixAdditional}</span>
          <select
            className={field}
            value={toId}
            onChange={(e) => setToId(e.target.value)}
            aria-label={copy.fixAdditional}
          >
            <option value="">{copy.fixAdditional}</option>
            {extras.map((player) => (
              <option key={player.id} value={player.id}>{player.name}</option>
            ))}
          </select>
        </label>
      </div>
      <button type="button" className={saveBtn} disabled={disabled || !toId} onClick={save}>
        {busy ? '…' : copy.fixSave}
      </button>
    </div>
  );
}

function ExchangeFields({
  copy,
  innings,
  squad,
  busy,
  disabled,
  onSave,
  onNote,
}: {
  copy: CricketCopy;
  innings: CricketInningsView;
  squad: Person[];
  busy: boolean;
  disabled: boolean;
  onSave: (body: { fromId: string; toId: string }) => void;
  onNote: (note: string) => void;
}) {
  const onCard = innings.batting.filter((row) => !row.isOut);
  const [fromId, setFromId] = useState(onCard[0]?.playerId ?? '');
  const [toId, setToId] = useState('');
  const replacements = squad.filter((player) => player.id !== fromId);

  function save() {
    if (!fromId || !toId || fromId === toId) {
      onNote(copy.fixExchange);
      return;
    }
    onNote('');
    onSave({ fromId, toId });
  }

  if (onCard.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold">{copy.fixExchange}</p>
      <p className="text-xs text-[var(--color-muted)]">{copy.fixExchangeHint}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-xs text-[var(--color-muted)]">{copy.fixOnCard}</span>
          <select
            className={field}
            value={fromId}
            onChange={(e) => setFromId(e.target.value)}
            aria-label={copy.fixOnCard}
          >
            {onCard.map((row) => (
              <option key={row.playerId} value={row.playerId}>
                {row.playerName}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-xs text-[var(--color-muted)]">{copy.fixReplaceWith}</span>
          <select
            className={field}
            value={toId}
            onChange={(e) => setToId(e.target.value)}
            aria-label={copy.fixReplaceWith}
          >
            <option value="">{copy.fixReplaceWith}</option>
            {replacements.map((player) => (
              <option key={player.id} value={player.id}>
                {player.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button type="button" className={saveBtn} disabled={disabled || !toId} onClick={save}>
        {busy ? '…' : copy.fixSave}
      </button>
    </div>
  );
}

function CreaseFields({
  copy,
  innings,
  batting,
  busy,
  disabled,
  onSave,
  onNote,
}: {
  copy: CricketCopy;
  innings: CricketInningsView;
  batting: Person[];
  busy: boolean;
  disabled: boolean;
  onSave: (body: { strikerId: string; nonStrikerId?: string }) => void;
  onNote: (note: string) => void;
}) {
  const out = new Set(innings.batting.filter((row) => row.isOut).map((row) => row.playerId));
  const [striker, setStriker] = useState(innings.strikerId ?? '');
  const [nonStriker, setNonStriker] = useState(innings.nonStrikerId ?? '');
  const options = (selected: string) =>
    batting.filter((player) => !out.has(player.id) || player.id === selected);

  function save() {
    if (!striker || (nonStriker && striker === nonStriker)) {
      onNote(copy.fixCrease);
      return;
    }
    onNote('');
    onSave({
      strikerId: striker,
      ...(nonStriker ? { nonStrikerId: nonStriker } : {}),
    });
  }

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
      <button type="button" className={saveBtn} disabled={disabled} onClick={save}>
        {busy ? '…' : copy.fixSave}
      </button>
    </div>
  );
}

function BallFields({
  copy,
  innings,
  batting,
  bowling,
  busy,
  disabled,
  onSave,
}: {
  copy: CricketCopy;
  innings: CricketInningsView;
  batting: Person[];
  bowling: Person[];
  busy: boolean;
  disabled: boolean;
  onSave: (body: {
    ballId: string;
    batsmanId: string;
    bowlerId: string;
    bowlerScope: 'ball' | 'over' | 'innings';
  }) => void;
}) {
  const newestFirst = [...innings.balls].reverse();
  const [ballId, setBallId] = useState(newestFirst[0]?.id ?? '');
  const ball = innings.balls.find((item) => item.id === ballId) ?? newestFirst[0];
  const [batsmanId, setBatsmanId] = useState(ball?.batsmanId ?? '');
  const [bowlerId, setBowlerId] = useState(ball?.bowlerId ?? '');
  const [scope, setScope] = useState<'ball' | 'over' | 'innings'>('ball');

  function pick(id: string) {
    const next = innings.balls.find((item) => item.id === id);
    setBallId(id);
    setBatsmanId(next?.batsmanId ?? '');
    setBowlerId(next?.bowlerId ?? '');
    setScope('ball');
  }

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
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="space-y-1">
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
        <label className="space-y-1">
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
      </div>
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
      <button
        type="button"
        className={saveBtn}
        disabled={disabled || (!batsmanId && !bowlerId)}
        onClick={() =>
          onSave({
            ballId: ball.id,
            batsmanId,
            bowlerId,
            bowlerScope: scope,
          })
        }
      >
        {busy ? '…' : copy.fixSave}
      </button>
    </div>
  );
}

function NameRow({
  player,
  save,
  busy,
  disabled,
  onSave,
}: {
  player: Person;
  save: string;
  busy: boolean;
  disabled: boolean;
  onSave: (name: string) => void;
}) {
  const [name, setName] = useState(player.name);
  const trimmed = name.trim().replace(/\s+/g, ' ');
  return (
    <div className="flex gap-1.5">
      <input
        className={field}
        value={name}
        maxLength={80}
        aria-label={player.name}
        onChange={(e) => setName(e.target.value)}
      />
      <button
        type="button"
        className={saveBtn}
        disabled={disabled || !trimmed || trimmed === player.name}
        onClick={() => onSave(trimmed)}
      >
        {busy ? '…' : save}
      </button>
    </div>
  );
}

function withPerson(players: Person[], id: string, name: string) {
  if (players.some((player) => player.id === id)) return players;
  return [{ id, name }, ...players];
}
