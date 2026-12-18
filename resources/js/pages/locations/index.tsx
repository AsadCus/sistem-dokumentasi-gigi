import { ConfirmDialog } from '@/components/confirm-dialog';
import { DataTable } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { FormField } from '@/components/form-field';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import AppLayout from '@/layouts/app-layout';
import { formatDate } from '@/lib/format';
import locationRoutes from '@/routes/locations';
import respondentRoutes from '@/routes/respondents';
import { type BreadcrumbItem, type Location, type Paginated, type TableFilters } from '@/types';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { type ColumnDef } from '@tanstack/react-table';
import { LoaderCircle, MapPin, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react';
import { type FormEventHandler, useMemo, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Lokasi', href: '/locations' }];

interface Props {
    locations: Paginated<Location>;
    filters: TableFilters;
}

export default function LocationsIndex({ locations, filters }: Props) {
    const [editing, setEditing] = useState<Location | 'new' | null>(null);
    const [deleting, setDeleting] = useState<Location | null>(null);
    const [deletingNow, setDeletingNow] = useState(false);

    const columns = useMemo<ColumnDef<Location, unknown>[]>(
        () => [
            { id: 'name', header: 'Nama lokasi', cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
            {
                id: 'address',
                header: 'Alamat',
                enableSorting: false,
                cell: ({ row }) => <span className="text-muted-foreground">{row.original.address ?? '-'}</span>,
                meta: { className: 'hidden md:table-cell' },
            },
            {
                id: 'respondents_count',
                header: 'Responden',
                cell: ({ row }) =>
                    row.original.respondents_count > 0 ? (
                        <Link
                            href={respondentRoutes.index.url({ query: { location: row.original.id } })}
                            className="underline-offset-4 hover:underline"
                        >
                            {row.original.respondents_count}
                        </Link>
                    ) : (
                        <span className="text-muted-foreground">0</span>
                    ),
                meta: { className: 'text-right' },
            },
            {
                id: 'created_at',
                header: 'Ditambahkan',
                cell: ({ row }) => formatDate(row.original.created_at),
                meta: { className: 'hidden lg:table-cell' },
            },
            {
                id: 'actions',
                header: () => <span className="sr-only">Aksi</span>,
                enableSorting: false,
                cell: ({ row }) => (
                    <LocationActions location={row.original} onEdit={() => setEditing(row.original)} onDelete={() => setDeleting(row.original)} />
                ),
                meta: { className: 'w-12 text-right' },
            },
        ],
        [],
    );

    const destroy = () => {
        if (!deleting) return;
        router.delete(locationRoutes.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setDeletingNow(true),
            onFinish: () => {
                setDeletingNow(false);
                setDeleting(null);
            },
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Lokasi" />

            <div className="space-y-6 p-4 md:p-6">
                <Heading title="Lokasi" description="Master data lokasi pemeriksaan. Lokasi baru juga bisa dibuat langsung dari form responden." />

                <DataTable
                    columns={columns}
                    data={locations}
                    filters={filters}
                    url={locationRoutes.index.url()}
                    searchPlaceholder="Cari nama atau alamat..."
                    emptyMessage="Belum ada lokasi."
                    emptyState={
                        <EmptyState
                            icon={MapPin}
                            title="Belum ada lokasi"
                            description="Lokasi pemeriksaan (misalnya sekolah) juga bisa dibuat langsung saat mengisi responden."
                            action={
                                <Button onClick={() => setEditing('new')}>
                                    <Plus className="h-4 w-4" />
                                    Tambah lokasi
                                </Button>
                            }
                        />
                    }
                    mobileCard={(location) => (
                        <div className="flex items-center gap-3">
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-medium">{location.name}</p>
                                <p className="text-muted-foreground truncate text-xs">
                                    {location.respondents_count} responden{location.address ? ` · ${location.address}` : ''}
                                </p>
                            </div>
                            <LocationActions location={location} onEdit={() => setEditing(location)} onDelete={() => setDeleting(location)} />
                        </div>
                    )}
                    actions={
                        <Button onClick={() => setEditing('new')} size="icon" className="sm:w-auto sm:px-4" aria-label="Tambah lokasi">
                            <Plus className="h-4 w-4" />
                            <span className="hidden sm:inline">Tambah lokasi</span>
                        </Button>
                    }
                />
            </div>

            <LocationFormDialog location={editing} onClose={() => setEditing(null)} />

            <ConfirmDialog
                open={deleting !== null}
                onOpenChange={(open) => !open && setDeleting(null)}
                title="Hapus lokasi?"
                description={deleting ? `Lokasi "${deleting.name}" akan dihapus permanen.` : undefined}
                processing={deletingNow}
                onConfirm={destroy}
            />
        </AppLayout>
    );
}

function LocationActions({ location, onEdit, onDelete }: { location: Location; onEdit: () => void; onDelete: () => void }) {
    const inUse = location.respondents_count > 0;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                    <MoreHorizontal className="h-4 w-4" />
                    <span className="sr-only">Aksi untuk {location.name}</span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={onEdit}>
                    <Pencil className="h-4 w-4" />
                    Ubah
                </DropdownMenuItem>
                {inUse ? (
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <div>
                                    <DropdownMenuItem disabled>
                                        <Trash2 className="h-4 w-4" />
                                        Hapus
                                    </DropdownMenuItem>
                                </div>
                            </TooltipTrigger>
                            <TooltipContent side="left">Masih dipakai oleh {location.respondents_count} responden</TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                ) : (
                    <DropdownMenuItem onSelect={onDelete} className="text-destructive focus:text-destructive">
                        <Trash2 className="h-4 w-4" />
                        Hapus
                    </DropdownMenuItem>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function LocationFormDialog({ location, onClose }: { location: Location | 'new' | null; onClose: () => void }) {
    const isNew = location === 'new';
    const current = location && location !== 'new' ? location : null;

    const { data, setData, post, patch, processing, errors, reset, clearErrors } = useForm({
        name: '',
        address: '',
    });

    const [lastLocation, setLastLocation] = useState<typeof location>(null);
    if (location !== lastLocation) {
        setLastLocation(location);
        if (location) {
            clearErrors();
            setData({ name: current?.name ?? '', address: current?.address ?? '' });
        }
    }

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        const options = {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                onClose();
            },
        };

        if (current) {
            patch(locationRoutes.update.url(current.id), options);
        } else {
            post(locationRoutes.store.url(), options);
        }
    };

    return (
        <Dialog open={location !== null} onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <form onSubmit={submit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>{isNew ? 'Tambah lokasi' : 'Ubah lokasi'}</DialogTitle>
                        <DialogDescription>Lokasi dipakai bersama oleh semua anggota tim. Nama lokasi harus unik.</DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-4">
                        <FormField label="Nama lokasi" htmlFor="location-name" required error={errors.name} example="SLBN 2 Makassar">
                            <Input
                                id="location-name"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                placeholder="Nama sekolah atau tempat pemeriksaan"
                                autoFocus
                                required
                            />
                        </FormField>
                        <FormField label="Alamat" htmlFor="location-address" error={errors.address}>
                            <Input id="location-address" value={data.address} onChange={(e) => setData('address', e.target.value)} />
                        </FormField>
                    </div>

                    <DialogFooter className="gap-2">
                        <Button type="button" variant="secondary" onClick={onClose}>
                            Batal
                        </Button>
                        <Button type="submit" disabled={processing}>
                            {processing && <LoaderCircle className="h-4 w-4 animate-spin" />}
                            Simpan
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
