import { AnnotationLayer } from '@/components/examination/annotation-layer';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { hasStrokes } from '@/lib/annotations';
import { type DraftPhoto } from '@/lib/examination-draft';
import { cn } from '@/lib/utils';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, FolderInput, LoaderCircle, MoreVertical, PenLine, RotateCw, Trash2 } from 'lucide-react';

export interface MoveTarget {
    key: string | null;
    label: string;
}

interface PhotoCardProps {
    photo: DraftPhoto;
    moveTargets: MoveTarget[];
    error?: string;
    onNotesChange: (notes: string) => void;
    onMove: (folderKey: string | null) => void;
    onReorder: (direction: -1 | 1) => void;
    onRemove: () => void;
    onRetry: () => void;
    onAnnotate: () => void;
    onDimensions: (width: number, height: number) => void;
}

export function PhotoCard({
    photo,
    moveTargets,
    error,
    onNotesChange,
    onMove,
    onReorder,
    onRemove,
    onRetry,
    onAnnotate,
    onDimensions,
}: PhotoCardProps) {
    const busy = photo.status === 'queued' || photo.status === 'uploading';

    return (
        <div className={cn('bg-card overflow-hidden rounded-lg border', (photo.status === 'error' || error) && 'border-destructive')}>
            <div className="bg-muted relative aspect-[4/3]">
                <button type="button" onClick={onAnnotate} className="block h-full w-full" aria-label="Tandai foto">
                    <img
                        src={photo.previewUrl}
                        alt={photo.notes || photo.originalName || 'Foto pemeriksaan'}
                        onLoad={(event) => !photo.width && onDimensions(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)}
                        className="h-full w-full object-cover"
                    />
                    <AnnotationLayer annotations={photo.annotations} width={photo.width} height={photo.height} fit="cover" />
                </button>
                {hasStrokes(photo.annotations) && (
                    <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white">
                        <PenLine className="h-3 w-3" />
                        Ditandai
                    </span>
                )}

                {busy && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/45 text-white">
                        <LoaderCircle className="h-6 w-6 animate-spin" />
                        <span className="text-xs">{photo.status === 'queued' ? 'Menunggu...' : `Mengunggah ${photo.progress}%`}</span>
                        <div className="h-1 w-2/3 overflow-hidden rounded bg-white/30">
                            <div className="h-full bg-white transition-all" style={{ width: `${photo.progress}%` }} />
                        </div>
                    </div>
                )}
                {photo.status === 'done' && <CheckCircle2 className="absolute top-2 left-2 h-5 w-5 rounded-full bg-white text-green-600" />}
                {photo.status === 'error' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/55 p-3 text-center text-white">
                        <AlertCircle className="h-5 w-5" />
                        <span className="text-xs">{photo.error}</span>
                        <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
                            <RotateCw className="h-3.5 w-3.5" />
                            Coba lagi
                        </Button>
                    </div>
                )}

                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button type="button" size="icon" variant="secondary" className="absolute top-2 right-2 h-8 w-8 opacity-90">
                            <MoreVertical className="h-4 w-4" />
                            <span className="sr-only">Aksi foto</span>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                        <DropdownMenuItem onSelect={onAnnotate}>
                            <PenLine className="h-4 w-4" />
                            Tandai foto
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={() => onReorder(-1)}>
                            <ArrowLeft className="h-4 w-4" />
                            Geser ke kiri
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => onReorder(1)}>
                            <ArrowRight className="h-4 w-4" />
                            Geser ke kanan
                        </DropdownMenuItem>
                        {moveTargets.length > 0 && (
                            <>
                                <DropdownMenuSeparator />
                                <DropdownMenuLabel className="flex items-center gap-2 text-xs font-normal">
                                    <FolderInput className="h-3.5 w-3.5" />
                                    Pindah ke folder
                                </DropdownMenuLabel>
                                {moveTargets.map((target) => (
                                    <DropdownMenuItem key={target.key ?? 'root'} onSelect={() => onMove(target.key)} className="pl-8">
                                        <span className="truncate">{target.label}</span>
                                    </DropdownMenuItem>
                                ))}
                            </>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onSelect={onRemove} className="text-destructive focus:text-destructive">
                            <Trash2 className="h-4 w-4" />
                            Hapus foto
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
            <div className="space-y-1 p-2">
                <Input
                    value={photo.notes}
                    onChange={(e) => onNotesChange(e.target.value)}
                    placeholder="Catatan foto (opsional)"
                    aria-label="Catatan foto"
                    className="h-9"
                />
                <InputError message={error} className="text-xs" />
            </div>
        </div>
    );
}
