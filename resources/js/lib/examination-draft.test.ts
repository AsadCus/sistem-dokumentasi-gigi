import { describe, expect, it } from 'vitest';
import {
    type Draft,
    type DraftFolder,
    type DraftPhoto,
    draftFromExisting,
    draftPayload,
    folderDepth,
    folderPath,
    moveWithinGroup,
    removeFolderKeepingContents,
} from './examination-draft';

const folder = (key: string, parentKey: string | null, name = key, phpScore = ''): DraftFolder => ({ key, id: null, parentKey, name, phpScore });
const photo = (key: string, folderKey: string | null): DraftPhoto => ({
    key,
    id: null,
    folderKey,
    file: new File(['x'], `${key}.jpg`),
    originalName: `${key}.jpg`,
    previewUrl: '',
    imageUrl: '',
    width: 800,
    height: 600,
    annotations: null,
    notes: '',
    status: 'done',
    progress: 100,
    token: `token-${key}`,
    error: null,
});

const draft: Draft = {
    folders: [
        folder('pre', null, 'pre', '2.1'),
        folder('atas', 'pre', 'rahang atas'),
        folder('kiri', 'atas', 'kiri'),
        folder('post', null, 'post', '0.8'),
    ],
    photos: [photo('p1', 'pre'), photo('p2', 'atas'), photo('p3', null)],
};

describe('folder tree', () => {
    it('measures depth and builds a readable path', () => {
        expect(folderDepth(draft.folders, 'pre')).toBe(1);
        expect(folderDepth(draft.folders, 'kiri')).toBe(3);
        expect(folderPath(draft.folders, 'kiri')).toBe('pre / rahang atas / kiri');
    });

    it('moves contents up one level when a folder is removed', () => {
        const result = removeFolderKeepingContents(draft, 'pre');

        expect(result.folders.map((f) => f.key)).toEqual(['atas', 'kiri', 'post']);
        expect(result.folders.find((f) => f.key === 'atas')?.parentKey).toBeNull();
        expect(result.folders.find((f) => f.key === 'kiri')?.parentKey).toBe('atas');
        expect(result.photos.find((p) => p.key === 'p1')?.folderKey).toBeNull();
        expect(result.photos.find((p) => p.key === 'p2')?.folderKey).toBe('atas');
    });

    it('moves an item past items of other groups', () => {
        const moved = moveWithinGroup(draft.folders, 'post', -1, (a, b) => a.parentKey === b.parentKey);

        expect(moved.map((f) => f.key)).toEqual(['post', 'atas', 'kiri', 'pre']);
        expect(moveWithinGroup(draft.folders, 'pre', -1, (a, b) => a.parentKey === b.parentKey)).toBe(draft.folders);
    });
});

describe('draftPayload', () => {
    it('sends markings only when something was drawn', () => {
        const stroke = { color: '#ef4444', size: 0.008, points: [[0.1, 0.1]] as [number, number][] };
        const payload = draftPayload({
            folders: [],
            photos: [
                { ...photo('a', null), annotations: { strokes: [stroke] } },
                { ...photo('b', null), annotations: { strokes: [] } },
            ],
        });

        expect(payload.photos.map((p) => p.annotations)).toEqual([{ strokes: [stroke] }, null]);
    });

    it('only sends a PHP Index for first-level folders', () => {
        const payload = draftPayload(draft);

        expect(payload.folders.map((f) => f.php_score)).toEqual(['2.1', null, null, '0.8']);
        expect(payload.photos[1]).toEqual({
            id: null,
            token: 'token-p2',
            folder_key: 'atas',
            notes: null,
            original_name: 'p2.jpg',
            annotations: null,
        });
    });
});

describe('draftFromExisting', () => {
    it('rebuilds a saved tree and sends existing ids back unchanged', () => {
        const draft = draftFromExisting(
            [
                { id: 1, parent_id: null, name: 'pre', php_score: '2.10' },
                { id: 2, parent_id: 1, name: 'detail', php_score: null },
            ],
            [{ id: 9, folder_id: 2, notes: null, original_name: 'a.jpg', width: 800, height: 600, url: '/photos/9', thumb_url: '/photos/9/thumb' }],
        );

        expect(folderPath(draft.folders, 'f2')).toBe('pre / detail');
        expect(draft.photos[0]).toMatchObject({ folderKey: 'f2', status: 'done', previewUrl: '/photos/9/thumb', imageUrl: '/photos/9' });

        const payload = draftPayload(draft);
        expect(payload.folders).toEqual([
            { key: 'f1', id: 1, parent_key: null, name: 'pre', php_score: '2.10' },
            { key: 'f2', id: 2, parent_key: 'f1', name: 'detail', php_score: null },
        ]);
        expect(payload.photos[0]).toMatchObject({ id: 9, token: null, folder_key: 'f2' });
    });
});
