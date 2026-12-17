import { type ViewablePhoto, PhotoLightbox } from '@/components/examination/photo-lightbox';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { formatDate, formatScore } from '@/lib/format';
import examinationRoutes from '@/routes/examinations';
import respondentRoutes from '@/routes/respondents';
import { type BreadcrumbItem, type Respondent, type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { CalendarDays, CheckCircle2, Folder, ImageOff, MapPin, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';

type PhotoData = ViewablePhoto;

interface FolderData {
    id: number;
    name: string;
    depth: number;
    php_score: string | null;
    php_category: string | null;
    photos: PhotoData[];
    children: FolderData[];
}

interface Props {
    examination: {
        id: number;
        examined_at: string;
        age: number;
        php_score: string | null;
        php_category: string | null;
        notes: string | null;
        created_by: string | null;
        photos_count: number;
        folders_count: number;
    };
    respondent: Respondent;
    folders: FolderData[];
    photos: PhotoData[];
}

/** Every photo in display order, with where it sits, for the lightbox. */
function flattenPhotos(rootPhotos: PhotoData[], folders: FolderData[]): ViewablePhoto[] {
    const result: ViewablePhoto[] = rootPhotos.map((photo) => ({ ...photo, location: undefined }));
    const walk = (items: FolderData[], path: string[]) =>
        items.forEach((folder) => {
            const folderPath = [...path, folder.name];
            folder.photos.forEach((photo) => result.push({ ...photo, location: folderPath.join(' / ') }));
            walk(folder.children, folderPath);
        });
    walk(folders, []);

    return result;
}

export default function ExaminationShow({ examination, respondent, folders, photos }: Props) {
    const { flash } = usePage<SharedData>().props;
    const allPhotos = useMemo(() => flattenPhotos(photos, folders), [photos, folders]);
    const [viewing, setViewing] = useState<number | null>(null);
    const open = (id: number) => setViewing(allPhotos.findIndex((photo) => photo.id === id));

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Responden', href: respondentRoutes.index.url() },
        { title: respondent.code, href: respondentRoutes.show.url(respondent.id) },
        { title: formatDate(examination.examined_at), href: examinationRoutes.show.url(examination.id) },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Pemeriksaan ${respondent.name} ${formatDate(examination.examined_at)}`} />

            <div className="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-6">
                {flash.success && (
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

            <PhotoLightbox photos={allPhotos} index={viewing} onIndexChange={setViewing} />
        </AppLayout>
    );
}

function FolderSection({ folder, onOpen }: { folder: FolderData; onOpen: (id: number) => void }) {
    const body = (
        <div className="space-y-4">
            <PhotoThumbnails photos={folder.photos} onOpen={onOpen} />
            {folder.children.length > 0 && (
                <div className="space-y-4 border-l-2 pl-4">
                    {folder.children.map((child) => (
                        <FolderSection key={child.id} folder={child} onOpen={onOpen} />
                    ))}
                </div>
            )}
        </div>
    );

    const title = (
        <span className="inline-flex flex-wrap items-center gap-2">
            <Folder className="text-muted-foreground h-4 w-4" />
            {folder.name}
            {folder.depth === 1 && (
                <span className="text-muted-foreground text-sm font-normal">
                    PHP Index {formatScore(folder.php_score)}
                    {folder.php_category && (
                        <Badge variant="secondary" className="ml-2 font-normal">
                            {folder.php_category}
                        </Badge>
                    )}
                </span>
            )}
        </span>
    );

    if (folder.depth > 1) {
        return (
            <div className="space-y-3">
                <p className="font-medium">{title}</p>
                {body}
            </div>
        );
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-base">{title}</CardTitle>
            </CardHeader>
            <CardContent>{body}</CardContent>
        </Card>
    );
}

function PhotoThumbnails({ photos, onOpen }: { photos: PhotoData[]; onOpen: (id: number) => void }) {
    if (photos.length === 0) {
        return <p className="text-muted-foreground text-sm">Tidak ada foto langsung di folder ini.</p>;
    }

    return (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((photo) => (
                <button key={photo.id} type="button" onClick={() => onOpen(photo.id)} className="group text-left">
                    <div className="bg-muted aspect-[4/3] overflow-hidden rounded-lg border">
                        <img
                            src={photo.thumb_url}
                            alt={photo.notes ?? 'Foto pemeriksaan'}
                            loading="lazy"
                            className="h-full w-full object-cover transition group-hover:scale-105"
                        />
                    </div>
                    {photo.notes && <p className="mt-1 line-clamp-2 text-xs">{photo.notes}</p>}
                </button>
            ))}
        </div>
    );
}
