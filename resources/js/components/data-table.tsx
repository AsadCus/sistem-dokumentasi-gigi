import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { type Paginated, type TableFilters } from '@/types';
import { router } from '@inertiajs/react';
import { type ColumnDef, flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, LoaderCircle, Search } from 'lucide-react';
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
    onRowClick?: (row: T) => void;
    /** Extra classes per row, e.g. to highlight the selected one. */
    rowClassName?: (row: T) => string | undefined;
    /** Renders the rows another way (e.g. a gallery) instead of the table; pagination stays. */
    renderRows?: (rows: T[]) => ReactNode;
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
    onRowClick,
    rowClassName,
    renderRows,
}: DataTableProps<T>) {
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

    const sortBy = (key: string) => {
        const direction = filters.sort === key && filters.direction === 'asc' ? 'desc' : 'asc';
        update({ sort: key, direction });
    };

    return (
        <div className="space-y-4">
            <div className="space-y-3">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="relative w-full sm:max-w-xs">
                        <Search className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={searchPlaceholder} className="pl-9" />
                    </div>
                    <div className="flex items-center gap-2 sm:ml-auto">
                        {loading && <LoaderCircle className="text-muted-foreground h-4 w-4 animate-spin" />}
                        {actions}
                    </div>
                </div>
                {toolbar && <div className="flex flex-wrap items-center gap-2">{toolbar(update)}</div>}
            </div>

            {renderRows ? (
                data.data.length > 0 ? (
                    renderRows(data.data)
                ) : (
                    <div className="text-muted-foreground rounded-xl border py-16 text-center text-sm">
                        {filters.search ? `Tidak ada hasil untuk "${filters.search}".` : emptyMessage}
                    </div>
                )
            ) : (
                <div className="rounded-xl border">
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
                                    <TableCell colSpan={columns.length} className="text-muted-foreground h-24 text-center">
                                        {filters.search ? `Tidak ada hasil untuk "${filters.search}".` : emptyMessage}
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </div>
            )}

            <div className="text-muted-foreground flex flex-col gap-3 text-sm md:flex-row md:items-center md:justify-between">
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
