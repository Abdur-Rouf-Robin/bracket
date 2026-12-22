'use client';

import Link from 'next/link';
import { Check } from 'lucide-react';
import type { ColDef, ICellRendererParams } from 'ag-grid-community';
import { Button } from '@/components/ui/button';
import { AppGrid } from '@/components/ui/app-grid';
import { FEATURE_SECTIONS, type FeatureValue } from '@/lib/plans';

function Cell({ value }: { value: FeatureValue }) {
  if (value === true) {
    return (
      <span className="inline-flex size-6 items-center justify-center rounded-full bg-[var(--color-ok)]/15 text-[var(--color-ok)]">
        <Check className="size-3.5" strokeWidth={3} aria-label="Included" />
      </span>
    );
  }
  return <span className="text-xs font-semibold">{value}</span>;
}

type FeatureGridRow = {
  id: string;
  section: string;
  label: string;
  hint?: string;
  included: FeatureValue;
};

export function FeatureTable({
  compact = false,
  sections = FEATURE_SECTIONS,
}: {
  compact?: boolean;
  sections?: typeof FEATURE_SECTIONS;
}) {
  const rows: FeatureGridRow[] = sections.flatMap((section) =>
    section.rows.map((row) => ({
      id: `${section.id}-${row.label}`,
      section: section.title,
      label: row.label,
      hint: row.hint,
      included: row.included,
    })),
  );

  const columns: ColDef<FeatureGridRow>[] = [
    { headerName: 'Section', field: 'section', minWidth: 140, pinned: 'left' },
    {
      headerName: 'Feature',
      minWidth: 220,
      flex: 1,
      pinned: 'left',
      cellRenderer: (params: ICellRendererParams<FeatureGridRow>) => {
        const row = params.data;
        if (!row) return null;
        return (
          <span>
            <span className="font-medium">{row.label}</span>
            {row.hint && <span className="mt-0.5 block text-xs text-[var(--color-muted)]">{row.hint}</span>}
          </span>
        );
      },
    },
    {
      headerName: 'Features',
      minWidth: 140,
      cellRenderer: (params: ICellRendererParams<FeatureGridRow>) =>
        params.data ? <Cell value={params.data.included} /> : null,
    },
  ];

  return (
    <div className="space-y-3">
      {!compact && (
        <div className="flex justify-end">
          <Button size="sm" variant="secondary" asChild>
            <Link href="/register">Start free</Link>
          </Button>
        </div>
      )}
      <AppGrid rows={rows} columns={columns} getRowId={(row) => row.id} rowHeight={52} />
    </div>
  );
}
