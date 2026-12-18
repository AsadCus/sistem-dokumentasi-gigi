import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

/** Category labels in order, matched to the chart ramp (--php-ramp-1 lightest .. 4 strongest in light mode). */
const RAMP: Record<string, string> = {
    'Sangat Baik': 'var(--php-ramp-1)',
    Baik: 'var(--php-ramp-2)',
    Sedang: 'var(--php-ramp-3)',
    Buruk: 'var(--php-ramp-4)',
};

export function categoryColor(category: string): string | undefined {
    return RAMP[category];
}

/** A small swatch of the category's colour; decorative, so the label must always be shown next to it. */
export function CategoryDot({ category, className }: { category: string; className?: string }) {
    const color = categoryColor(category);

    return color ? (
        <span aria-hidden className={cn('inline-block size-2 shrink-0 rounded-full', className)} style={{ backgroundColor: color }} />
    ) : null;
}

export function CategoryBadge({ category, className }: { category: string; className?: string }) {
    return (
        <Badge variant="secondary" className={cn('gap-1.5 font-normal', className)}>
            <CategoryDot category={category} />
            {category}
        </Badge>
    );
}
