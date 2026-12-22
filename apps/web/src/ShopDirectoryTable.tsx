import { useId, useMemo, useState, type ReactNode } from 'react';
import * as Popover from '@animate-ui/react/primitives/radix-ui/popover';
import { AppIcon } from './AppIcon';
import { Button } from './animated-ui';
import { defaults as tableDefaults, selectShops, ShopTableOptionsPanel } from './ShopTableOptions';
import type { Shop } from './api';
import { DataTable } from './workspace-ui';
import { WorkspaceSelect } from './WorkspaceSelect';
import './shop-directory.css';

const shopStatusVariants: Record<string, string> = {
  ACTIVE: 'badge-active',
  SUSPENDED: 'badge-suspended',
  DRAFT: 'badge-draft',
};

export function ShopStatusBadge({ status }: { status: Shop['status'] }) {
  const variant = Object.hasOwn(shopStatusVariants, status) ? shopStatusVariants[status] : 'badge-gray';
  return <span className={`badge ${variant}`}>{status.slice(0, 1) + status.slice(1).toLowerCase()}</span>;
}

export function ShopDirectoryTable({ title, shops, children }: {
  title: string;
  shops: Shop[];
  children: (visibleShops: Shop[]) => ReactNode;
}) {
  const titleId = useId();
  const [tableOptions, setTableOptions] = useState(tableDefaults);
  const [tableDraft, setTableDraft] = useState(tableDefaults);
  const [showTableOptions, setShowTableOptions] = useState(false);
  const [requestedPage, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const filteredShops = useMemo(() => selectShops(shops, tableOptions), [shops, tableOptions]);
  const pageCount = Math.max(1, Math.ceil(filteredShops.length / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const firstRow = (page - 1) * pageSize;
  const visibleShops = filteredShops.slice(firstRow, firstRow + pageSize);

  return (
    <>
      <div className="panelHead">
        <h2 className="panelTitle"><AppIcon name="shopping-bag" size={18} /> {title}</h2>
        <Popover.Root open={showTableOptions} onOpenChange={open => {
          if (open) setTableDraft(tableOptions);
          setShowTableOptions(open);
        }}>
          <Popover.Trigger asChild>
            <Button type="button" className="platformToolButton shopTableOptionsTrigger">
              <AppIcon name="sliders-horizontal" /> Table options
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content className="shopTableOptionsDropdown" aria-labelledby={titleId}
              align="end" sideOffset={8} collisionPadding={12}>
              <header className="shopTableOptionsHeader">
                <h3 id={titleId}>Table options</h3>
                <Popover.Close asChild>
                  <Button type="button" className="btn-icon" aria-label="Close table options"><AppIcon name="x" /></Button>
                </Popover.Close>
              </header>
              <ShopTableOptionsPanel draft={tableDraft} onChange={setTableDraft}
                onApply={() => { setTableOptions(tableDraft); setPage(1); setShowTableOptions(false); }} />
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
      <DataTable footer={<>
          <span aria-live="polite">{filteredShops.length ? firstRow + 1 : 0}–{firstRow + visibleShops.length} of {filteredShops.length}</span>
          <div className="shopTablePagination">
            <label>Rows per page
              <WorkspaceSelect value={pageSize} onValueChange={value => { setPageSize(Number(value)); setPage(1); }}>
                {[10, 25, 50, 100].map(size => <option key={size} value={size}>{size}</option>)}
              </WorkspaceSelect>
            </label>
            <Button type="button" className="btn-icon" aria-label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}><AppIcon name="chevron-left" /></Button>
            <span>Page {page} of {pageCount}</span>
            <Button type="button" className="btn-icon" aria-label="Next page" disabled={page === pageCount} onClick={() => setPage(page + 1)}><AppIcon name="chevron-right" /></Button>
          </div>
      </>}>
        {children(visibleShops)}
      </DataTable>
    </>
  );
}
