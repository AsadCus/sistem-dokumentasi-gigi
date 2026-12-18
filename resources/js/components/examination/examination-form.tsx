import { ConfirmDialog } from '@/components/confirm-dialog';
import { AddPhotoButtons } from '@/components/examination/add-photo-buttons';
import { AnnotationEditor } from '@/components/examination/annotation-editor';
import { FolderCard, type FolderTreeHandlers, PhotoGrid } from '@/components/examination/folder-card';
import { type MoveTarget } from '@/components/examination/photo-card';
import { FormField } from '@/components/form-field';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
    type Draft,
    type DraftFolder,
    type DraftPhoto,
    childFolders,
    draftPayload,
    folderDepth,
    folderPath,
    moveWithinGroup,
    newKey,
    photosIn,
    removeFolderKeepingContents,
} from '@/lib/examination-draft';
import { today } from '@/lib/format';
import { phpCategory } from '@/lib/php-index';
import { compressPhoto, uploadPhoto } from '@/lib/upload-photo';
import { type VisitOptions } from '@inertiajs/core';
import { FolderPlus, LoaderCircle, Save } from 'lucide-react';
import { type FormEventHandler, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

const MAX_PARALLEL_UPLOADS = 2;

export interface ExaminationValues {
    examined_at: string;
    php_score: string;
    notes: string;
}

/** What the form submits: the examination's details plus its folder tree and photos. */
export type ExaminationPayload = {
    examined_at: string;
    php_score: string | null;
    notes: string | null;
} & ReturnType<typeof draftPayload>;

interface ExaminationFormProps {
    title: string;
    description: string;
    initialValues: ExaminationValues;
    initialDraft?: Draft;
    folderNameSuggestions: string[];
    maxFolderDepth: number;
    /** Section 1 (the respondent); receives the server errors and the chosen examination date. */
    respondentSection?: (context: { errors: Record<string, string>; examinedAt: string }) => ReactNode;
    /** A warning under the date, e.g. when the respondent already has an examination that day. */
    dateWarning?: (examinedAt: string) => ReactNode;
    /** Why saving is not possible yet (e.g. no respondent chosen). */
    blockedReason?: string | null;
    /** Extra text in the save bar, e.g. the respondent code. */
    summarySuffix?: string;
    /** Sends the payload with Inertia; the form passes the visit callbacks it needs. */
    onSubmit: (payload: ExaminationPayload, options: VisitOptions) => void;
}

/**
 * The examination form shared by "Input pemeriksaan" and "Ubah pemeriksaan": details, PHP Index,
 * folders (up to the maximum depth) and photos with background upload, notes and markings.
 */
export function ExaminationForm({
    title,
    description,
    initialValues,
    initialDraft,
    folderNameSuggestions,
    maxFolderDepth,
    respondentSection,
    dateWarning,
    blockedReason: externalBlockedReason,
    summarySuffix,
    onSubmit,
}: ExaminationFormProps) {
    const [examination, setExamination] = useState<ExaminationValues>(initialValues);
    const [draft, setDraft] = useState<Draft>(initialDraft ?? { folders: [], photos: [] });
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [processing, setProcessing] = useState(false);
    const [folderToRemove, setFolderToRemove] = useState<DraftFolder | null>(null);
    const [annotatingKey, setAnnotatingKey] = useState<string | null>(null);
    const annotating = draft.photos.find((photo) => photo.key === annotatingKey) ?? null;
    const startedUploads = useRef(new Set<string>());
    const hasFolders = draft.folders.length > 0;

    const updatePhoto = useCallback((key: string, changes: Partial<DraftPhoto>) => {
        setDraft((current) => ({ ...current, photos: current.photos.map((photo) => (photo.key === key ? { ...photo, ...changes } : photo)) }));
    }, []);

    const startUpload = useCallback(
        (photo: DraftPhoto) => {
            startedUploads.current.add(photo.key);
            updatePhoto(photo.key, { status: 'uploading', progress: 0, error: null });

            compressPhoto(photo.file!)
                .then((file) => uploadPhoto(file, (progress) => updatePhoto(photo.key, { progress })))
                .then((token) => updatePhoto(photo.key, { token, status: 'done', progress: 100 }))
                .catch((error: Error) => {
                    startedUploads.current.delete(photo.key);
                    updatePhoto(photo.key, { status: 'error', error: error.message });
                });
        },
        [updatePhoto],
    );

    // Upload a couple of photos at a time while the user keeps filling in the form.
    useEffect(() => {
        const active = draft.photos.filter((photo) => photo.status === 'uploading').length;
        draft.photos
            .filter((photo) => photo.status === 'queued' && !startedUploads.current.has(photo.key))
            .slice(0, Math.max(0, MAX_PARALLEL_UPLOADS - active))
            .forEach(startUpload);
    }, [draft.photos, startUpload]);

    // Release preview images when leaving the page.
    const previews = useRef<string[]>([]);
    useEffect(() => {
        previews.current = draft.photos.map((photo) => photo.previewUrl);
    }, [draft.photos]);
    useEffect(() => () => previews.current.filter((url) => url.startsWith('blob:')).forEach((url) => URL.revokeObjectURL(url)), []);

    const addPhotos = (files: File[], folderKey: string | null) => {
        const added: DraftPhoto[] = files.map((file) => {
            const url = URL.createObjectURL(file);
            return {
                key: newKey('p'),
                id: null,
                folderKey,
                file,
                originalName: file.name,
                previewUrl: url,
                imageUrl: url,
                width: 0,
                height: 0,
                annotations: null,
                notes: '',
                status: 'queued',
                progress: 0,
                token: null,
                error: null,
            };
        });
        setDraft((current) => ({ ...current, photos: [...current.photos, ...added] }));
    };

    const removePhoto = (key: string) => {
        setDraft((current) => {
            const photo = current.photos.find((item) => item.key === key);
            if (photo?.previewUrl.startsWith('blob:')) URL.revokeObjectURL(photo.previewUrl);
            return { ...current, photos: current.photos.filter((item) => item.key !== key) };
        });
    };

    const addFolder = (parentKey: string | null) => {
        const isFirstFolder = parentKey === null && draft.folders.length === 0;
        const used = new Set(childFolders(draft.folders, parentKey).map((folder) => folder.name));
        const suggestion = parentKey === null ? (folderNameSuggestions.find((name) => !used.has(name)) ?? '') : '';

        setDraft((current) => ({
            ...current,
            folders: [...current.folders, { key: newKey('f'), id: null, parentKey, name: suggestion, phpScore: '' }],
        }));

        if (isFirstFolder && examination.php_score !== '') {
            toast.info('PHP Index sekarang diisi per folder. Skor pemeriksaan dikosongkan.');
            setExamination((data) => ({ ...data, php_score: '' }));
        }
    };

    const requestRemoveFolder = (key: string) => {
        const folder = draft.folders.find((item) => item.key === key);
        if (!folder) return;

        const hasContents = childFolders(draft.folders, key).length > 0 || photosIn(draft.photos, key).length > 0;
        if (hasContents) {
            setFolderToRemove(folder);
        } else {
            setDraft((current) => removeFolderKeepingContents(current, key));
        }
    };

    const moveTargetsFor = (photo: DraftPhoto): MoveTarget[] =>
        [
            { key: null, label: 'Langsung di pemeriksaan' },
            ...draft.folders.map((folder) => ({ key: folder.key, label: folderPath(draft.folders, folder.key) })),
        ].filter((target) => target.key !== photo.folderKey);

    const indexedError = (list: 'folders' | 'photos', key: string, field: string) => {
        const index = (list === 'folders' ? draft.folders : draft.photos).findIndex((item) => item.key === key);
        return index === -1 ? undefined : errors[`${list}.${index}.${field}`];
    };

    const tree: FolderTreeHandlers = {
        folders: draft.folders,
        photos: draft.photos,
        maxDepth: maxFolderDepth,
        suggestions: folderNameSuggestions,
        moveTargetsFor,
        folderError: (key, field) => indexedError('folders', key, field),
        photoError: (key) => indexedError('photos', key, 'token') ?? indexedError('photos', key, 'notes'),
        updateFolder: (key, changes) =>
            setDraft((current) => ({
                ...current,
                folders: current.folders.map((folder) => (folder.key === key ? { ...folder, ...changes } : folder)),
            })),
        addFolder,
        removeFolder: requestRemoveFolder,
        reorderFolder: (key, direction) =>
            setDraft((current) => ({ ...current, folders: moveWithinGroup(current.folders, key, direction, (a, b) => a.parentKey === b.parentKey) })),
        addPhotos,
        updatePhoto,
        reorderPhoto: (key, direction) =>
            setDraft((current) => ({ ...current, photos: moveWithinGroup(current.photos, key, direction, (a, b) => a.folderKey === b.folderKey) })),
        removePhoto,
        retryPhoto: (key) => updatePhoto(key, { status: 'queued', progress: 0, error: null }),
        annotatePhoto: setAnnotatingKey,
    };

    // ---- submit -----------------------------------------------------------------

    const uploading = draft.photos.filter((photo) => photo.status === 'queued' || photo.status === 'uploading').length;
    const failed = draft.photos.filter((photo) => photo.status === 'error').length;
    const blockedReason =
        externalBlockedReason ??
        (uploading > 0
            ? `Menunggu ${uploading} foto selesai diunggah...`
            : failed > 0
              ? `${failed} foto gagal diunggah. Coba lagi atau hapus foto tersebut.`
              : null);

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        if (blockedReason) {
            toast.error(blockedReason);
            return;
        }

        onSubmit(
            {
                examined_at: examination.examined_at,
                php_score: hasFolders || examination.php_score === '' ? null : examination.php_score,
                notes: examination.notes.trim() || null,
                ...draftPayload(draft),
            },
            {
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => setErrors({}),
                onError: (validationErrors) => {
                    setErrors(validationErrors);
                    toast.error('Periksa kembali isian yang ditandai merah.');
                },
            },
        );
    };

    const topFolders = childFolders(draft.folders, null);
    const examCategory = phpCategory(examination.php_score);

    return (
        <>
            <form onSubmit={submit} className="mx-auto w-full max-w-4xl space-y-5 p-4 pb-0 md:p-6 md:pb-0">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
                    <p className="text-muted-foreground text-sm">{description}</p>
                </div>

                {respondentSection?.({ errors, examinedAt: examination.examined_at })}

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">{`${respondentSection ? 2 : 1}. Pemeriksaan`}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-5">
                        <div className="grid gap-5 sm:grid-cols-2">
                            <FormField label="Tanggal pemeriksaan" htmlFor="examined_at" required error={errors.examined_at}>
                                <Input
                                    id="examined_at"
                                    type="date"
                                    max={today()}
                                    value={examination.examined_at}
                                    onChange={(e) => setExamination((data) => ({ ...data, examined_at: e.target.value }))}
                                    required
                                />
                            </FormField>

                            {hasFolders ? (
                                <FormField label="PHP Index" auto hint="Jika ada folder, PHP Index diisi di setiap folder level pertama.">
                                    <Input value="Diisi per folder" disabled readOnly />
                                </FormField>
                            ) : (
                                <FormField
                                    label="PHP Index"
                                    htmlFor="php_score"
                                    error={errors.php_score}
                                    hint="Skor 0 sampai 5. Boleh dikosongkan dan diisi nanti."
                                    example="2,1"
                                >
                                    <div className="flex items-center gap-2">
                                        <Input
                                            id="php_score"
                                            type="number"
                                            inputMode="decimal"
                                            min={0}
                                            max={5}
                                            step={0.01}
                                            value={examination.php_score}
                                            onChange={(e) => setExamination((data) => ({ ...data, php_score: e.target.value }))}
                                            placeholder="0 - 5"
                                        />
                                        {examCategory && (
                                            <Badge variant="secondary" className="shrink-0 font-normal">
                                                {examCategory}
                                            </Badge>
                                        )}
                                    </div>
                                </FormField>
                            )}
                        </div>

                        {dateWarning?.(examination.examined_at)}

                        <FormField label="Catatan pemeriksaan" htmlFor="examination_notes" error={errors.notes}>
                            <Textarea
                                id="examination_notes"
                                rows={2}
                                value={examination.notes}
                                onChange={(e) => setExamination((data) => ({ ...data, notes: e.target.value }))}
                                placeholder="Catatan umum untuk pemeriksaan ini"
                            />
                        </FormField>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">{`${respondentSection ? 3 : 2}. Foto dan folder`}</CardTitle>
                        <CardDescription>
                            Foto bisa langsung di pemeriksaan atau dikelompokkan dalam folder (misalnya pre dan post), maksimal {maxFolderDepth}{' '}
                            level.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <PhotoGrid folderKey={null} tree={tree} />

                        <div className="flex flex-wrap items-center gap-2">
                            <AddPhotoButtons onFiles={(files) => addPhotos(files, null)} size="default" />
                            <Button type="button" variant="secondary" onClick={() => addFolder(null)}>
                                <FolderPlus className="h-4 w-4" />
                                Tambah folder
                            </Button>
                        </div>

                        {topFolders.length > 0 && (
                            <div className="space-y-3">
                                {topFolders.map((folder) => (
                                    <FolderCard key={folder.key} folder={folder} tree={tree} />
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>

                <div className="bg-background/95 supports-[backdrop-filter]:bg-background/80 sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 border-t backdrop-blur md:bottom-0 md:-mx-6">
                    <div className="flex items-center gap-3 px-4 py-3 md:px-6">
                        <p className="text-muted-foreground min-w-0 flex-1 truncate text-sm">
                            {blockedReason ??
                                `${draft.photos.length} foto · ${draft.folders.length} folder${summarySuffix ? ` · ${summarySuffix}` : ''}`}
                        </p>
                        <Button type="submit" disabled={processing || Boolean(blockedReason)}>
                            {processing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                            Simpan
                        </Button>
                    </div>
                </div>
            </form>

            <AnnotationEditor
                open={annotating !== null}
                imageUrl={annotating?.imageUrl ?? ''}
                initial={annotating?.annotations ?? null}
                onClose={() => setAnnotatingKey(null)}
                onSave={(annotations) => {
                    if (annotating) updatePhoto(annotating.key, { annotations });
                    setAnnotatingKey(null);
                }}
            />

            <ConfirmDialog
                open={folderToRemove !== null}
                onOpenChange={(open) => !open && setFolderToRemove(null)}
                title="Hapus folder?"
                description={
                    folderToRemove
                        ? `Folder "${folderToRemove.name || 'tanpa nama'}" dihapus. Foto dan subfolder di dalamnya dipindah satu level ke atas${
                              folderDepth(draft.folders, folderToRemove.key) === 1 ? ', dan PHP Index folder ini ikut terhapus' : ''
                          }.`
                        : undefined
                }
                confirmLabel="Hapus folder"
                onConfirm={() => {
                    if (folderToRemove) setDraft((current) => removeFolderKeepingContents(current, folderToRemove.key));
                    setFolderToRemove(null);
                }}
            />
        </>
    );
}
