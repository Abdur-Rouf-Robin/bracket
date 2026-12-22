'use client';

import { AppGrid } from '@/components/ui/app-grid';

export function ApiDocsErrorsGrid({
  rows,
}: {
  rows: { code: string; when: string }[];
}) {
  return (
    <AppGrid
      className="mt-4"
      rows={rows}
      getRowId={(row) => row.code}
      columns={[
        { headerName: 'Code', field: 'code', minWidth: 180, pinned: 'left' },
        { headerName: 'When', field: 'when', minWidth: 260, flex: 1 },
      ]}
    />
  );
}
