import { ConfirmDialog } from '@/components/confirm-dialog';
import { type ExaminationDetail, flattenPhotos, FolderSection, PhotoThumbnails } from '@/components/examination/examination-detail';
import { PhotoLightbox } from '@/components/examination/photo-lightbox';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { formatDate, formatScore } from '@/lib/format';
import examinationRoutes from '@/routes/examinations';
import respondentRoutes from '@/routes/respondents';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { CalendarDays, CheckCircle2, ImageOff, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

export default function ExaminationShow({ examination, respondent, folders, photos }: ExaminationDetail) {
    const { flash } = usePage<SharedData>().props;
    const allPhotos = useMemo(() => flattenPhotos(photos, folders), [photos, folders]);
    const [viewing, setViewing] = useState<number | null>(null);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const open = (id: number) => setViewing(allPhotos.findIndex((photo) => photo.id === id));

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Storage Data', href: examinationRoutes.index.url() },
        { title: respondent.code, href: respondentRoutes.show.url(respondent.id) },
        { title: formatDate(examination.examined_at), href: examinationRoutes.show.url(examination.id) },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Pemeriksaan ${respondent.name} ${formatDate(examination.examined_at)}`} />

            <div className="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-6">
                {flash.created && flash.success && (
                    <div className="flex flex-col gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-green-900 sm:flex-row sm:items-center dark:border-green-900 dark:bg-green-950 dark:text-green-100">
                        <CheckCircle2 className="h-6 w-6 shrink-0" />
                        <div className="flex-1">
                            <p className="font-medium">{flash.success}</p>
                            <p className="text-sm opacity-80">
                                {examination.photos_count} foto dalam {examination.folders_count} folder tersimpan dengan aman.
                            </p>
                        </div>
                        <Button asChild variant="outline" className="bg-white/70 dark:bg-transparent">
                            <Link href={examinationRoutes.create.url()}>
                                <Plus className="h-4 w-4" />
                                Pemeriksaan berikutnya
                            </Link>
                        </Button>
                    </div>
                )}

                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                        <Link href={respondentRoutes.show.url(respondent.id)} className="text-muted-foreground font-mono text-sm hover:underline">
                            {respondent.code}
                        </Link>
                        <h1 className="text-2xl font-semibold tracking-tight">{respondent.name}</h1>
                        <p className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                            <span className="inline-flex items-center gap-1">
                                <CalendarDays className="h-3.5 w-3.5" />
                                {formatDate(examination.examined_at)}
                            </span>
                            <span>Umur {examination.age} tahun</span>
                            <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5" />
                                {respondent.location.name}
                            </span>
                            {examination.created_by && <span>Dicatat oleh {examination.created_by}</span>}
                        </p>
                        {examination.notes && <p className="pt-2 text-sm whitespace-pre-line">{examination.notes}</p>}
                    </div>
                    <div className="flex shrink-0 gap-2">
                        <Button asChild variant="outline">
                            <Link href={examinationRoutes.edit.url(examination.id)}>
                                <Pencil className="h-4 w-4" />
                                Ubah
                            </Link>
                        </Button>
                        <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setConfirmingDelete(true)}>
                            <Trash2 className="h-4 w-4" />
                            Hapus
                        </Button>
                    </div>
                </div>

                {folders.length === 0 && (
                    <div className="w-fit rounded-lg border px-4 py-3">
                        <p className="text-muted-foreground text-xs">PHP Index</p>
                        <p className="text-lg font-semibold">
                            {formatScore(examination.php_score)}
                            {examination.php_category && (
                                <Badge variant="secondary" className="ml-2 align-middle font-normal">
                                    {examination.php_category}
                                </Badge>
                            )}
                        </p>
                    </div>
                )}

                {photos.length > 0 && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Foto pemeriksaan</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <PhotoThumbnails photos={photos} onOpen={open} />
                        </CardContent>
                    </Card>
                )}

                {folders.map((folder) => (
                    <FolderSection key={folder.id} folder={folder} onOpen={open} />
                ))}

                {allPhotos.length === 0 && (
                    <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-xl border border-dashed py-12 text-sm">
                        <ImageOff className="h-6 w-6" />
                        Belum ada foto untuk pemeriksaan ini.
                    </div>
                )}
            </div>

            <PhotoLightbox
                photos={allPhotos}
                index={viewing}
                onIndexChange={setViewing}
                onAnnotationsSaved={() => router.reload({ only: ['photos', 'folders'] })}
            />

            <ConfirmDialog
                open={confirmingDelete}
                onOpenChange={setConfirmingDelete}
                title="Hapus pemeriksaan?"
                description="Pemeriksaan ini beserta foto-fotonya disembunyikan dari aplikasi. Datanya tidak dihapus permanen dari database."
                processing={deleting}
                onConfirm={() =>
                    router.delete(examinationRoutes.destroy.url(examination.id), {
                        onStart: () => setDeleting(true),
                        onFinish: () => setDeleting(false),
                    })
                }
            />
        </AppLayout>
    );
}
