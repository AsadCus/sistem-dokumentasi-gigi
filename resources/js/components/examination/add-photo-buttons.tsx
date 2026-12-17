import { Button } from '@/components/ui/button';
import { Camera, ImagePlus } from 'lucide-react';
import { useRef } from 'react';

/** "Kamera" opens the phone camera directly; "Galeri" picks one or more existing photos. */
export function AddPhotoButtons({ onFiles, size = 'sm' }: { onFiles: (files: File[]) => void; size?: 'sm' | 'default' }) {
    const camera = useRef<HTMLInputElement>(null);
    const gallery = useRef<HTMLInputElement>(null);

    const handle = (input: HTMLInputElement | null) => {
        if (input?.files?.length) {
            onFiles(Array.from(input.files));
            input.value = '';
        }
    };

    return (
        <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size={size} onClick={() => camera.current?.click()}>
                <Camera className="h-4 w-4" />
                Kamera
            </Button>
            <Button type="button" variant="outline" size={size} onClick={() => gallery.current?.click()}>
                <ImagePlus className="h-4 w-4" />
                Galeri
            </Button>
            <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handle(e.currentTarget)} />
            <input ref={gallery} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handle(e.currentTarget)} />
        </div>
    );
}
