import { ExaminationForm } from '@/components/examination/examination-form';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { draftFromExisting, type ExistingFolder, type ExistingPhoto } from '@/lib/examination-draft';
import { ageOn, formatDate } from '@/lib/format';
import examinationRoutes from '@/routes/examinations';
import respondentRoutes from '@/routes/respondents';
import { type BreadcrumbItem, type Respondent } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { MapPin, Pencil } from 'lucide-react';
import { useMemo } from 'react';

interface Props {
    examination: { id: number; examined_at: string; php_score: string | null; notes: string | null };
    respondent: Respondent;
    folders: ExistingFolder[];
    photos: ExistingPhoto[];
    folderNameSuggestions: string[];
    maxFolderDepth: number;
}

export default function ExaminationEdit({ examination, respondent, folders, photos, folderNameSuggestions, maxFolderDepth }: Props) {
    const initialDraft = useMemo(() => draftFromExisting(folders, photos), [folders, photos]);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Storage Data', href: examinationRoutes.index.url() },
        { title: formatDate(examination.examined_at), href: examinationRoutes.show.url(examination.id) },
        { title: 'Ubah', href: examinationRoutes.edit.url(examination.id) },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Ubah pemeriksaan ${respondent.name}`} />

            <ExaminationForm
                title="Ubah pemeriksaan"
                description="Foto yang dihapus di sini ikut terhapus permanen saat menekan Simpan."
                initialValues={{ examined_at: examination.examined_at, php_score: examination.php_score ?? '', notes: examination.notes ?? '' }}
                initialDraft={initialDraft}
                folderNameSuggestions={folderNameSuggestions}
                maxFolderDepth={maxFolderDepth}
                summarySuffix={respondent.code}
                respondentSection={({ examinedAt }) => (
                    <div className="bg-card flex items-start gap-3 rounded-xl border p-4">
                        <div className="min-w-0 flex-1">
                            <p className="text-muted-foreground font-mono text-xs">{respondent.code}</p>
                            <p className="truncate font-medium">{respondent.name}</p>
                            <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 text-xs">
                                <span>{respondent.gender_label}</span>
                                <span>Umur {ageOn(respondent.birth_date, examinedAt) ?? '-'} tahun saat diperiksa</span>
                                <span className="inline-flex items-center gap-1">
                                    <MapPin className="h-3 w-3" />
                                    {respondent.location.name}
                                </span>
                            </p>
                        </div>
                        <Button asChild variant="outline" size="sm" className="shrink-0">
                            <Link href={respondentRoutes.edit.url(respondent.id)}>
                                <Pencil className="h-4 w-4" />
                                <span className="sr-only sm:not-sr-only">Ubah responden</span>
                            </Link>
                        </Button>
                    </div>
                )}
                onSubmit={(payload, options) => router.put(examinationRoutes.update.url(examination.id), payload, options)}
            />
        </AppLayout>
    );
}
