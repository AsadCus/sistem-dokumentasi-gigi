import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { type Paginated, type TableFilters } from '@/types';
import { router } from '@inertiajs/react';
import { type ColumnDef, flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, LoaderCircle, Search, SlidersHorizontal } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';

const PER_PAGE_OPTIONS = [10, 25, 50, 100];

type QueryChanges = Partial<TableFilters> & { page?: number };

/**
 * Returns a function that reloads the current page with new table parameters.
 * Changing anything but the page sends the user back to page 1.
 */
export function useTableQuery(url: string, filters: TableFilters) {
    const [loading, setLoading] = useState(false);

    const update = useCallback(
        (changes: QueryChanges) => {
            const params: Record<string, string | number> = {};

            Object.entries({ ...filters, ...changes }).forEach(([key, value]) => {
                if (value !== null && value !== undefined && value !== '') {
                    params[key] = value as string | number;
                }
            });

            router.get(url, params, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                onStart: () => setLoading(true),
                onFinish: () => setLoading(false),
            });
        },
        [url, filters],
    );

    return { update, loading };
}

interface DataTableProps<T> {
    columns: ColumnDef<T, unknown>[];
    data: Paginated<T>;
    filters: TableFilters;
    url: string;
    searchPlaceholder?: string;
    /** Extra filter controls; receive the query updater. */
    toolbar?: (update: (changes: QueryChanges) => void) => ReactNode;
    /** Buttons shown on the right of the toolbar. */
    actions?: ReactNode;
    emptyMessage?: string;
    /** Shown instead of `emptyMessage` when there is no data at all (no search or filters active). */
    emptyState?: ReactNode;
    onRowClick?: (row: T) => void;
    /** Extra classes per row, e.g. to highlight the selected one. */
    rowClassName?: (row: T) => string | undefined;
    /** Renders the rows another way (e.g. a gallery) instead of the table; pagination stays. */
    renderRows?: (rows: T[]) => ReactNode;
    /** On phones, each row is shown as this card instead of a table row. */
    mobileCard?: (row: T) => ReactNode;
    /** Number of filters in use, shown on the phone "Filter" button. */
    activeFilterCount?: number;
}

export function DataTable<T>({
    columns,
    data,
    filters,
    url,
    searchPlaceholder = 'Cari...',
    toolbar,
    actions,
    emptyMessage = 'Belum ada data.',
    emptyState,
    onRowClick,
    rowClassName,
    renderRows,
    mobileCard,
    activeFilterCount = 0,
}: DataTableProps<T>) {
    const [filtersOpen, setFiltersOpen] = useState(false);
    const { update, loading } = useTableQuery(url, filters);
    const [search, setSearch] = useState(filters.search ?? '');
    const firstRender = useRef(true);

    // Debounce typing in the search box.
    useEffect(() => {
        if (firstRender.current) {
            firstRender.current = false;
            return;
        }

        const timeout = setTimeout(() => {
            if ((filters.search ?? '') !== search) {
                update({ search });
            }
        }, 350);

        return () => clearTimeout(timeout);
    }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

    const table = useReactTable({
        data: data.data,
        columns,
        getCoreRowModel: getCoreRowModel(),
        manualSorting: true,
        manualPagination: true,
        pageCount: data.last_page,
    });

    // Cards have no column headers, so phones get a sort picker in the filter sheet instead.
    const sortOptions = columns
        .filter((column) => column.enableSorting !== false && typeof column.header === 'string' && column.id)
        .map((column) => ({ key: column.id as string, label: column.header as string }));

    const narrowed = Boolean(filters.search) || activeFilterCount > 0;
    const noResults = filters.search
        ? `Tidak ada hasil untuk "${filters.search}".`
        : narrowed
          ? 'Tidak ada data yang cocok dengan filter ini.'
          : emptyMessage;
    const showEmptyState = !narrowed && emptyState;

    const sortBy = (key: string) => {
        const direction = filters.sort === key && filters.direction === 'asc' ? 'desc' : 'asc';
        update({ sort: key, direction });
    };

    return (
        <div className="min-w-0 space-y-4">
            <div className="space-y-3">
                {/* Wraps the actions onto their own line when they would squeeze the search box (e.g. while rows are selected on a phone). */}
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <div className="flex min-w-[14rem] flex-1 gap-2">
                        <div className="relative w-full min-w-0 sm:max-w-xs">
                            <Search className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={searchPlaceholder} className="pl-9" />
                        </div>
                        <Button variant="outline" className="relative shrink-0 md:hidden" onClick={() => setFiltersOpen(true)}>
                            <SlidersHorizontal className="h-4 w-4" />
                            Filter
                            {activeFilterCount > 0 && (
                                <span className="bg-primary text-primary-foreground absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px]">
                                    {activeFilterCount}
                                </span>
                            )}
                        </Button>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 empty:hidden sm:ml-auto">
                        {loading && <LoaderCircle className="text-muted-foreground h-4 w-4 animate-spin" />}
                        {actions}
                    </div>
                </div>
                {toolbar && <div className="hidden flex-wrap items-center gap-2 md:flex">{toolbar(update)}</div>}
            </div>

            <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
                <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-2xl pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
                    <SheetHeader className="text-left">
                        <SheetTitle>Filter dan urutan</SheetTitle>
                        <SheetDescription className="sr-only">Atur filter dan urutan data</SheetDescription>
                    </SheetHeader>
                    <div className="grid gap-4 px-4 [&_button[role=combobox]]:w-full [&_input]:w-full">
                        {sortOptions.length > 0 && (
                            <div className="grid grid-cols-[1fr_auto] gap-2">
                                <Select value={filters.sort} onValueChange={(value) => update({ sort: value })}>
                                    <SelectTrigger aria-label="Urutkan berdasarkan">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {sortOptions.map((option) => (
                                            <SelectItem key={option.key} value={option.key}>
                                                Urutkan: {option.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Button
                                    variant="outline"
                                    onClick={() => update({ direction: filters.direction === 'asc' ? 'desc' : 'asc' })}
                                    aria-label={filters.direction === 'asc' ? 'Urutan naik' : 'Urutan turun'}
                                >
                                    {filters.direction === 'asc' ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
                                    {filters.direction === 'asc' ? 'Naik' : 'Turun'}
                                </Button>
                            </div>
                        )}
                        {toolbar && <div className="grid gap-3 [&>div]:flex [&>div]:w-full">{toolbar(update)}</div>}
                        <Button onClick={() => setFiltersOpen(false)}>Tampilkan hasil ({data.total})</Button>
                    </div>
                </SheetContent>
            </Sheet>

            {renderRows ? (
                data.data.length > 0 ? (
                    renderRows(data.data)
                ) : (
                    <div className={cn('text-muted-foreground rounded-xl border text-center text-sm', !showEmptyState && 'py-16')}>
                        {showEmptyState || noResults}
                    </div>
                )
            ) : (
                <>
                    {mobileCard && (
                        <div className="space-y-2 md:hidden">
                            {data.data.length > 0 ? (
                                data.data.map((row, index) => (
                                    <div
                                        key={index}
                                        role={onRowClick ? 'button' : undefined}
                                        tabIndex={onRowClick ? 0 : undefined}
                                        onClick={onRowClick ? () => onRowClick(row) : undefined}
                                        onKeyDown={onRowClick ? (e) => e.key === 'Enter' && onRowClick(row) : undefined}
                                        className={cn(
                                            'bg-card rounded-xl border p-3',
                                            onRowClick && 'active:bg-muted cursor-pointer',
                                            rowClassName?.(row),
                                        )}
                                    >
                                        {mobileCard(row)}
                                    </div>
                                ))
                            ) : (
                                <div className={cn('text-muted-foreground rounded-xl border text-center text-sm', !showEmptyState && 'py-12')}>
                                    {showEmptyState || noResults}
                                </div>
                            )}
                        </div>
                    )}
                    <div className={cn('rounded-xl border', mobileCard && 'hidden md:block')}>
                        <Table>
                            <TableHeader>
                                {table.getHeaderGroups().map((headerGroup) => (
                                    <TableRow key={headerGroup.id} className="hover:bg-transparent">
                                        {headerGroup.headers.map((header) => {
                                            const key = header.column.id;
                                            // Sorting happens on the server, so any column not marked enableSorting: false is sortable.
                                            const sortable = header.column.columnDef.enableSorting !== false;
                                            const active = filters.sort === key;
                                            const SortIcon = !active ? ArrowUpDown : filters.direction === 'asc' ? ArrowUp : ArrowDown;

                                            return (
                                                <TableHead key={header.id} className={cn(header.column.columnDef.meta?.className)}>
                                                    {header.isPlaceholder ? null : sortable ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => sortBy(key)}
                                                            className={cn(
                                                                'hover:text-foreground -ml-1 inline-flex items-center gap-1 rounded px-1',
                                                                active && 'text-foreground',
                                                            )}
                                                        >
                                                            {flexRender(header.column.columnDef.header, header.getContext())}
                                                            <SortIcon className={cn('h-3.5 w-3.5', !active && 'opacity-40')} />
                                                        </button>
                                                    ) : (
                                                        flexRender(header.column.columnDef.header, header.getContext())
                                                    )}
                                                </TableHead>
                                            );
                                        })}
                                    </TableRow>
                                ))}
                            </TableHeader>
                            <TableBody>
                                {table.getRowModel().rows.length ? (
                                    table.getRowModel().rows.map((row) => (
                                        <TableRow
                                            key={row.id}
                                            onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                                            className={cn(onRowClick && 'cursor-pointer', rowClassName?.(row.original))}
                                        >
                                            {row.getVisibleCells().map((cell) => (
                                                <TableCell key={cell.id} className={cn(cell.column.columnDef.meta?.className)}>
                                                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                                </TableCell>
                                            ))}
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow className="hover:bg-transparent">
                                        <TableCell colSpan={columns.length} className="text-muted-foreground h-24 text-center whitespace-normal">
                                            {showEmptyState || noResults}
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </>
            )}

            <div
                className={cn(
                    'text-muted-foreground flex flex-col gap-3 text-sm md:flex-row md:items-center md:justify-between',
                    data.total === 0 && 'hidden',
                )}
            >
                <p>{data.total > 0 ? `Menampilkan ${data.from}–${data.to} dari ${data.total} data` : 'Tidak ada data'}</p>

                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                        <span>Per halaman</span>
                        <Select value={String(filters.per_page)} onValueChange={(value) => update({ per_page: Number(value) })}>
                            <SelectTrigger className="h-8 w-[70px]">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {PER_PAGE_OPTIONS.map((option) => (
                                    <SelectItem key={option} value={String(option)}>
                                        {option}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-1">
                        <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            disabled={data.current_page <= 1}
                            onClick={() => update({ page: data.current_page - 1 })}
                        >
                            <ChevronLeft className="h-4 w-4" />
                            <span className="sr-only">Halaman sebelumnya</span>
                        </Button>
                        <span className="px-2 whitespace-nowrap">
                            {data.current_page} / {Math.max(data.last_page, 1)}
                        </span>
                        <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            disabled={data.current_page >= data.last_page}
                            onClick={() => update({ page: data.current_page + 1 })}
                        >
                            <ChevronRight className="h-4 w-4" />
                            <span className="sr-only">Halaman berikutnya</span>
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
