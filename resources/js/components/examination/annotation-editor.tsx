import { AnnotationLayer } from '@/components/examination/annotation-layer';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { addPoint, type Annotations, clampPoint, COLORS, type Point, SIZES, type Stroke } from '@/lib/annotations';
import { cn } from '@/lib/utils';
import { Eraser, LoaderCircle, Maximize, Redo2, Undo2, X } from 'lucide-react';
import { type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

interface AnnotationEditorProps {
    open: boolean;
    imageUrl: string;
    initial: Annotations | null;
    onClose: () => void;
    /** Receives the new markings (null when everything was erased). May be async; the editor shows a spinner until it settles. */
    onSave: (annotations: Annotations | null) => void | Promise<void>;
}

const MAX_ZOOM = 5;

interface View {
    scale: number;
    x: number;
    y: number;
}

/**
 * Full-screen free-hand drawing over a photo. One finger draws; two fingers zoom and move the photo
 * (mouse wheel zooms on a computer). Colours and thicknesses are presets.
 */
export function AnnotationEditor({ open, imageUrl, initial, onClose, onSave }: AnnotationEditorProps) {
    const [strokes, setStrokes] = useState<Stroke[]>(initial?.strokes ?? []);
    const [redo, setRedo] = useState<Stroke[]>([]);
    const [color, setColor] = useState<string>(COLORS[0].value);
    const [size, setSize] = useState<number>(SIZES[1].value);
    const [live, setLive] = useState<Stroke | null>(null);
    const [view, setView] = useState<View>({ scale: 1, x: 0, y: 0 });
    const [natural, setNatural] = useState({ width: 0, height: 0 });
    const [saving, setSaving] = useState(false);
    const [changed, setChanged] = useState(false);

    const image = useRef<HTMLImageElement>(null);
    // The stroke being drawn lives in a ref (read by pointer handlers) and in state (for rendering).
    const liveRef = useRef<Stroke | null>(null);
    const setLiveStroke = (stroke: Stroke | null) => {
        liveRef.current = stroke;
        setLive(stroke);
    };
    const pointers = useRef(new Map<number, { x: number; y: number }>());
    const drawingPointer = useRef<number | null>(null);
    const gesture = useRef<{ distance: number; midX: number; midY: number; view: View } | null>(null);

    // Start from the saved markings each time the editor opens.
    useEffect(() => {
        if (open) {
            // Toasts sit above dialogs and would cover the Batal/Simpan bar.
            toast.dismiss();
            setStrokes(initial?.strokes ?? []);
            setRedo([]);
            liveRef.current = null;
            setLive(null);
            setView({ scale: 1, x: 0, y: 0 });
            setChanged(false);
        }
    }, [open, initial]);

    const toImagePoint = (clientX: number, clientY: number): Point => {
        const rect = image.current!.getBoundingClientRect();
        return clampPoint((clientX - rect.left) / rect.width, (clientY - rect.top) / rect.height);
    };

    const commitLive = () => {
        const finished = liveRef.current;
        if (finished && finished.points.length > 0) {
            setStrokes((existing) => [...existing, finished]);
            setRedo([]);
            setChanged(true);
        }
        setLiveStroke(null);
        drawingPointer.current = null;
    };

    const startGesture = () => {
        const [a, b] = [...pointers.current.values()];
        gesture.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), midX: (a.x + b.x) / 2, midY: (a.y + b.y) / 2, view };
    };

    const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (!image.current) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

        if (pointers.current.size === 1) {
            drawingPointer.current = event.pointerId;
            setLiveStroke({ color, size, points: [toImagePoint(event.clientX, event.clientY)] });
        } else if (pointers.current.size === 2) {
            // A second finger means zoom/pan: drop the stroke the first finger just started.
            drawingPointer.current = null;
            setLiveStroke(null);
            startGesture();
        }
    };

    const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (!pointers.current.has(event.pointerId)) return;
        pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

        if (drawingPointer.current === event.pointerId) {
            const current = liveRef.current;
            if (current) {
                const points = addPoint(current.points, toImagePoint(event.clientX, event.clientY), 0.003 / view.scale);
                if (points !== current.points) setLiveStroke({ ...current, points });
            }
        } else if (pointers.current.size === 2 && gesture.current) {
            const [a, b] = [...pointers.current.values()];
            const start = gesture.current;
            const scale = Math.min(MAX_ZOOM, Math.max(1, start.view.scale * (Math.hypot(a.x - b.x, a.y - b.y) / start.distance)));
            const midX = (a.x + b.x) / 2;
            const midY = (a.y + b.y) / 2;
            setView(scale === 1 ? { scale: 1, x: 0, y: 0 } : { scale, x: start.view.x + (midX - start.midX), y: start.view.y + (midY - start.midY) });
        }
    };

    const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
        pointers.current.delete(event.pointerId);
        if (drawingPointer.current === event.pointerId) {
            commitLive();
        }
        if (pointers.current.size < 2) {
            gesture.current = null;
        }
    };

    const onWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
        const scale = Math.min(MAX_ZOOM, Math.max(1, view.scale * (event.deltaY < 0 ? 1.15 : 1 / 1.15)));
        setView(scale === 1 ? { scale: 1, x: 0, y: 0 } : { ...view, scale });
    };

    const undo = () => {
        const last = strokes[strokes.length - 1];
        if (!last) return;
        setStrokes(strokes.slice(0, -1));
        setRedo([...redo, last]);
        setChanged(true);
    };

    const redoLast = () => {
        const last = redo[redo.length - 1];
        if (!last) return;
        setRedo(redo.slice(0, -1));
        setStrokes([...strokes, last]);
        setChanged(true);
    };

    const clear = () => {
        if (strokes.length === 0) return;
        setRedo([...strokes].reverse());
        setStrokes([]);
        setChanged(true);
    };

    const close = () => {
        if (changed && !window.confirm('Buang coretan yang belum disimpan?')) return;
        onClose();
    };

    const save = async () => {
        setSaving(true);
        try {
            await onSave(strokes.length > 0 ? { strokes } : null);
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(value) => !value && close()}>
            <DialogContent
                className="flex h-[100dvh] w-screen max-w-none translate-x-[-50%] translate-y-[-50%] flex-col gap-0 rounded-none border-0 bg-neutral-950 p-0 text-white sm:rounded-none [&>button:last-child]:hidden"
                onPointerDownOutside={(event) => event.preventDefault()}
            >
                <div className="flex items-center gap-2 px-3 pt-[env(safe-area-inset-top)]">
                    <Button variant="ghost" className="text-white hover:bg-white/10 hover:text-white" onClick={close}>
                        <X className="h-5 w-5" />
                        Batal
                    </Button>
                    <div className="min-w-0 flex-1 py-3 text-center">
                        <DialogTitle className="text-sm font-medium">Tandai foto</DialogTitle>
                        <DialogDescription className="text-xs text-white/60">1 jari gambar · 2 jari zoom</DialogDescription>
                    </div>
                    <Button onClick={save} disabled={saving || !changed} className="bg-white text-neutral-900 hover:bg-white/90">
                        {saving && <LoaderCircle className="h-4 w-4 animate-spin" />}
                        Simpan
                    </Button>
                </div>

                <div
                    className="relative flex min-h-0 flex-1 touch-none items-center justify-center overflow-hidden select-none"
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerEnd}
                    onPointerCancel={onPointerEnd}
                    onWheel={onWheel}
                >
                    <div
                        className="relative max-h-full max-w-full"
                        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`, transformOrigin: 'center center' }}
                    >
                        <img
                            ref={image}
                            src={imageUrl}
                            alt="Foto yang ditandai"
                            draggable={false}
                            onLoad={(event) => setNatural({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
                            className="block max-h-[calc(100dvh-11rem)] max-w-[100vw] object-contain"
                        />
                        <AnnotationLayer annotations={{ strokes }} liveStroke={live} width={natural.width} height={natural.height} />
                    </div>
                    {view.scale > 1 && (
                        <Button
                            size="sm"
                            variant="secondary"
                            className="absolute top-3 right-3 opacity-90"
                            onPointerDown={(event) => event.stopPropagation()}
                            onClick={() => setView({ scale: 1, x: 0, y: 0 })}
                        >
                            <Maximize className="h-4 w-4" />
                            {Math.round(view.scale * 100)}%
                        </Button>
                    )}
                </div>

                <div className="space-y-3 px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
                    <div className="flex items-center justify-center gap-3" role="radiogroup" aria-label="Warna">
                        {COLORS.map((option) => (
                            <button
                                key={option.value}
                                type="button"
                                role="radio"
                                aria-checked={color === option.value}
                                aria-label={option.label}
                                onClick={() => setColor(option.value)}
                                className={cn(
                                    'h-9 w-9 rounded-full border-2 border-white/30 transition',
                                    color === option.value && 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-neutral-950',
                                )}
                                style={{ backgroundColor: option.value }}
                            />
                        ))}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1" role="radiogroup" aria-label="Ketebalan">
                            {SIZES.map((option, index) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={size === option.value}
                                    aria-label={option.label}
                                    onClick={() => setSize(option.value)}
                                    className={cn(
                                        'flex h-10 w-10 items-center justify-center rounded-md',
                                        size === option.value ? 'bg-white/20' : 'hover:bg-white/10',
                                    )}
                                >
                                    <span className="rounded-full" style={{ width: 4 + index * 5, height: 4 + index * 5, backgroundColor: color }} />
                                </button>
                            ))}
                        </div>
                        <div className="flex items-center gap-1">
                            <IconButton label="Urungkan" onClick={undo} disabled={strokes.length === 0}>
                                <Undo2 className="h-5 w-5" />
                            </IconButton>
                            <IconButton label="Ulangi" onClick={redoLast} disabled={redo.length === 0}>
                                <Redo2 className="h-5 w-5" />
                            </IconButton>
                            <IconButton label="Hapus semua coretan" onClick={clear} disabled={strokes.length === 0}>
                                <Eraser className="h-5 w-5" />
                            </IconButton>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
    return (
        <button
            type="button"
            aria-label={label}
            title={label}
            onClick={onClick}
            disabled={disabled}
            className="flex h-10 w-10 items-center justify-center rounded-md hover:bg-white/10 disabled:opacity-30"
        >
            {children}
        </button>
    );
}
