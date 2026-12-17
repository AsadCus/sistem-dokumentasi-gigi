import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { useEffect } from 'react';

export interface ViewablePhoto {
    id: number;
    url: string;
    thumb_url: string;
    notes: string | null;
    original_name: string | null;
    width: number | null;
    height: number | null;
    /** Where the photo sits, e.g. "pre / rahang atas". */
    location?: string;
}

interface PhotoLightboxProps {
    photos: ViewablePhoto[];
    index: number | null;
    onIndexChange: (index: number | null) => void;
}

/** Full-size viewer with previous/next (buttons or arrow keys). */
export function PhotoLightbox({ photos, index, onIndexChange }: PhotoLightboxProps) {
    const photo = index !== null ? photos[index] : null;
    const go = (step: number) => index !== null && onIndexChange((index + step + photos.length) % photos.length);

    useEffect(() => {
        if (index === null) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'ArrowLeft') go(-1);
            if (event.key === 'ArrowRight') go(1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    return (
        <Dialog open={photo !== null} onOpenChange={(open) => !open && onIndexChange(null)}>
            <DialogContent className="max-w-5xl gap-3 p-3 sm:p-4">
                {photo && (
                    <>
                        <DialogTitle className="pr-8 text-sm font-medium">
                            Foto {index! + 1} dari {photos.length}
                            {photo.location && <span className="text-muted-foreground font-normal"> · {photo.location}</span>}
                        </DialogTitle>
                        <div className="bg-muted relative flex items-center justify-center overflow-hidden rounded-md">
                            <img src={photo.url} alt={photo.notes ?? 'Foto pemeriksaan'} className="max-h-[70vh] w-auto object-contain" />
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
                        <div className="flex items-start justify-between gap-3">
                            <DialogDescription className="text-foreground">
                                {photo.notes || <span className="text-muted-foreground">Tanpa catatan</span>}
                            </DialogDescription>
                            <a
                                href={photo.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-muted-foreground hover:text-foreground inline-flex shrink-0 items-center gap-1 text-xs"
                            >
                                Buka ukuran penuh
                                <ExternalLink className="h-3 w-3" />
                            </a>
                        </div>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
