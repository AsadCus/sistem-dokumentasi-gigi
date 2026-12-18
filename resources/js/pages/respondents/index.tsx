import { DataTable } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import Heading from '@/components/heading';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatDate } from '@/lib/format';
import respondentRoutes from '@/routes/respondents';
import { type BreadcrumbItem, type LocationOption, type Paginated, type Respondent, type SharedData, type TableFilters } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { Plus, Users } from 'lucide-react';
import { useMemo } from 'react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Responden', href: '/respondents' }];

type RespondentRow = Respondent & { examinations_count: number; last_examined_at: string | null };

interface Props {
    respondents: Paginated<RespondentRow>;
    filters: TableFilters & { location: number | null; gender: string | null };
    locations: LocationOption[];
}

const ALL = 'all';

export default function RespondentsIndex({ respondents, filters, locations }: Props) {
    const isAdmin = usePage<SharedData>().props.auth.user.role === 'admin';

    const columns = useMemo<ColumnDef<RespondentRow, unknown>[]>(
        () => [
            {
                id: 'code',
                header: 'Kode',
                cell: ({ row }) => <span className="font-mono text-xs">{row.original.code}</span>,
                meta: { className: 'w-24' },
            },
            {
                id: 'name',
                header: 'Nama',
                cell: ({ row }) => (
                    <div>
                        <div className="font-medium">{row.original.name}</div>
                        <div className="text-muted-foreground text-xs md:hidden">{row.original.location.name}</div>
                    </div>
                ),
            },
            {
                id: 'gender',
                header: 'JK',
                enableSorting: false,
                cell: ({ row }) => <span title={row.original.gender_label}>{row.original.gender}</span>,
                meta: { className: 'w-12' },
            },
            {
                id: 'birth_date',
                header: 'Tanggal lahir',
                cell: ({ row }) => (
                    <span>
                        {formatDate(row.original.birth_date)} <span className="text-muted-foreground">({row.original.age} th)</span>
                    </span>
                ),
                meta: { className: 'hidden sm:table-cell' },
            },
            { id: 'location', header: 'Lokasi', cell: ({ row }) => row.original.location.name, meta: { className: 'hidden md:table-cell' } },
            {
                id: 'examinations_count',
                header: 'Pemeriksaan',
                cell: ({ row }) =>
                    row.original.examinations_count > 0 ? (
                        <Badge variant="secondary">{row.original.examinations_count}</Badge>
                    ) : (
                        <span className="text-muted-foreground">0</span>
                    ),
                meta: { className: 'text-center' },
            },
            {
                id: 'last_examined_at',
                header: 'Terakhir diperiksa',
                cell: ({ row }) => formatDate(row.original.last_examined_at),
                meta: { className: 'hidden lg:table-cell' },
            },
            ...(isAdmin
                ? [
                      {
                          id: 'created_by',
                          header: 'Dicatat oleh',
                          enableSorting: false,
                          cell: ({ row }) => <span className="text-muted-foreground">{row.original.created_by?.name ?? '-'}</span>,
                          meta: { className: 'hidden xl:table-cell' },
                      } satisfies ColumnDef<RespondentRow, unknown>,
                  ]
                : []),
        ],
        [isAdmin],
    );

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Responden" />

            <div className="space-y-6 p-4 md:p-6">
                <Heading title="Responden" description="Data responden penelitian. Klik baris untuk melihat riwayat pemeriksaan." />

                <DataTable
                    columns={columns}
                    data={respondents}
                    filters={filters}
                    url={respondentRoutes.index.url()}
                    searchPlaceholder="Cari nama atau kode..."
                    emptyMessage="Belum ada responden."
                    emptyState={
                        <EmptyState
                            icon={Users}
                            title="Belum ada responden"
                            description="Responden bisa ditambahkan langsung saat input pemeriksaan, atau di sini terlebih dahulu."
                            action={
                                <Button asChild>
                                    <Link href={respondentRoutes.create.url()}>
                                        <Plus className="h-4 w-4" />
                                        Tambah responden
                                    </Link>
                                </Button>
                            }
                        />
                    }
                    onRowClick={(row) => router.visit(respondentRoutes.show.url(row.id))}
                    activeFilterCount={[filters.location, filters.gender].filter(Boolean).length}
                    mobileCard={(row) => (
                        <div className="flex items-center gap-3">
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-medium">{row.name}</p>
                                <p className="text-muted-foreground truncate text-xs">
                                    {row.code} · {row.gender} · {row.age} th · {row.location.name}
                                </p>
                                {isAdmin && row.created_by && (
                                    <p className="text-muted-foreground truncate text-xs">Dicatat oleh {row.created_by.name}</p>
                                )}
                            </div>
                            <div className="text-right text-xs">
                                <Badge variant="secondary">{row.examinations_count} pemeriksaan</Badge>
                                {row.last_examined_at && <p className="text-muted-foreground mt-1">{formatDate(row.last_examined_at)}</p>}
                            </div>
                        </div>
                    )}
                    toolbar={(update) => (
                        <>
                            <Select
                                value={filters.location ? String(filters.location) : ALL}
                                onValueChange={(value) => update({ location: value === ALL ? null : Number(value) })}
                            >
                                <SelectTrigger className="w-[200px]">
                                    <SelectValue placeholder="Semua lokasi" />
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
                            <Select value={filters.gender ?? ALL} onValueChange={(value) => update({ gender: value === ALL ? null : value })}>
                                <SelectTrigger className="w-[150px]">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={ALL}>Semua JK</SelectItem>
                                    <SelectItem value="L">Laki-laki</SelectItem>
                                    <SelectItem value="P">Perempuan</SelectItem>
                                </SelectContent>
                            </Select>
                        </>
                    )}
                    actions={
                        <Button asChild size="icon" className="sm:w-auto sm:px-4">
                            <Link href={respondentRoutes.create.url()} aria-label="Tambah responden">
                                <Plus className="h-4 w-4" />
                                <span className="hidden sm:inline">Tambah responden</span>
                            </Link>
                        </Button>
                    }
                />
            </div>
        </AppLayout>
    );
}
