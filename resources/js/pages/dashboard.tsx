import { type PhpPoint, PhpPoints } from '@/components/examination/examination-detail';
import { CategoryBadge, CategoryDot, categoryColor } from '@/components/php-category';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { formatDate, formatScore } from '@/lib/format';
import examinationRoutes from '@/routes/examinations';
import locationRoutes from '@/routes/locations';
import respondentRoutes from '@/routes/respondents';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, Link, usePage } from '@inertiajs/react';
import { ChevronRight, ClipboardPlus, FolderOpen, Image, ImageOff, MapPin, Users } from 'lucide-react';
import { type ComponentType } from 'react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Beranda', href: '/dashboard' }];

interface Props {
    stats: {
        respondents: number;
        examinations: number;
        examinations_this_month: number;
        photos: number;
        locations: number;
    };
    php: {
        average: number | null;
        average_category: string | null;
        data_points: number;
        categories: { value: string; label: string; count: number }[];
    };
    recent: {
        id: number;
        examined_at: string;
        respondent: { code: string; name: string };
        location: string;
        php: PhpPoint[];
        photos_count: number;
        cover_url: string | null;
    }[];
}

const compact = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });

export default function Dashboard({ stats, php, recent }: Props) {
    const { auth } = usePage<SharedData>().props;
    const firstName = auth.user.name.split(' ')[0];
    const today = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Beranda" />

            <div className="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <p className="text-muted-foreground text-sm">{today}</p>
                        <h1 className="text-2xl font-semibold tracking-tight">Halo, {firstName}</h1>
                    </div>
                    <Button asChild size="lg" className="w-full sm:w-auto">
                        <Link href={examinationRoutes.create.url()}>
                            <ClipboardPlus className="h-5 w-5" />
                            Input pemeriksaan
                        </Link>
                    </Button>
                </div>

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <StatTile label="Responden" value={stats.respondents} icon={Users} href={respondentRoutes.index.url()} />
                    <StatTile
                        label="Pemeriksaan"
                        value={stats.examinations}
                        detail={`${stats.examinations_this_month} bulan ini`}
                        icon={FolderOpen}
                        href={examinationRoutes.index.url()}
                    />
                    <StatTile label="Foto" value={stats.photos} icon={Image} href={examinationRoutes.index.url({ query: { view: 'gallery' } })} />
                    <StatTile label="Lokasi" value={stats.locations} detail="yang berisi responden" icon={MapPin} href={locationRoutes.index.url()} />
                </div>

                {stats.examinations === 0 ? (
                    <GettingStarted />
                ) : (
                    <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                        <PhpSummary php={php} />

                        <Card className="min-w-0">
                            <CardHeader className="flex flex-row items-center justify-between space-y-0">
                                <CardTitle className="text-base">Pemeriksaan terbaru</CardTitle>
                                {recent.length > 0 && (
                                    <Link href={examinationRoutes.index.url()} className="text-muted-foreground hover:text-foreground text-sm">
                                        Lihat semua
                                    </Link>
                                )}
                            </CardHeader>
                            <CardContent>
                                {recent.length === 0 ? (
                                    <p className="text-muted-foreground py-8 text-center text-sm">
                                        Belum ada pemeriksaan. Mulai dengan menekan{' '}
                                        <span className="text-foreground font-medium">Input pemeriksaan</span>.
                                    </p>
                                ) : (
                                    <ul className="-my-1 divide-y">
                                        {recent.map((examination) => (
                                            <li key={examination.id}>
                                                <Link
                                                    href={examinationRoutes.show.url(examination.id)}
                                                    className="hover:bg-muted/50 -mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5"
                                                >
                                                    {examination.cover_url ? (
                                                        <img
                                                            src={examination.cover_url}
                                                            alt=""
                                                            loading="lazy"
                                                            className="bg-muted h-12 w-12 shrink-0 rounded-md border object-cover"
                                                        />
                                                    ) : (
                                                        <span className="bg-muted text-muted-foreground flex h-12 w-12 shrink-0 items-center justify-center rounded-md border">
                                                            <ImageOff className="h-4 w-4" />
                                                        </span>
                                                    )}
                                                    <div className="min-w-0 flex-1 space-y-1">
                                                        <p className="truncate text-sm font-medium">{examination.respondent.name}</p>
                                                        <p className="text-muted-foreground truncate text-xs">
                                                            {formatDate(examination.examined_at)} · {examination.respondent.code} ·{' '}
                                                            {examination.location} · {examination.photos_count} foto
                                                        </p>
                                                        <PhpPoints points={examination.php} />
                                                    </div>
                                                    <ChevronRight className="text-muted-foreground h-4 w-4 shrink-0" />
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}

interface StatTileProps {
    label: string;
    value: number;
    detail?: string;
    icon: ComponentType<{ className?: string }>;
    href: string;
}

function StatTile({ label, value, detail, icon: Icon, href }: StatTileProps) {
    return (
        <Link href={href} className="bg-card hover:bg-muted/40 flex flex-col gap-1 rounded-xl border p-4 transition">
            <span className="text-muted-foreground flex items-center gap-2 text-sm">
                <Icon className="h-4 w-4" />
                {label}
            </span>
            <span className="text-2xl font-semibold tabular-nums" title={value.toLocaleString('id-ID')}>
                {compact.format(value)}
            </span>
            {detail && <span className="text-muted-foreground text-xs">{detail}</span>}
        </Link>
    );
}

/** Average PHP Index and how the data points spread over the categories, as bars in one hue with every value printed. */
function PhpSummary({ php }: { php: Props['php'] }) {
    const largest = Math.max(1, ...php.categories.map((category) => category.count));

    return (
        <Card className="min-w-0">
            <CardHeader>
                <CardTitle className="text-base">PHP Index</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
                {php.average === null ? (
                    <p className="text-muted-foreground text-sm">Belum ada skor PHP Index yang diisi.</p>
                ) : (
                    <div>
                        <p className="text-muted-foreground text-sm">Rata-rata</p>
                        <p className="flex items-center gap-2">
                            <span className="text-3xl font-semibold tabular-nums">{formatScore(php.average)}</span>
                            {php.average_category && <CategoryBadge category={php.average_category} />}
                        </p>
                        <p className="text-muted-foreground text-xs">dari {php.data_points} data PHP Index (per pemeriksaan atau per folder)</p>
                    </div>
                )}

                <div className="space-y-3" role="list" aria-label="Sebaran kategori PHP Index">
                    {php.categories.map((category) => {
                        const share = php.data_points > 0 ? Math.round((category.count / php.data_points) * 100) : 0;

                        return (
                            <div
                                key={category.value}
                                role="listitem"
                                className="space-y-1"
                                title={`${category.label}: ${category.count} data (${share}%)`}
                            >
                                <div className="flex items-baseline justify-between gap-2 text-sm">
                                    <span className="inline-flex items-center gap-2">
                                        <CategoryDot category={category.label} />
                                        {category.label}
                                    </span>
                                    <span className="text-muted-foreground tabular-nums">
                                        {category.count} <span className="text-xs">({share}%)</span>
                                    </span>
                                </div>
                                <div className="h-2.5">
                                    {category.count > 0 && (
                                        <div
                                            className="h-full rounded-r-[4px]"
                                            style={{ width: `${(category.count / largest) * 100}%`, backgroundColor: categoryColor(category.label) }}
                                        />
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </CardContent>
        </Card>
    );
}

const STEPS = [
    { title: 'Pilih atau tambah responden', text: 'Nama, jenis kelamin, tanggal lahir, dan lokasi. Umur dihitung otomatis.' },
    { title: 'Foto gigi', text: 'Langsung dari kamera atau galeri. Kelompokkan ke folder seperti pre dan post bila perlu.' },
    { title: 'Isi PHP Index, lalu simpan', text: 'Kategorinya (Sangat Baik sampai Buruk) ditentukan otomatis dari skor.' },
];

/** Shown instead of the summaries until the user has recorded their first examination. */
function GettingStarted() {
    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-base">Mulai dokumentasi pertama</CardTitle>
                <p className="text-muted-foreground text-sm">
                    Ringkasan PHP Index dan pemeriksaan terbaru akan muncul di sini setelah data pertama disimpan.
                </p>
            </CardHeader>
            <CardContent className="space-y-5">
                <ol className="grid gap-4 sm:grid-cols-3">
                    {STEPS.map((step, index) => (
                        <li key={step.title} className="flex gap-3">
                            <span className="bg-sidebar-accent text-sidebar-accent-foreground flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
                                {index + 1}
                            </span>
                            <div className="min-w-0">
                                <p className="text-sm font-medium">{step.title}</p>
                                <p className="text-muted-foreground text-sm">{step.text}</p>
                            </div>
                        </li>
                    ))}
                </ol>
                <Button asChild className="w-full sm:w-auto">
                    <Link href={examinationRoutes.create.url()}>
                        <ClipboardPlus className="h-4 w-4" />
                        Input pemeriksaan pertama
                    </Link>
                </Button>
            </CardContent>
        </Card>
    );
}
