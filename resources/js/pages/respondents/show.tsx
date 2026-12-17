import { ConfirmDialog } from '@/components/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { formatDate, formatScore } from '@/lib/format';
import examinationRoutes from '@/routes/examinations';
import respondentRoutes from '@/routes/respondents';
import { type BreadcrumbItem, type Respondent } from '@/types';
import { Head, Link, router } from '@inertiajs/react';
import { CalendarDays, ChevronRight, Folder, Image, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

interface PhpPoint {
    label: string | null;
    score: string | null;
    category: string | null;
}

interface ExaminationSummary {
    id: number;
    examined_at: string;
    age: number;
    php: PhpPoint[];
    folders_count: number;
    photos_count: number;
    notes: string | null;
}

interface Props {
    respondent: Respondent;
    examinations: ExaminationSummary[];
}

export default function RespondentShow({ respondent, examinations }: Props) {
    const [confirming, setConfirming] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Responden', href: respondentRoutes.index.url() },
        { title: respondent.code, href: respondentRoutes.show.url(respondent.id) },
    ];

    const destroy = () =>
        router.delete(respondentRoutes.destroy.url(respondent.id), {
            onStart: () => setDeleting(true),
            onFinish: () => setDeleting(false),
        });

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={respondent.name} />

            <div className="space-y-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                        <p className="text-muted-foreground font-mono text-sm">{respondent.code}</p>
                        <h1 className="text-2xl font-semibold tracking-tight">{respondent.name}</h1>
                        <p className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                            <span>{respondent.gender_label}</span>
                            <span>
                                Lahir {formatDate(respondent.birth_date)} ({respondent.age} tahun)
                            </span>
                            <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5" />
                                {respondent.location.name}
                            </span>
                        </p>
                        {respondent.created_by && <p className="text-muted-foreground text-xs">Dicatat oleh {respondent.created_by.name}</p>}
                        {respondent.notes && <p className="pt-2 text-sm whitespace-pre-line">{respondent.notes}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button asChild>
                            <Link href={examinationRoutes.create.url({ query: { respondent: respondent.id } })}>
                                <Plus className="h-4 w-4" />
                                Tambah pemeriksaan
                            </Link>
                        </Button>
                        <Button variant="outline" asChild>
                            <Link href={respondentRoutes.edit.url(respondent.id)}>
                                <Pencil className="h-4 w-4" />
                                Ubah
                            </Link>
                        </Button>
                        <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setConfirming(true)}>
                            <Trash2 className="h-4 w-4" />
                            Hapus
                        </Button>
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Riwayat pemeriksaan ({examinations.length})</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {examinations.length === 0 ? (
                            <p className="text-muted-foreground py-6 text-center text-sm">Belum ada pemeriksaan untuk responden ini.</p>
                        ) : (
                            <ol className="divide-y">
                                {examinations.map((examination) => (
                                    <li key={examination.id} className="py-1 first:pt-0 last:pb-0">
                                        <Link
                                            href={examinationRoutes.show.url(examination.id)}
                                            className="hover:bg-muted/50 -mx-2 flex flex-col gap-3 rounded-lg px-2 py-3 md:flex-row md:items-start md:gap-6"
                                        >
                                            <div className="min-w-40 space-y-1">
                                                <p className="inline-flex items-center gap-1.5 font-medium">
                                                    <CalendarDays className="text-muted-foreground h-4 w-4" />
                                                    {formatDate(examination.examined_at)}
                                                </p>
                                                <p className="text-muted-foreground text-xs">Umur saat diperiksa: {examination.age} tahun</p>
                                            </div>
                                            <div className="flex flex-1 flex-wrap gap-2">
                                                {examination.php.map((point, index) => (
                                                    <div key={index} className="rounded-lg border px-3 py-2 text-sm">
                                                        <p className="text-muted-foreground text-xs">
                                                            {point.label ? `Folder ${point.label}` : 'PHP Index'}
                                                        </p>
                                                        <p className="font-medium">
                                                            {formatScore(point.score)}
                                                            {point.category && (
                                                                <Badge variant="secondary" className="ml-2 font-normal">
                                                                    {point.category}
                                                                </Badge>
                                                            )}
                                                        </p>
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="text-muted-foreground flex gap-4 text-sm">
                                                <span className="inline-flex items-center gap-1">
                                                    <Folder className="h-4 w-4" />
                                                    {examination.folders_count}
                                                </span>
                                                <span className="inline-flex items-center gap-1">
                                                    <Image className="h-4 w-4" />
                                                    {examination.photos_count}
                                                </span>
                                                <ChevronRight className="h-4 w-4" />
                                            </div>
                                        </Link>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </CardContent>
                </Card>
            </div>

            <ConfirmDialog
                open={confirming}
                onOpenChange={setConfirming}
                title="Hapus responden?"
                description={`${respondent.code} ${respondent.name} akan disembunyikan dari daftar. Data pemeriksaannya tetap tersimpan.`}
                processing={deleting}
                onConfirm={destroy}
            />
        </AppLayout>
    );
}
