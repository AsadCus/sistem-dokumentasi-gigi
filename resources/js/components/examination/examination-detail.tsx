import { AnnotationLayer } from '@/components/examination/annotation-layer';
import { type ViewablePhoto } from '@/components/examination/photo-lightbox';
import { CategoryBadge, CategoryDot } from '@/components/php-category';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatScore } from '@/lib/format';
import { cn } from '@/lib/utils';
import { type Respondent } from '@/types';
import { Folder } from 'lucide-react';

export type PhotoData = ViewablePhoto;

export interface FolderData {
    id: number;
    name: string;
    depth: number;
    php_score: string | null;
    php_category: string | null;
    photos: PhotoData[];
    children: FolderData[];
}

/** The shape of ExaminationDetailResource. */
export interface ExaminationDetail {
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

export interface PhpPoint {
    label: string | null;
    score: string | null;
    category: string | null;
}

/** Every photo in display order, with where it sits, for the lightbox. */
export function flattenPhotos(rootPhotos: PhotoData[], folders: FolderData[]): ViewablePhoto[] {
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

/** Compact PHP Index summary: "pre 2,1 Sedang · post 0,8 Baik", or the examination's own score. */
export function PhpPoints({ points, className }: { points: PhpPoint[]; className?: string }) {
    return (
        <div className={cn('flex flex-wrap gap-1.5', className)}>
            {points.map((point, index) => (
                <span key={index} className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs whitespace-nowrap">
                    {point.label && <span className="text-muted-foreground">{point.label}</span>}
                    <span className="font-medium">{formatScore(point.score)}</span>
                    {point.category && (
                        <span className="text-muted-foreground inline-flex items-center gap-1">
                            · <CategoryDot category={point.category} />
                            {point.category}
                        </span>
                    )}
                </span>
            ))}
        </div>
    );
}

export function FolderSection({ folder, onOpen }: { folder: FolderData; onOpen: (id: number) => void }) {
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
                    {folder.php_category && <CategoryBadge category={folder.php_category} className="ml-2" />}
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

export function PhotoThumbnails({ photos, onOpen }: { photos: PhotoData[]; onOpen: (id: number) => void }) {
    if (photos.length === 0) {
        return <p className="text-muted-foreground text-sm">Tidak ada foto langsung di folder ini.</p>;
    }

    return (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((photo) => (
                <button key={photo.id} type="button" onClick={() => onOpen(photo.id)} className="group text-left">
                    <div className="bg-muted aspect-[4/3] overflow-hidden rounded-lg border">
                        <div className="relative h-full w-full transition group-hover:scale-105">
                            <img
                                src={photo.thumb_url}
                                alt={photo.notes ?? 'Foto pemeriksaan'}
                                loading="lazy"
                                className="h-full w-full object-cover"
                            />
                            <AnnotationLayer annotations={photo.annotations} width={photo.width ?? 0} height={photo.height ?? 0} fit="cover" />
                        </div>
                    </div>
                    {photo.notes && <p className="mt-1 line-clamp-2 text-xs">{photo.notes}</p>}
                </button>
            ))}
        </div>
    );
}
