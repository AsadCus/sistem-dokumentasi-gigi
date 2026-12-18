import { AddPhotoButtons } from '@/components/examination/add-photo-buttons';
import { type MoveTarget, PhotoCard } from '@/components/examination/photo-card';
import { FormField } from '@/components/form-field';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { childFolders, type DraftFolder, type DraftPhoto, folderDepth, photosIn } from '@/lib/examination-draft';
import { phpCategory } from '@/lib/php-index';
import { cn } from '@/lib/utils';
import { ArrowDown, ArrowUp, Folder, FolderPlus, Trash2 } from 'lucide-react';

/** Everything a folder card needs to read and change the draft; passed down the tree unchanged. */
export interface FolderTreeHandlers {
    folders: DraftFolder[];
    photos: DraftPhoto[];
    maxDepth: number;
    suggestions: string[];
    moveTargetsFor: (photo: DraftPhoto) => MoveTarget[];
    folderError: (key: string, field: 'name' | 'php_score' | 'parent_key') => string | undefined;
    photoError: (key: string) => string | undefined;
    updateFolder: (key: string, changes: Partial<DraftFolder>) => void;
    addFolder: (parentKey: string | null) => void;
    removeFolder: (key: string) => void;
    reorderFolder: (key: string, direction: -1 | 1) => void;
    addPhotos: (files: File[], folderKey: string | null) => void;
    updatePhoto: (key: string, changes: Partial<DraftPhoto>) => void;
    reorderPhoto: (key: string, direction: -1 | 1) => void;
    removePhoto: (key: string) => void;
    retryPhoto: (key: string) => void;
    annotatePhoto: (key: string) => void;
}

export function PhotoGrid({ folderKey, tree }: { folderKey: string | null; tree: FolderTreeHandlers }) {
    const photos = photosIn(tree.photos, folderKey);

    if (photos.length === 0) {
        return null;
    }

    return (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {photos.map((photo) => (
                <PhotoCard
                    key={photo.key}
                    photo={photo}
                    moveTargets={tree.moveTargetsFor(photo)}
                    error={tree.photoError(photo.key)}
                    onNotesChange={(notes) => tree.updatePhoto(photo.key, { notes })}
                    onMove={(target) => tree.updatePhoto(photo.key, { folderKey: target })}
                    onReorder={(direction) => tree.reorderPhoto(photo.key, direction)}
                    onRemove={() => tree.removePhoto(photo.key)}
                    onRetry={() => tree.retryPhoto(photo.key)}
                    onAnnotate={() => tree.annotatePhoto(photo.key)}
                    onDimensions={(width, height) => tree.updatePhoto(photo.key, { width, height })}
                />
            ))}
        </div>
    );
}

export function FolderCard({ folder, tree }: { folder: DraftFolder; tree: FolderTreeHandlers }) {
    const depth = folderDepth(tree.folders, folder.key);
    const children = childFolders(tree.folders, folder.key);
    const photoCount = photosIn(tree.photos, folder.key).length;
    const category = phpCategory(folder.phpScore);
    const nameId = `folder-${folder.key}-name`;
    const scoreId = `folder-${folder.key}-php`;

    return (
        <div className={cn('space-y-4 rounded-xl border p-3 sm:p-4', depth === 1 ? 'bg-muted/30' : 'bg-background')}>
            <div className="flex items-start gap-2">
                <Folder className="text-muted-foreground mt-2.5 h-5 w-5 shrink-0" />
                <div className="grid flex-1 gap-3 sm:grid-cols-[1fr_11rem]">
                    <FormField
                        label={depth === 1 ? 'Nama folder' : `Nama subfolder (level ${depth})`}
                        htmlFor={nameId}
                        required
                        error={tree.folderError(folder.key, 'name') ?? tree.folderError(folder.key, 'parent_key')}
                    >
                        <Input
                            id={nameId}
                            value={folder.name}
                            onChange={(e) => tree.updateFolder(folder.key, { name: e.target.value })}
                            placeholder="Misalnya pre"
                        />
                        {depth === 1 && (
                            <div className="flex flex-wrap gap-1.5">
                                {tree.suggestions.map((suggestion) => (
                                    <button
                                        key={suggestion}
                                        type="button"
                                        onClick={() => tree.updateFolder(folder.key, { name: suggestion })}
                                        className={cn(
                                            'rounded-full border px-2.5 py-0.5 text-xs',
                                            folder.name === suggestion ? 'bg-primary text-primary-foreground' : 'hover:bg-muted',
                                        )}
                                    >
                                        {suggestion}
                                    </button>
                                ))}
                            </div>
                        )}
                    </FormField>
                    {depth === 1 && (
                        <FormField
                            label="PHP Index"
                            htmlFor={scoreId}
                            error={tree.folderError(folder.key, 'php_score')}
                            hint="Skor 0 sampai 5 untuk folder ini. Boleh diisi nanti."
                        >
                            <Input
                                id={scoreId}
                                type="number"
                                inputMode="decimal"
                                min={0}
                                max={5}
                                step={0.01}
                                value={folder.phpScore}
                                onChange={(e) => tree.updateFolder(folder.key, { phpScore: e.target.value })}
                                placeholder="0 - 5"
                            />
                            {category && (
                                <Badge variant="secondary" className="w-fit font-normal">
                                    {category}
                                </Badge>
                            )}
                        </FormField>
                    )}
                </div>
                <div className="flex flex-col gap-1">
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => tree.reorderFolder(folder.key, -1)}>
                        <ArrowUp className="h-4 w-4" />
                        <span className="sr-only">Naikkan folder</span>
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => tree.reorderFolder(folder.key, 1)}>
                        <ArrowDown className="h-4 w-4" />
                        <span className="sr-only">Turunkan folder</span>
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive h-8 w-8"
                        onClick={() => tree.removeFolder(folder.key)}
                    >
                        <Trash2 className="h-4 w-4" />
                        <span className="sr-only">Hapus folder</span>
                    </Button>
                </div>
            </div>

            <PhotoGrid folderKey={folder.key} tree={tree} />

            {children.length > 0 && (
                <div className="space-y-3 border-l-2 pl-3 sm:pl-4">
                    {children.map((child) => (
                        <FolderCard key={child.key} folder={child} tree={tree} />
                    ))}
                </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
                <AddPhotoButtons onFiles={(files) => tree.addPhotos(files, folder.key)} />
                {depth < tree.maxDepth && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => tree.addFolder(folder.key)}>
                        <FolderPlus className="h-4 w-4" />
                        Subfolder
                    </Button>
                )}
                <span className="text-muted-foreground ml-auto text-xs">{photoCount} foto</span>
            </div>
        </div>
    );
}
