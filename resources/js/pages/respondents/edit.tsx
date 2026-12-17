import Heading from '@/components/heading';
import { RespondentFormFields, respondentFormDefaults, type RespondentFormData } from '@/components/respondent-form-fields';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import respondentRoutes from '@/routes/respondents';
import { type BreadcrumbItem, type Respondent } from '@/types';
import { Head, Link, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { type FormEventHandler } from 'react';

export default function RespondentEdit({ respondent }: { respondent: Respondent }) {
    const { data, setData, put, processing, errors } = useForm<RespondentFormData>(respondentFormDefaults(respondent));

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Responden', href: respondentRoutes.index.url() },
        { title: respondent.code, href: respondentRoutes.show.url(respondent.id) },
        { title: 'Ubah', href: respondentRoutes.edit.url(respondent.id) },
    ];

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        put(respondentRoutes.update.url(respondent.id));
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Ubah ${respondent.name}`} />

            <div className="max-w-2xl p-4 md:p-6">
                <Heading title={`Ubah responden ${respondent.code}`} />

                <form onSubmit={submit} className="space-y-8">
                    <RespondentFormFields data={data} setData={setData} errors={errors} locationLabel={respondent.location.name} />

                    <div className="flex gap-3">
                        <Button type="submit" disabled={processing}>
                            {processing && <LoaderCircle className="h-4 w-4 animate-spin" />}
                            Simpan perubahan
                        </Button>
                        <Button type="button" variant="secondary" asChild>
                            <Link href={respondentRoutes.show.url(respondent.id)}>Batal</Link>
                        </Button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
