import { ConfirmDialog } from '@/components/confirm-dialog';
import { DataTable } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { type ExaminationDetail, type PhpPoint, PhpPoints } from '@/components/examination/examination-detail';
import { ExaminationPanel } from '@/components/examination/examination-panel';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import AppLayout from '@/layouts/app-layout';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import examinationRoutes from '@/routes/examinations';
import { type BreadcrumbItem, type LocationOption, type Paginated, type SharedData, type TableFilters } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { FileSpreadsheet, Folder, FolderOpen, Image, ImageOff, LayoutGrid, MousePointerClick, Plus, Rows3, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Storage Data', href: '/examinations' }];

/** The side panel needs room; below this width a click opens the full page instead. */
const PANEL_MIN_WIDTH = 1280;
const ALL = 'all';

interface ExaminationRow {
    id: number;
    examined_at: string;
    age: number;
    respondent: { id: number; code: string; name: string };
    location: string;
    php: PhpPoint[];
    folders_count: number;
    photos_count: number;
    cover_url: string | null;
    created_by: string | null;
}

type Filters = TableFilters & {
    location: number | null;
    category: string | null;
    from: string | null;
    to: string | null;
    researcher: number | null;
    view: 'table' | 'gallery';
    selected: number | null;
};

interface Props {
    examinations: Paginated<ExaminationRow>;
    filters: Filters;
    locations: LocationOption[];
    researchers: { id: number; name: string }[];
    categories: { value: string; label: string }[];
    selected: ExaminationDetail | null;
}

export default function ExaminationsIndex({ examinations, filters, locations, researchers, categories, selected }: Props) {
    const isAdmin = usePage<SharedData>().props.auth.user.role === 'admin';
    const [checked, setChecked] = useState<number[]>([]);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const url = examinationRoutes.index.url();

    // A new page of results starts with nothing ticked.
    useEffect(() => setChecked([]), [examinations]);

    const pageIds = examinations.data.map((row) => row.id);
    const allChecked = pageIds.length > 0 && pageIds.every((id) => checked.includes(id));
    const toggle = (id: number, value: boolean) => setChecked((ids) => (value ? [...ids, id] : ids.filter((item) => item !== id)));

    const select = (id: number | null) =>
        router.get(url, cleanParams({ ...filters, selected: id }), {
            only: ['selected', 'filters'],
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });

    const open = (row: ExaminationRow) => {
        if (window.innerWidth >= PANEL_MIN_WIDTH) {
            select(filters.selected === row.id ? null : row.id);
        } else {
            router.visit(examinationRoutes.show.url(row.id));
        }
    };

    const columns = useMemo<ColumnDef<ExaminationRow, unknown>[]>(
        () => [
            {
                id: 'check',
                enableSorting: false,
                header: () => (
                    <Checkbox
                        checked={allChecked ? true : checked.length > 0 ? 'indeterminate' : false}
                        onCheckedChange={(value) => setChecked(value ? pageIds : [])}
                        aria-label="Pilih semua di halaman ini"
                    />
                ),
                cell: ({ row }) => (
                    <div onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                            checked={checked.includes(row.original.id)}
                            onCheckedChange={(value) => toggle(row.original.id, value === true)}
                            aria-label={`Pilih pemeriksaan ${row.original.respondent.name}`}
                        />
                    </div>
                ),
                meta: { className: 'w-10' },
            },
            {
                id: 'cover',
                enableSorting: false,
                header: () => <span className="sr-only">Foto</span>,
                cell: ({ row }) => <Cover url={row.original.cover_url} className="h-12 w-16 rounded-md" />,
                meta: { className: 'w-20 hidden sm:table-cell' },
            },
            {
                id: 'examined_at',
                header: 'Tanggal',
                cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.examined_at)}</span>,
            },
            {
                id: 'respondent',
                header: 'Responden',
                cell: ({ row }) => (
                    <div className="min-w-0">
                        <p className="truncate font-medium">{row.original.respondent.name}</p>
                        <p className="text-muted-foreground font-mono text-xs">
                            {row.original.respondent.code} · {row.original.age} th
                        </p>
                    </div>
                ),
            },
            { id: 'location', header: 'Lokasi', cell: ({ row }) => row.original.location, meta: { className: 'hidden lg:table-cell' } },
            {
                id: 'php',
                header: 'PHP Index',
                enableSorting: false,
                cell: ({ row }) => <PhpPoints points={row.original.php} />,
                meta: { className: 'hidden md:table-cell' },
            },
            {
                id: 'photos_count',
                header: 'Foto',
                cell: ({ row }) => <Counts row={row.original} />,
            },
            ...(isAdmin
                ? [
                      {
                          id: 'created_by',
                          header: 'Dicatat oleh',
                          enableSorting: false,
                          cell: ({ row }) => <span className="text-muted-foreground">{row.original.created_by ?? '-'}</span>,
                          meta: { className: 'hidden 2xl:table-cell' },
                      } satisfies ColumnDef<ExaminationRow, unknown>,
                  ]
                : []),
        ],
        [checked, allChecked, pageIds, isAdmin],
    );

    const destroy = () =>
        router.delete(examinationRoutes.destroyMany.url(), {
            data: { ids: checked },
            preserveScroll: true,
            onStart: () => setDeleting(true),
            onFinish: () => {
                setDeleting(false);
                setConfirmingDelete(false);
            },
            onSuccess: () => setChecked([]),
        });

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Storage Data" />

            <div className="space-y-6 p-4 md:p-6">
                <Heading title="Storage Data" description="Semua dokumentasi pemeriksaan. Klik baris untuk melihat foto dan detailnya." />

                <div className={cn('grid grid-cols-[minmax(0,1fr)] gap-6', selected && 'xl:grid-cols-[minmax(0,1fr)_380px]')}>
                    <DataTable
                        columns={columns}
                        data={examinations}
                        filters={filters}
                        url={url}
                        searchPlaceholder="Cari nama atau kode responden..."
                        emptyMessage="Belum ada pemeriksaan."
                        emptyState={
                            <EmptyState
                                icon={FolderOpen}
                                title="Belum ada pemeriksaan"
                                description="Setiap pemeriksaan yang Anda input, lengkap dengan foto dan PHP Index, tersimpan di sini."
                                action={
                                    <Button asChild>
                                        <Link href={examinationRoutes.create.url()}>
                                            <Plus className="h-4 w-4" />
                                            Input pemeriksaan
                                        </Link>
                                    </Button>
                                }
                            />
                        }
                        onRowClick={open}
                        rowClassName={(row) => (row.id === filters.selected ? 'bg-muted' : undefined)}
                        activeFilterCount={[filters.location, filters.category, filters.researcher, filters.from, filters.to].filter(Boolean).length}
                        mobileCard={(row) => (
                            <div className="flex gap-3">
                                <Cover url={row.cover_url} className="h-20 w-20 shrink-0 rounded-lg" />
                                <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="truncate font-medium">{row.respondent.name}</p>
                                            <p className="text-muted-foreground truncate text-xs">
                                                {formatDate(row.examined_at)} · {row.respondent.code} · {row.location}
                                            </p>
                                        </div>
                                        <div onClick={(e) => e.stopPropagation()} className="-m-1 p-1">
                                            <Checkbox
                                                checked={checked.includes(row.id)}
                                                onCheckedChange={(value) => toggle(row.id, value === true)}
                                                aria-label={`Pilih pemeriksaan ${row.respondent.name}`}
                                            />
                                        </div>
                                    </div>
                                    <PhpPoints points={row.php} />
                                    <Counts row={row} />
                                </div>
                            </div>
                        )}
                        renderRows={
                            filters.view === 'gallery'
                                ? (rows) => <Gallery rows={rows} checked={checked} onToggle={toggle} onOpen={open} selectedId={filters.selected} />
                                : undefined
                        }
                        toolbar={(update) => (
                            <>
                                <Select
                                    value={filters.location ? String(filters.location) : ALL}
                                    onValueChange={(value) => update({ location: value === ALL ? null : Number(value) })}
                                >
                                    <SelectTrigger className="w-[170px]">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value={ALL}>Semua lokasi</SelectItem>
                                        {locations.map((location) => (
                                            <SelectItem key={location.id} value={String(location.id)}>
                                                {location.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Select value={filters.category ?? ALL} onValueChange={(value) => update({ category: value === ALL ? null : value })}>
                                    <SelectTrigger className="w-[150px]">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value={ALL}>Semua kategori</SelectItem>
                                        {categories.map((category) => (
                                            <SelectItem key={category.value} value={category.value}>
                                                {category.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {isAdmin && researchers.length > 0 && (
                                    <Select
                                        value={filters.researcher ? String(filters.researcher) : ALL}
                                        onValueChange={(value) => update({ researcher: value === ALL ? null : Number(value) })}
                                    >
                                        <SelectTrigger className="w-[160px]">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value={ALL}>Semua peneliti</SelectItem>
                                            {researchers.map((researcher) => (
                                                <SelectItem key={researcher.id} value={String(researcher.id)}>
                                                    {researcher.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                )}
                                <div className="flex items-center gap-1.5">
                                    <Input
                                        type="date"
                                        aria-label="Dari tanggal"
                                        className="w-[150px]"
                                        value={filters.from ?? ''}
                                        max={filters.to ?? undefined}
                                        onChange={(e) => update({ from: e.target.value || null })}
                                    />
                                    <span className="text-muted-foreground text-sm">–</span>
                                    <Input
                                        type="date"
                                        aria-label="Sampai tanggal"
                                        className="w-[150px]"
                                        value={filters.to ?? ''}
                                        min={filters.from ?? undefined}
                                        onChange={(e) => update({ to: e.target.value || null })}
                                    />
                                </div>
                                {(filters.location || filters.category || filters.researcher || filters.from || filters.to) && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => update({ location: null, category: null, researcher: null, from: null, to: null })}
                                    >
                                        <X className="h-4 w-4" />
                                        Reset filter
                                    </Button>
                                )}
                            </>
                        )}
                        actions={
                            checked.length > 0 ? (
                                <>
                                    <span className="text-muted-foreground text-sm whitespace-nowrap">{checked.length} dipilih</span>
                                    <ExportButton href={examinationRoutes.export.url({ query: { ids: checked } })} />
                                    <Button
                                        variant="outline"
                                        className="text-destructive hover:text-destructive"
                                        onClick={() => setConfirmingDelete(true)}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                        Hapus
                                    </Button>
                                </>
                            ) : (
                                <>
                                    <ToggleGroup
                                        type="single"
                                        value={filters.view}
                                        onValueChange={(value) =>
                                            value &&
                                            router.get(url, cleanParams({ ...filters, view: value as Filters['view'] }), {
                                                preserveState: true,
                                                preserveScroll: true,
                                                replace: true,
                                            })
                                        }
                                        className="hidden rounded-md border md:flex"
                                    >
                                        <ToggleGroupItem value="table" aria-label="Tampilan tabel">
                                            <Rows3 className="h-4 w-4" />
                                        </ToggleGroupItem>
                                        <ToggleGroupItem value="gallery" aria-label="Tampilan galeri">
                                            <LayoutGrid className="h-4 w-4" />
                                        </ToggleGroupItem>
                                    </ToggleGroup>
                                    {examinations.total > 0 && (
                                        <ExportButton
                                            href={examinationRoutes.export.url({
                                                query: cleanParams({
                                                    search: filters.search,
                                                    location: filters.location,
                                                    category: filters.category,
                                                    researcher: filters.researcher,
                                                    from: filters.from,
                                                    to: filters.to,
                                                }),
                                            })}
                                            title={`Export ${examinations.total} pemeriksaan ke Excel`}
                                        />
                                    )}
                                    <Button asChild className="hidden md:inline-flex">
                                        <Link href={examinationRoutes.create.url()}>
                                            <Plus className="h-4 w-4" />
                                            <span className="sr-only sm:not-sr-only">Input pemeriksaan</span>
                                        </Link>
                                    </Button>
                                </>
                            )
                        }
                    />

                    {selected ? (
                        <div className="hidden xl:block">
                            <ExaminationPanel detail={selected} onClose={() => select(null)} />
                        </div>
                    ) : (
                        examinations.data.length > 0 && (
                            <p className="text-muted-foreground hidden items-center gap-2 text-sm xl:flex">
                                <MousePointerClick className="h-4 w-4" />
                                Klik salah satu pemeriksaan untuk melihat fotonya di samping.
                            </p>
                        )
                    )}
                </div>
            </div>

            <ConfirmDialog
                open={confirmingDelete}
                onOpenChange={setConfirmingDelete}
                title={`Hapus ${checked.length} pemeriksaan?`}
                description="Pemeriksaan yang dipilih beserta foto-fotonya disembunyikan dari aplikasi. Datanya tidak dihapus permanen dari database."
                processing={deleting}
                onConfirm={destroy}
            />
        </AppLayout>
    );
}

/** Query parameters without empty values, so URLs stay short. */
/** A plain link, not an Inertia visit: the server answers with a file download. */
function ExportButton({ href, title = 'Export ke Excel' }: { href: string; title?: string }) {
    return (
        <Button variant="outline" asChild className="size-10 sm:size-auto">
            <a href={href} title={title} aria-label={title}>
                <FileSpreadsheet className="h-4 w-4" />
                <span className="hidden sm:inline">Excel</span>
            </a>
        </Button>
    );
}

function cleanParams(params: Record<string, string | number | null | undefined>): Record<string, string | number> {
    return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== null && value !== undefined && value !== '')) as Record<
        string,
        string | number
    >;
}

function Cover({ url, className }: { url: string | null; className?: string }) {
    return url ? (
        <img src={url} alt="" loading="lazy" className={cn('bg-muted border object-cover', className)} />
    ) : (
        <div className={cn('bg-muted text-muted-foreground flex items-center justify-center border', className)}>
            <ImageOff className="h-4 w-4" />
        </div>
    );
}

function Counts({ row }: { row: ExaminationRow }) {
    return (
        <span className="text-muted-foreground inline-flex items-center gap-3 text-sm whitespace-nowrap">
            <span className="inline-flex items-center gap-1">
                <Image className="h-3.5 w-3.5" />
                {row.photos_count}
            </span>
            {row.folders_count > 0 && (
                <span className="inline-flex items-center gap-1">
                    <Folder className="h-3.5 w-3.5" />
                    {row.folders_count}
                </span>
            )}
        </span>
    );
}

interface GalleryProps {
    rows: ExaminationRow[];
    checked: number[];
    selectedId: number | null;
    onToggle: (id: number, value: boolean) => void;
    onOpen: (row: ExaminationRow) => void;
}

function Gallery({ rows, checked, selectedId, onToggle, onOpen }: GalleryProps) {
    return (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {rows.map((row) => (
                <div
                    key={row.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpen(row)}
                    onKeyDown={(e) => e.key === 'Enter' && onOpen(row)}
                    className={cn(
                        'group bg-card relative cursor-pointer overflow-hidden rounded-xl border text-left transition hover:shadow-sm',
                        row.id === selectedId && 'ring-primary ring-2',
                    )}
                >
                    <Cover url={row.cover_url} className="aspect-[4/3] w-full border-0 border-b" />
                    <div className="absolute top-2 left-2 rounded bg-white/90 p-0.5" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                            checked={checked.includes(row.id)}
                            onCheckedChange={(value) => onToggle(row.id, value === true)}
                            aria-label={`Pilih pemeriksaan ${row.respondent.name}`}
                        />
                    </div>
                    <div className="space-y-1.5 p-3">
                        <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium">{formatDate(row.examined_at)}</span>
                            <Counts row={row} />
                        </div>
                        <p className="truncate text-sm font-medium">{row.respondent.name}</p>
                        <p className="text-muted-foreground truncate text-xs">
                            {row.respondent.code} · {row.location}
                        </p>
                        <PhpPoints points={row.php} />
                    </div>
                </div>
            ))}
        </div>
    );
}
