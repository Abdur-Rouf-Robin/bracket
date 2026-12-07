'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Users } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function dayTotal(perPerson: number, playerCount: number) {
  return Math.round(perPerson * playerCount * 100) / 100;
}

export function DayPlayers({ players }: { players: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  function toggle() {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (rect) {
      const width = 224;
      setPos({
        top: rect.bottom + 6,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
      });
    }
    setOpen((value) => !value);
  }

  useEffect(() => {
    if (!open) return;
    function onDoc(event: MouseEvent) {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    }
    function close(event: Event) {
      if (panelRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const label = players.length === 1 ? '1 player' : `${players.length} players`;

  return (
    <>
      <Button
        ref={buttonRef}
        type="button"
        variant="secondary"
        size="sm"
        aria-expanded={open}
        aria-label={`Show players, ${label}`}
        onClick={toggle}
      >
        <Users />
        Names
      </Button>
      {open &&
        createPortal(
          <div
            ref={panelRef}
            className="fixed z-[80] max-h-64 w-56 overflow-y-auto rounded-lg border border-[var(--color-line)] bg-[var(--color-dropdown)] p-1.5 shadow-[var(--shadow-pop)]"
            style={{ top: pos.top, left: pos.left }}
          >
            <p className="px-2 py-1.5 text-xs font-semibold text-[var(--color-muted)]">{label}</p>
            <ul>
              {players.map((player) => (
                <li key={player.id} className="rounded-md px-2 py-1.5 text-sm">
                  {player.name}
                </li>
              ))}
            </ul>
          </div>,
          document.body,
        )}
    </>
  );
}
