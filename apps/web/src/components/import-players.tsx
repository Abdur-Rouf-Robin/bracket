'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Select, type SelectGroup } from '@/components/ui/select';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { selectedPlayersLabel, useBoardCopy } from '@/lib/board-copy';

type ImportName = { name: string; profile: boolean };
type TournamentRow = { id: string; name: string; _count?: { teams: number } };

export function ImportPlayers({
  events,
  currentId,
  loadNames,
  onImport,
  pending,
}: {
  events: Array<{ id: string; name: string; playerCount?: number }>;
  currentId?: string;
  loadNames: (eventId: string) => Promise<string[]>;
  onImport: (sourceEventId: string, names: string[]) => void;
  pending?: boolean;
}) {
  const copy = useBoardCopy();
  const { token } = useAuth();
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [playersOpen, setPlayersOpen] = useState(false);
  const others = events.filter((event) => event.id !== currentId);

  const tournaments = useQuery({
    queryKey: ['import-tournaments'],
    queryFn: () => api<TournamentRow[]>('/tournaments/mine', { token }),
    enabled: open && !!token,
  });

  const names = useQuery({
    queryKey: ['import-names', source],
    enabled: open && !!source && !!token,
    queryFn: async (): Promise<ImportName[]> => {
      if (source.startsWith('event:')) {
        const list = await loadNames(source.slice('event:'.length));
        const unique = [...new Set(list.map((name) => name.trim()).filter(Boolean))];
        return unique.map((name) => ({ name, profile: false }));
      }
      const result = await api<{ players: ImportName[] }>(
        `/tournaments/${source.slice('tournament:'.length)}/import-players`,
        { token },
      );
      return result.players ?? [];
    },
  });

  const groups: SelectGroup[] = [];
  if (others.length) {
    groups.push({
      label: copy.eventsGroup,
      options: others.map((event) => ({
        value: `event:${event.id}`,
        label: event.playerCount ? `${event.name} (${event.playerCount})` : event.name,
      })),
    });
  }
  const tournamentRows = tournaments.data ?? [];
  if (tournamentRows.length) {
    groups.push({
      label: copy.tournamentsGroup,
      options: tournamentRows.map((row) => ({
        value: `tournament:${row.id}`,
        label: row._count?.teams ? `${row.name} (${row._count.teams})` : row.name,
      })),
    });
  }

  const ready = !token || !tournaments.isLoading;
  const showEmpty = open && ready && groups.length === 0;

  function toggle(name: string) {
    setPicked((current) => (current.includes(name) ? current.filter((item) => item !== name) : [...current, name]));
  }

  return (
    <div>
      <Button type="button" variant="secondary" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {copy.importPlayers}
      </Button>
      {open && (
        <div className="mt-3 max-w-sm space-y-2">
          {showEmpty ? (
            <p className="text-sm text-[var(--color-muted)]">{copy.nothingToImport}</p>
          ) : (
            <Select
              value={source}
              placeholder={copy.chooseSource}
              groups={groups}
              onChange={(value) => {
                setSource(value);
                setPicked([]);
                setPlayersOpen(!!value);
              }}
            />
          )}
          {source && (
            <PlayerMenu
              open={playersOpen}
              onOpenChange={setPlayersOpen}
              loading={names.isLoading}
              names={names.data ?? []}
              picked={picked}
              emptyLabel={copy.noNamedPlayers}
              loadingLabel={copy.loadingPlayers}
              profileLabel={copy.fromProfile}
              buttonLabel={selectedPlayersLabel(copy, picked)}
              onToggle={toggle}
            />
          )}
          <Button
            type="button"
            disabled={pending || picked.length === 0}
            onClick={() => {
              const sourceEventId = source.startsWith('event:') ? source.slice('event:'.length) : '';
              onImport(sourceEventId, picked);
              setPicked([]);
            }}
          >
            {copy.importBtn}
          </Button>
        </div>
      )}
    </div>
  );
}

function PlayerMenu({
  open,
  onOpenChange,
  loading,
  names,
  picked,
  emptyLabel,
  loadingLabel,
  profileLabel,
  buttonLabel,
  onToggle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading: boolean;
  names: ImportName[];
  picked: string[];
  emptyLabel: string;
  loadingLabel: string;
  profileLabel: string;
  buttonLabel: string;
  onToggle: (name: string) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) onOpenChange(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onOpenChange(false);
    }
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className="field-select flex w-full items-center justify-between gap-2 text-left"
      >
        <span className={picked.length ? 'text-[var(--color-ink)]' : 'text-[var(--color-muted)]'}>{buttonLabel}</span>
        <span className="text-[10px] text-[var(--color-muted)]">▼</span>
      </button>
      {open && (
        <div role="listbox" className="dropdown-panel max-h-64 overflow-y-auto">
          {loading && <p className="dropdown-item text-[var(--color-muted)]">{loadingLabel}</p>}
          {!loading && names.length === 0 && <p className="dropdown-item text-[var(--color-muted)]">{emptyLabel}</p>}
          {names.map((row) => (
            <label key={`${row.name}-${row.profile ? 'p' : 'n'}`} className="dropdown-item flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={picked.includes(row.name)}
                onChange={() => onToggle(row.name)}
              />
              <span>{row.name}</span>
              {row.profile && <span className="text-xs text-[var(--color-muted)]">{profileLabel}</span>}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
