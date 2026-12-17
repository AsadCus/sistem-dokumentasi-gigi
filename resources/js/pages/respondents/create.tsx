import Heading from '@/components/heading';
import { RespondentFormFields, respondentFormDefaults, type RespondentFormData } from '@/components/respondent-form-fields';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import respondentRoutes from '@/routes/respondents';
import { type BreadcrumbItem } from '@/types';
import { Head, Link, useForm } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import { type FormEventHandler } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Responden', href: '/respondents' },
    { title: 'Tambah', href: '/respondents/create' },
];

export default function RespondentCreate() {
    const { data, setData, post, processing, errors } = useForm<RespondentFormData>(respondentFormDefaults());

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(respondentRoutes.store.url());
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Tambah responden" />

            <div className="max-w-2xl p-4 md:p-6">
                <Heading title="Tambah responden" description="Kode responden dibuat otomatis setelah disimpan." />

                <form onSubmit={submit} className="space-y-8">
                    <RespondentFormFields data={data} setData={setData} errors={errors} />

                    <div className="flex gap-3">
                        <Button type="submit" disabled={processing}>
                            {processing && <LoaderCircle className="h-4 w-4 animate-spin" />}
                            Simpan
                        </Button>
                        <Button type="button" variant="secondary" asChild>
                            <Link href={respondentRoutes.index.url()}>Batal</Link>
                        </Button>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
