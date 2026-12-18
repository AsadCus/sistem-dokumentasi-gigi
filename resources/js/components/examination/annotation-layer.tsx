import { type Annotations, type Stroke, svgPoints } from '@/lib/annotations';
import { cn } from '@/lib/utils';

interface AnnotationLayerProps {
    annotations: Annotations | null | undefined;
    /** Natural size of the photo; only the aspect ratio matters. */
    width: number;
    height: number;
    /** Match the image's object-fit: "cover" for cropped thumbnails, "contain" when the whole photo shows. */
    fit?: 'cover' | 'contain';
    /** A stroke still being drawn, shown on top. */
    liveStroke?: Stroke | null;
    className?: string;
}

/** Draws the markings over a photo. Place it absolutely over an image with the same box. */
export function AnnotationLayer({ annotations, width, height, fit = 'contain', liveStroke, className }: AnnotationLayerProps) {
    const strokes = [...(annotations?.strokes ?? []), ...(liveStroke ? [liveStroke] : [])];

    if (strokes.length === 0 || !width || !height) {
        return null;
    }

    return (
        <svg
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio={fit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet'}
            className={cn('pointer-events-none absolute inset-0 h-full w-full', className)}
            aria-hidden
        >
            {strokes.map((stroke, index) =>
                stroke.points.length === 1 ? (
                    <circle
                        key={index}
                        cx={stroke.points[0][0] * width}
                        cy={stroke.points[0][1] * height}
                        r={(stroke.size * width) / 2}
                        fill={stroke.color}
                    />
                ) : (
                    <polyline
                        key={index}
                        points={svgPoints(stroke, width, height)}
                        fill="none"
                        stroke={stroke.color}
                        strokeWidth={stroke.size * width}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                ),
            )}
        </svg>
    );
}
