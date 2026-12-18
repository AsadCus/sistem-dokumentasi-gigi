import { AnnotationEditor } from '@/components/examination/annotation-editor';
import { AnnotationLayer } from '@/components/examination/annotation-layer';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { type Annotations, hasStrokes } from '@/lib/annotations';
import { sendJson } from '@/lib/http';
import { ChevronLeft, ChevronRight, Download, Eye, EyeOff, PenLine } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

export interface ViewablePhoto {
    id: number;
    url: string;
    thumb_url: string;
    notes: string | null;
    original_name: string | null;
    width: number | null;
    height: number | null;
    annotations?: Annotations | null;
    /** Flattened JPEG (photo with markings). */
    download_url?: string;
    /** Where to save markings; absent when they cannot be edited here. */
    annotations_url?: string;
    /** Where the photo sits, e.g. "pre / rahang atas". */
    location?: string;
}

interface PhotoLightboxProps {
    photos: ViewablePhoto[];
    index: number | null;
    onIndexChange: (index: number | null) => void;
    /** Called after markings were saved, so the page can reload its photo data. */
    onAnnotationsSaved?: () => void;
}

/** Full-size viewer with previous/next (buttons or arrow keys), markings, marking editor and download. */
export function PhotoLightbox({ photos, index, onIndexChange, onAnnotationsSaved }: PhotoLightboxProps) {
    const photo = index !== null ? photos[index] : null;
    const [showMarkings, setShowMarkings] = useState(true);
    const [editing, setEditing] = useState(false);
    const go = (step: number) => index !== null && onIndexChange((index + step + photos.length) % photos.length);

    useEffect(() => {
        if (index === null || editing) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'ArrowLeft') go(-1);
            if (event.key === 'ArrowRight') go(1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    const saveAnnotations = async (annotations: Annotations | null) => {
        if (!photo?.annotations_url) return;
        try {
            await sendJson('PUT', photo.annotations_url, { annotations: annotations ?? { strokes: [] } });
            toast.success(annotations ? 'Tanda pada foto disimpan.' : 'Tanda pada foto dihapus.');
            setEditing(false);
            setShowMarkings(true);
            onAnnotationsSaved?.();
        } catch (error) {
            toast.error((error as Error).message);
        }
    };

    const marked = hasStrokes(photo?.annotations);

    return (
        <>
            <Dialog open={photo !== null} onOpenChange={(open) => !open && onIndexChange(null)}>
                <DialogContent className="max-w-5xl gap-3 p-3 sm:p-4">
                    {photo && (
                        <>
                            <DialogTitle className="pr-8 text-sm font-medium">
                                Foto {index! + 1} dari {photos.length}
                                {photo.location && <span className="text-muted-foreground font-normal"> · {photo.location}</span>}
                            </DialogTitle>
                            <div className="bg-muted relative flex items-center justify-center overflow-hidden rounded-md">
                                <div className="relative">
                                    <img
                                        src={photo.url}
                                        alt={photo.notes ?? 'Foto pemeriksaan'}
                                        className="block max-h-[65vh] w-auto object-contain"
                                    />
                                    {showMarkings && (
                                        <AnnotationLayer annotations={photo.annotations} width={photo.width ?? 0} height={photo.height ?? 0} />
                                    )}
                                </div>
                                {photos.length > 1 && (
                                    <>
                                        <Button size="icon" variant="secondary" className="absolute left-2 opacity-90" onClick={() => go(-1)}>
                                            <ChevronLeft className="h-5 w-5" />
                                            <span className="sr-only">Foto sebelumnya</span>
                                        </Button>
                                        <Button size="icon" variant="secondary" className="absolute right-2 opacity-90" onClick={() => go(1)}>
                                            <ChevronRight className="h-5 w-5" />
                                            <span className="sr-only">Foto berikutnya</span>
                                        </Button>
                                    </>
                                )}
                            </div>
                            <DialogDescription className="text-foreground">
                                {photo.notes || <span className="text-muted-foreground">Tanpa catatan</span>}
                            </DialogDescription>
                            <div className="flex flex-wrap items-center gap-2">
                                {photo.annotations_url && (
                                    <Button size="sm" onClick={() => setEditing(true)}>
                                        <PenLine className="h-4 w-4" />
                                        {marked ? 'Ubah tanda' : 'Tandai'}
                                    </Button>
                                )}
                                {marked && (
                                    <Button size="sm" variant="outline" onClick={() => setShowMarkings((value) => !value)}>
                                        {showMarkings ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                        {showMarkings ? 'Sembunyikan tanda' : 'Tampilkan tanda'}
                                    </Button>
                                )}
                                {photo.download_url && (
                                    <Button size="sm" variant="outline" asChild className="ml-auto">
                                        <a href={photo.download_url} download>
                                            <Download className="h-4 w-4" />
                                            Unduh
                                        </a>
                                    </Button>
                                )}
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            {photo?.annotations_url && (
                <AnnotationEditor
                    open={editing}
                    imageUrl={photo.url}
                    initial={photo.annotations ?? null}
                    onClose={() => setEditing(false)}
                    onSave={saveAnnotations}
                />
            )}
        </>
    );
}
