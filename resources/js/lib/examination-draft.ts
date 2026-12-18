import { type Annotations, hasStrokes } from '@/lib/annotations';

/**
 * Client-side model of an examination being entered: a flat list of folders
 * (each pointing at its parent by key) and a flat list of photos (each pointing
 * at a folder by key, or null for photos directly on the examination).
 */

export interface DraftFolder {
    key: string;
    /** Database id of a folder that already exists (edit form); null for a new one. */
    id: number | null;
    parentKey: string | null;
    name: string;
    phpScore: string;
}

export type PhotoStatus = 'queued' | 'uploading' | 'done' | 'error';

export interface DraftPhoto {
    key: string;
    /** Database id of a saved photo (edit form); null for a new upload. */
    id: number | null;
    folderKey: string | null;
    /** The picked file, for new photos only. */
    file: File | null;
    originalName: string | null;
    /** Small image for the card. */
    previewUrl: string;
    /** Full-size image for the marking editor. */
    imageUrl: string;
    /** Natural size of the preview, known once it has loaded; needed to draw markings over it. */
    width: number;
    height: number;
    annotations: Annotations | null;
    notes: string;
    status: PhotoStatus;
    progress: number;
    token: string | null;
    error: string | null;
}

export interface Draft {
    folders: DraftFolder[];
    photos: DraftPhoto[];
}

let counter = 0;

export function newKey(prefix: string): string {
    counter += 1;

    return `${prefix}${Date.now().toString(36)}${counter}`;
}

export function childFolders(folders: DraftFolder[], parentKey: string | null): DraftFolder[] {
    return folders.filter((folder) => folder.parentKey === parentKey);
}

export function photosIn(photos: DraftPhoto[], folderKey: string | null): DraftPhoto[] {
    return photos.filter((photo) => photo.folderKey === folderKey);
}

/** 1 for a folder directly on the examination. */
export function folderDepth(folders: DraftFolder[], key: string): number {
    let depth = 1;
    let parent = folders.find((folder) => folder.key === key)?.parentKey ?? null;

    while (parent !== null) {
        depth++;
        parent = folders.find((folder) => folder.key === parent)?.parentKey ?? null;
    }

    return depth;
}

/** "pre / rahang atas", for the "Pindah ke folder" menu. */
export function folderPath(folders: DraftFolder[], key: string): string {
    const names: string[] = [];
    let current: DraftFolder | undefined = folders.find((folder) => folder.key === key);

    while (current) {
        names.unshift(current.name.trim() || 'Folder tanpa nama');
        const parentKey: string | null = current.parentKey;
        current = parentKey ? folders.find((folder) => folder.key === parentKey) : undefined;
    }

    return names.join(' / ');
}

/**
 * Removes a folder and moves its subfolders and photos up one level, like the server does.
 * Subfolders that become first-level start without a PHP Index.
 */
export function removeFolderKeepingContents(draft: Draft, key: string): Draft {
    const removed = draft.folders.find((folder) => folder.key === key);

    if (!removed) {
        return draft;
    }

    return {
        folders: draft.folders
            .filter((folder) => folder.key !== key)
            .map((folder) => (folder.parentKey === key ? { ...folder, parentKey: removed.parentKey, phpScore: '' } : folder)),
        photos: draft.photos.map((photo) => (photo.folderKey === key ? { ...photo, folderKey: removed.parentKey } : photo)),
    };
}

/** Moves an item one place up or down among the items it is listed with. */
export function moveWithinGroup<T extends { key: string }>(items: T[], key: string, direction: -1 | 1, sameGroup: (a: T, b: T) => boolean): T[] {
    const index = items.findIndex((item) => item.key === key);
    if (index === -1) return items;

    let target = index + direction;
    while (target >= 0 && target < items.length && !sameGroup(items[target], items[index])) {
        target += direction;
    }
    if (target < 0 || target >= items.length) return items;

    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];

    return next;
}

/** The request body for StoreExaminationRequest. Folder and photo order is the list order. */
export function draftPayload(draft: Draft) {
    return {
        folders: draft.folders.map((folder) => ({
            key: folder.key,
            id: folder.id,
            parent_key: folder.parentKey,
            name: folder.name.trim(),
            php_score: folder.parentKey === null && folder.phpScore !== '' ? folder.phpScore : null,
        })),
        photos: draft.photos.map((photo) => ({
            id: photo.id,
            token: photo.token,
            folder_key: photo.folderKey,
            notes: photo.notes.trim() || null,
            original_name: photo.originalName,
            annotations: hasStrokes(photo.annotations) ? photo.annotations : null,
        })),
    };
}

/** A saved folder or photo as the edit page receives it. */
export interface ExistingFolder {
    id: number;
    parent_id: number | null;
    name: string;
    php_score: string | null;
}

export interface ExistingPhoto {
    id: number;
    folder_id: number | null;
    notes: string | null;
    original_name: string | null;
    width: number | null;
    height: number | null;
    url: string;
    thumb_url: string;
    annotations?: Annotations | null;
}

/** Rebuilds the form's draft from a saved examination; keys are derived from the ids. */
export function draftFromExisting(folders: ExistingFolder[], photos: ExistingPhoto[]): Draft {
    return {
        folders: folders.map((folder) => ({
            key: `f${folder.id}`,
            id: folder.id,
            parentKey: folder.parent_id ? `f${folder.parent_id}` : null,
            name: folder.name,
            phpScore: folder.php_score ?? '',
        })),
        photos: photos.map((photo) => ({
            key: `p${photo.id}`,
            id: photo.id,
            folderKey: photo.folder_id ? `f${photo.folder_id}` : null,
            file: null,
            originalName: photo.original_name,
            previewUrl: photo.thumb_url,
            imageUrl: photo.url,
            width: photo.width ?? 0,
            height: photo.height ?? 0,
            annotations: photo.annotations ?? null,
            notes: photo.notes ?? '',
            status: 'done',
            progress: 100,
            token: null,
            error: null,
        })),
    };
}
