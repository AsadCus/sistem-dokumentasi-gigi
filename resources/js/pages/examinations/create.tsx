import { ExaminationForm } from '@/components/examination/examination-form';
import { FormField } from '@/components/form-field';
import { type RespondentChoice, RespondentCombobox } from '@/components/respondent-combobox';
import { type RespondentFormData, RespondentFormFields, respondentFormDefaults } from '@/components/respondent-form-fields';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { formatDate, today } from '@/lib/format';
import examinationRoutes from '@/routes/examinations';
import { type BreadcrumbItem, type RespondentOption } from '@/types';
import { Head, router } from '@inertiajs/react';
import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Input pemeriksaan', href: '/examinations/create' }];

interface Props {
    respondent: RespondentOption | null;
    folderNameSuggestions: string[];
    maxFolderDepth: number;
}

export default function ExaminationCreate({ respondent: preselected, folderNameSuggestions, maxFolderDepth }: Props) {
    const [choice, setChoice] = useState<RespondentChoice | null>(preselected ? { existing: preselected } : null);
    const [respondentData, setRespondentData] = useState<RespondentFormData>(respondentFormDefaults(preselected));
    const [respondentFormKey, setRespondentFormKey] = useState(0);
    const existing = choice && 'existing' in choice ? choice.existing : null;

    const chooseRespondent = (next: RespondentChoice) => {
        setChoice(next);
        setRespondentData('existing' in next ? respondentFormDefaults(next.existing) : { ...respondentFormDefaults(), name: next.newName });
        setRespondentFormKey((key) => key + 1);
    };

    const setRespondentField = <K extends keyof RespondentFormData>(key: K, value: RespondentFormData[K]) =>
        setRespondentData((data) => ({ ...data, [key]: value }));

    const respondentErrors = (errors: Record<string, string>) => {
        const mapped: Partial<Record<keyof RespondentFormData, string>> = {};
        Object.entries(errors).forEach(([key, message]) => {
            if (key.startsWith('respondent.')) {
                mapped[key.slice('respondent.'.length) as keyof RespondentFormData] = message;
            }
        });
        return mapped;
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Input pemeriksaan" />

            <ExaminationForm
                title="Input pemeriksaan"
                description="Foto langsung diunggah saat dipilih. Semua data tersimpan sekaligus saat menekan Simpan."
                initialValues={{ examined_at: today(), php_score: '', notes: '' }}
                folderNameSuggestions={folderNameSuggestions}
                maxFolderDepth={maxFolderDepth}
                blockedReason={choice ? null : 'Pilih atau tambahkan responden terlebih dahulu.'}
                summarySuffix={existing?.code}
                respondentSection={({ errors, examinedAt }) => (
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">1. Responden</CardTitle>
                            <CardDescription>Cari responden yang sudah ada, atau ketik nama baru untuk menambahkan.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            <FormField label="Responden" htmlFor="respondent" required error={errors.respondent_id}>
                                <RespondentCombobox
                                    id="respondent"
                                    value={choice}
                                    onChange={chooseRespondent}
                                    invalid={Boolean(errors.respondent_id)}
                                />
                            </FormField>

                            {choice && (
                                <>
                                    {existing && (
                                        <p className="text-muted-foreground text-xs">
                                            Kode {existing.code}. Perubahan data di bawah ikut tersimpan ke data responden.
                                        </p>
                                    )}
                                    <RespondentFormFields
                                        key={respondentFormKey}
                                        data={respondentData}
                                        setData={setRespondentField}
                                        errors={respondentErrors(errors)}
                                        locationLabel={existing?.location.name}
                                        ageDate={examinedAt}
                                    />
                                </>
                            )}
                        </CardContent>
                    </Card>
                )}
                dateWarning={(examinedAt) =>
                    existing?.examination_dates.includes(examinedAt) && (
                        <Alert>
                            <AlertTriangle className="h-4 w-4" />
                            <AlertDescription>
                                {existing.name} sudah punya pemeriksaan pada {formatDate(examinedAt)}. Tetap simpan jika ini memang pemeriksaan
                                terpisah.
                            </AlertDescription>
                        </Alert>
                    )
                }
                onSubmit={(payload, options) =>
                    router.post(
                        examinationRoutes.store.url(),
                        { ...payload, respondent_id: existing?.id ?? null, respondent: respondentData },
                        options,
                    )
                }
            />
        </AppLayout>
    );
}
