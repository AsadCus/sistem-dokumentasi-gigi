import { AnnotationLayer } from '@/components/examination/annotation-layer';
import { type ExaminationDetail, flattenPhotos, PhpPoints } from '@/components/examination/examination-detail';
import { PhotoLightbox } from '@/components/examination/photo-lightbox';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';
import examinationRoutes from '@/routes/examinations';
import { Link, router } from '@inertiajs/react';
import { CalendarDays, ExternalLink, ImageOff, MapPin, Pencil, X } from 'lucide-react';
import { useMemo, useState } from 'react';

/** Detail of the selected examination next to the Storage Data list (wide screens). */
export function ExaminationPanel({ detail, onClose }: { detail: ExaminationDetail; onClose: () => void }) {
    const { examination, respondent, folders, photos } = detail;
    const allPhotos = useMemo(() => flattenPhotos(photos, folders), [photos, folders]);
    const [viewing, setViewing] = useState<number | null>(null);
    const points =
        folders.length > 0
            ? folders.map((folder) => ({ label: folder.name, score: folder.php_score, category: folder.php_category }))
            : [{ label: null, score: examination.php_score, category: examination.php_category }];

    return (
        <aside className="bg-card sticky top-4 flex max-h-[calc(100vh-6rem)] flex-col overflow-hidden rounded-xl border">
            <div className="flex items-start gap-3 border-b p-4">
                <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-muted-foreground font-mono text-xs">{respondent.code}</p>
                    <h2 className="truncate text-lg font-semibold">{respondent.name}</h2>
                    <p className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
                        <span className="inline-flex items-center gap-1">
                            <CalendarDays className="h-3 w-3" />
                            {formatDate(examination.examined_at)}
                        </span>
                        <span>{examination.age} tahun</span>
                        <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {respondent.location.name}
                        </span>
                    </p>
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={onClose}>
                    <X className="h-4 w-4" />
                    <span className="sr-only">Tutup detail</span>
                </Button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
                <div className="space-y-1.5">
                    <p className="text-muted-foreground text-xs">PHP Index</p>
                    <PhpPoints points={points} />
                </div>

                {examination.notes && <p className="text-sm whitespace-pre-line">{examination.notes}</p>}

                {allPhotos.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2">
                        {allPhotos.map((photo, index) => (
                            <button key={photo.id} type="button" onClick={() => setViewing(index)} className="group text-left">
                                <div className="bg-muted aspect-[4/3] overflow-hidden rounded-md border">
                                    <div className="relative h-full w-full transition group-hover:scale-105">
                                        <img
                                            src={photo.thumb_url}
                                            alt={photo.notes ?? 'Foto pemeriksaan'}
                                            loading="lazy"
                                            className="h-full w-full object-cover"
                                        />
                                        <AnnotationLayer
                                            annotations={photo.annotations}
                                            width={photo.width ?? 0}
                                            height={photo.height ?? 0}
                                            fit="cover"
                                        />
                                    </div>
                                </div>
                                <p className="text-muted-foreground mt-0.5 truncate text-[11px]">
                                    {[photo.location, photo.notes].filter(Boolean).join(' · ') || ' '}
                                </p>
                            </button>
                        ))}
                    </div>
                ) : (
                    <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-lg border border-dashed py-8 text-sm">
                        <ImageOff className="h-5 w-5" />
                        Belum ada foto.
                    </div>
                )}
            </div>

            <div className="flex gap-2 border-t p-3">
                <Button asChild variant="outline" size="icon" className="shrink-0">
                    <Link href={examinationRoutes.edit.url(examination.id)} aria-label="Ubah pemeriksaan">
                        <Pencil className="h-4 w-4" />
                    </Link>
                </Button>
                <Button asChild variant="outline" className="flex-1">
                    <Link href={examinationRoutes.show.url(examination.id)}>
                        <ExternalLink className="h-4 w-4" />
                        Buka halaman pemeriksaan
                    </Link>
                </Button>
            </div>

            <PhotoLightbox
                photos={allPhotos}
                index={viewing}
                onIndexChange={setViewing}
                onAnnotationsSaved={() => router.reload({ only: ['selected'] })}
            />
        </aside>
    );
}
