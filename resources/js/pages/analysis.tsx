import { EmptyState } from '@/components/empty-state';
import Heading from '@/components/heading';
import { CategoryBadge } from '@/components/php-category';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import AppLayout from '@/layouts/app-layout';
import { formatScore } from '@/lib/format';
import { analysis } from '@/routes';
import { type BreadcrumbItem, type LocationOption, type SharedData } from '@/types';
import { Head, router, usePage } from '@inertiajs/react';
import { BarChart3, Table2, X } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    LabelList,
    Legend,
    Line,
    LineChart,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Analisis', href: '/analysis' }];

const ALL = 'all';
/** Ordinal ramp for the four PHP categories, light (Sangat Baik) to dark (Buruk); values live in app.css. */
const RAMP = ['var(--php-ramp-1)', 'var(--php-ramp-2)', 'var(--php-ramp-3)', 'var(--php-ramp-4)'];
const AXIS_TICK = { fill: 'var(--chart-ink)', fontSize: 12 };

interface Filters {
    location: number | null;
    from: string | null;
    to: string | null;
    researcher: number | null;
}

interface LocationRow {
    location: string;
    data_points: number;
    average: number | null;
    categories: Record<string, number>;
}

interface MonthRow {
    month: string;
    label: string;
    examinations: number;
    data_points: number;
    average: number | null;
}

interface Props {
    filters: Filters;
    summary: { examinations: number; data_points: number; average: number | null; average_category: string | null };
    categories: { value: string; label: string }[];
    byLocation: LocationRow[];
    byMonth: MonthRow[];
    locations: LocationOption[];
    researchers: { id: number; name: string }[];
}

export default function Analysis({ filters, summary, categories, byLocation, byMonth, locations, researchers }: Props) {
    const isAdmin = usePage<SharedData>().props.auth.user.role === 'admin';

    const update = (changes: Partial<Filters>) => {
        const params = Object.fromEntries(Object.entries({ ...filters, ...changes }).filter(([, value]) => value !== null && value !== '')) as Record<
            string,
            string | number
        >;
        router.get(analysis.url(), params, { preserveState: true, preserveScroll: true, replace: true });
    };

    const filtered = Boolean(filters.location || filters.from || filters.to || filters.researcher);
    const empty = summary.examinations === 0;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Analisis" />

            <div className="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-6">
                <Heading
                    title="Analisis"
                    description="PHP Index per lokasi dan dari waktu ke waktu. Satu data = satu pemeriksaan tanpa folder, atau satu folder level pertama."
                />

                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                    <Select
                        value={filters.location ? String(filters.location) : ALL}
                        onValueChange={(value) => update({ location: value === ALL ? null : Number(value) })}
                    >
                        <SelectTrigger className="col-span-2 sm:w-[200px]" aria-label="Lokasi">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value={ALL}>Semua lokasi</SelectItem>
                            {locations.map((location) => (
                                <SelectItem key={location.id} value={String(location.id)}>
                                    {location.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {isAdmin && researchers.length > 0 && (
                        <Select
                            value={filters.researcher ? String(filters.researcher) : ALL}
                            onValueChange={(value) => update({ researcher: value === ALL ? null : Number(value) })}
                        >
                            <SelectTrigger className="col-span-2 sm:w-[170px]" aria-label="Peneliti">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value={ALL}>Semua peneliti</SelectItem>
                                {researchers.map((researcher) => (
                                    <SelectItem key={researcher.id} value={String(researcher.id)}>
                                        {researcher.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                    <Input
                        type="date"
                        aria-label="Dari tanggal"
                        className="sm:w-[150px]"
                        value={filters.from ?? ''}
                        max={filters.to ?? undefined}
                        onChange={(e) => update({ from: e.target.value || null })}
                    />
                    <Input
                        type="date"
                        aria-label="Sampai tanggal"
                        className="sm:w-[150px]"
                        value={filters.to ?? ''}
                        min={filters.from ?? undefined}
                        onChange={(e) => update({ to: e.target.value || null })}
                    />
                    {filtered && (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="col-span-2 sm:col-span-1"
                            onClick={() => update({ location: null, from: null, to: null, researcher: null })}
                        >
                            <X className="h-4 w-4" />
                            Reset filter
                        </Button>
                    )}
                </div>

                <div className="grid grid-cols-3 gap-3">
                    <SummaryTile label="Pemeriksaan" value={String(summary.examinations)} />
                    <SummaryTile label="Data PHP" value={String(summary.data_points)} />
                    <SummaryTile
                        label="Rata-rata PHP"
                        value={summary.average === null ? '-' : formatScore(summary.average)}
                        badge={summary.average_category}
                    />
                </div>

                {empty ? (
                    <Card>
                        <EmptyState
                            icon={BarChart3}
                            title={filtered ? 'Tidak ada data yang cocok' : 'Belum ada data untuk dianalisis'}
                            description={
                                filtered
                                    ? 'Coba ubah atau hapus filter lokasi, peneliti, atau tanggal.'
                                    : 'Grafik muncul setelah pemeriksaan pertama disimpan.'
                            }
                        />
                    </Card>
                ) : (
                    <div className="grid gap-5 lg:grid-cols-2">
                        <ChartCard
                            title="Rata-rata PHP per lokasi"
                            description="Lokasi dengan rata-rata tertinggi (plak terbanyak) di atas. Garis putus-putus: rata-rata semua lokasi."
                            table={
                                <DataTable
                                    head={['Lokasi', 'Data', 'Rata-rata']}
                                    rows={byLocation.map((row) => [row.location, row.data_points, formatScore(row.average)])}
                                />
                            }
                        >
                            <LocationAverageChart rows={byLocation} overall={summary.average} />
                        </ChartCard>

                        <ChartCard
                            title="Sebaran kategori per lokasi"
                            description="Bagian tiap kategori dari semua data PHP di lokasi itu."
                            table={
                                <DataTable
                                    head={['Lokasi', ...categories.map((category) => category.label)]}
                                    rows={byLocation.map((row) => [
                                        row.location,
                                        ...categories.map((category) => row.categories[category.value] ?? 0),
                                    ])}
                                />
                            }
                        >
                            <CategoryShareChart rows={byLocation} categories={categories} />
                        </ChartCard>

                        <ChartCard
                            title="Tren PHP per bulan"
                            description="Rata-rata PHP Index dari data yang diperiksa pada bulan itu (skala 0–5)."
                            table={
                                <DataTable
                                    head={['Bulan', 'Data', 'Rata-rata']}
                                    rows={byMonth.map((row) => [row.label, row.data_points, formatScore(row.average)])}
                                />
                            }
                        >
                            <MonthlyAverageChart rows={byMonth} />
                        </ChartCard>

                        <ChartCard
                            title="Pemeriksaan per bulan"
                            description="Jumlah pemeriksaan menurut tanggal pemeriksaan."
                            table={<DataTable head={['Bulan', 'Pemeriksaan']} rows={byMonth.map((row) => [row.label, row.examinations])} />}
                        >
                            <MonthlyCountChart rows={byMonth} />
                        </ChartCard>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}

function SummaryTile({ label, value, badge }: { label: string; value: string; badge?: string | null }) {
    return (
        <div className="bg-card rounded-xl border p-3 sm:p-4">
            <p className="text-muted-foreground text-xs sm:text-sm">{label}</p>
            <p className="text-xl font-semibold tabular-nums sm:text-2xl">{value}</p>
            {badge && <CategoryBadge category={badge} className="mt-1" />}
        </div>
    );
}

/** A chart with a "Grafik / Tabel" switch; the table carries every exact value. */
function ChartCard({ title, description, table, children }: { title: string; description: string; table: ReactNode; children: ReactNode }) {
    const [view, setView] = useState<'chart' | 'table'>('chart');

    return (
        <Card className="min-w-0">
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                <div className="min-w-0 space-y-1">
                    <CardTitle className="text-base">{title}</CardTitle>
                    <CardDescription>{description}</CardDescription>
                </div>
                <ToggleGroup
                    type="single"
                    value={view}
                    onValueChange={(value) => value && setView(value as 'chart' | 'table')}
                    className="shrink-0 rounded-md border"
                >
                    <ToggleGroupItem value="chart" aria-label="Lihat grafik">
                        <BarChart3 className="h-4 w-4" />
                    </ToggleGroupItem>
                    <ToggleGroupItem value="table" aria-label="Lihat tabel">
                        <Table2 className="h-4 w-4" />
                    </ToggleGroupItem>
                </ToggleGroup>
            </CardHeader>
            <CardContent>{view === 'chart' ? children : table}</CardContent>
        </Card>
    );
}

function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
    return (
        <div className="max-h-80 overflow-auto rounded-md border">
            <Table>
                <TableHeader>
                    <TableRow>
                        {head.map((cell, index) => (
                            <TableHead key={cell} className={index > 0 ? 'text-right' : undefined}>
                                {cell}
                            </TableHead>
                        ))}
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {rows.map((row, rowIndex) => (
                        <TableRow key={rowIndex}>
                            {row.map((cell, index) => (
                                <TableCell key={index} className={index > 0 ? 'text-right tabular-nums' : undefined}>
                                    {cell}
                                </TableCell>
                            ))}
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
}

/** Tooltip box in the app's card style; text stays in text colours, the swatch carries identity. */
function TooltipBox({ title, lines }: { title: string; lines: { label: string; value: string; color?: string }[] }) {
    return (
        <div className="bg-popover text-popover-foreground rounded-md border px-3 py-2 text-xs shadow-md">
            <p className="mb-1 font-medium">{title}</p>
            {lines.map((line) => (
                <p key={line.label} className="flex items-center gap-2">
                    {line.color && <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: line.color }} />}
                    <span className="text-muted-foreground">{line.label}</span>
                    <span className="ml-auto pl-3 font-medium tabular-nums">{line.value}</span>
                </p>
            ))}
        </div>
    );
}

const shorten = (text: string, max = 16) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

function LocationAverageChart({ rows, overall }: { rows: LocationRow[]; overall: number | null }) {
    const data = rows.filter((row) => row.average !== null);

    return (
        <ResponsiveContainer width="100%" height={Math.max(176, data.length * 44 + 56)}>
            <BarChart data={data} layout="vertical" margin={{ top: 24, right: 40, bottom: 8, left: 0 }}>
                <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
                <XAxis
                    type="number"
                    domain={[0, 5]}
                    ticks={[0, 1, 2, 3, 4, 5]}
                    tick={AXIS_TICK}
                    axisLine={{ stroke: 'var(--chart-axis)' }}
                    tickLine={false}
                />
                <YAxis
                    type="category"
                    dataKey="location"
                    width={110}
                    tick={AXIS_TICK}
                    tickFormatter={(value: string) => shorten(value)}
                    axisLine={false}
                    tickLine={false}
                />
                <Tooltip
                    cursor={{ fill: 'var(--chart-grid)', opacity: 0.5 }}
                    content={({ active, payload }) =>
                        active && payload?.length ? (
                            <TooltipBox
                                title={(payload[0].payload as LocationRow).location}
                                lines={[
                                    { label: 'Rata-rata PHP', value: formatScore((payload[0].payload as LocationRow).average) },
                                    { label: 'Jumlah data', value: String((payload[0].payload as LocationRow).data_points) },
                                ]}
                            />
                        ) : null
                    }
                />
                <Bar dataKey="average" fill="var(--chart-bar)" barSize={16} radius={[0, 4, 4, 0]} isAnimationActive={false}>
                    <LabelList
                        dataKey="average"
                        position="right"
                        formatter={(value: unknown) => formatScore(value as number)}
                        style={{ fill: 'var(--foreground)', fontSize: 12 }}
                    />
                </Bar>
                {overall !== null && (
                    <ReferenceLine
                        x={overall}
                        stroke="var(--chart-ink)"
                        strokeWidth={1.5}
                        strokeDasharray="6 4"
                        label={{ value: `Rata-rata ${formatScore(overall)}`, position: 'top', fill: 'var(--chart-ink)', fontSize: 11 }}
                    />
                )}
            </BarChart>
        </ResponsiveContainer>
    );
}

function CategoryShareChart({ rows, categories }: { rows: LocationRow[]; categories: { value: string; label: string }[] }) {
    const data = rows
        .filter((row) => row.data_points > 0)
        .map((row) => ({
            location: row.location,
            total: row.data_points,
            ...Object.fromEntries(categories.map((category) => [category.value, ((row.categories[category.value] ?? 0) / row.data_points) * 100])),
            counts: row.categories,
        }));

    return (
        <ResponsiveContainer width="100%" height={Math.max(180, data.length * 44 + 72)}>
            <BarChart data={data} layout="vertical" margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                <XAxis
                    type="number"
                    domain={[0, 100]}
                    ticks={[0, 25, 50, 75, 100]}
                    tickFormatter={(value: number) => `${value}%`}
                    tick={AXIS_TICK}
                    axisLine={{ stroke: 'var(--chart-axis)' }}
                    tickLine={false}
                />
                <YAxis
                    type="category"
                    dataKey="location"
                    width={110}
                    tick={AXIS_TICK}
                    tickFormatter={(value: string) => shorten(value)}
                    axisLine={false}
                    tickLine={false}
                />
                <Legend
                    verticalAlign="top"
                    align="left"
                    iconType="square"
                    iconSize={10}
                    itemSorter={null}
                    formatter={(value: string) => <span style={{ color: 'var(--foreground)' }}>{value}</span>}
                    wrapperStyle={{ fontSize: 12, paddingBottom: 8 }}
                />
                <Tooltip
                    cursor={{ fill: 'var(--chart-grid)', opacity: 0.5 }}
                    content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0].payload as (typeof data)[number];
                        return (
                            <TooltipBox
                                title={`${row.location} (${row.total} data)`}
                                lines={categories.map((category, index) => ({
                                    label: category.label,
                                    value: `${row.counts[category.value] ?? 0} (${Math.round(Number(row[category.value as keyof typeof row]) || 0)}%)`,
                                    color: RAMP[index],
                                }))}
                            />
                        );
                    }}
                />
                {categories.map((category, index) => (
                    <Bar
                        key={category.value}
                        dataKey={category.value}
                        name={category.label}
                        stackId="share"
                        fill={RAMP[index]}
                        stroke="var(--chart-surface)"
                        strokeWidth={2}
                        barSize={20}
                        isAnimationActive={false}
                    />
                ))}
            </BarChart>
        </ResponsiveContainer>
    );
}

function MonthlyAverageChart({ rows }: { rows: MonthRow[] }) {
    return (
        <ResponsiveContainer width="100%" height={240}>
            <LineChart data={rows} margin={{ top: 12, right: 16, bottom: 4, left: -16 }}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey="label" tick={AXIS_TICK} axisLine={{ stroke: 'var(--chart-axis)' }} tickLine={false} minTickGap={12} />
                <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={AXIS_TICK} axisLine={false} tickLine={false} />
                <Tooltip
                    cursor={{ stroke: 'var(--chart-axis)' }}
                    content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0].payload as MonthRow;
                        return (
                            <TooltipBox
                                title={row.label}
                                lines={[
                                    { label: 'Rata-rata PHP', value: formatScore(row.average) },
                                    { label: 'Jumlah data', value: String(row.data_points) },
                                ]}
                            />
                        );
                    }}
                />
                <Line
                    type="linear"
                    dataKey="average"
                    stroke="var(--chart-bar)"
                    strokeWidth={2}
                    dot={{ r: 4, fill: 'var(--chart-bar)', stroke: 'var(--chart-surface)', strokeWidth: 2 }}
                    activeDot={{ r: 6, stroke: 'var(--chart-surface)', strokeWidth: 2 }}
                    connectNulls={false}
                    isAnimationActive={false}
                />
            </LineChart>
        </ResponsiveContainer>
    );
}

function MonthlyCountChart({ rows }: { rows: MonthRow[] }) {
    return (
        <ResponsiveContainer width="100%" height={240}>
            <BarChart data={rows} margin={{ top: 20, right: 8, bottom: 4, left: -16 }}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey="label" tick={AXIS_TICK} axisLine={{ stroke: 'var(--chart-axis)' }} tickLine={false} minTickGap={12} />
                <YAxis allowDecimals={false} tick={AXIS_TICK} axisLine={false} tickLine={false} />
                <Tooltip
                    cursor={{ fill: 'var(--chart-grid)', opacity: 0.5 }}
                    content={({ active, payload }) =>
                        active && payload?.length ? (
                            <TooltipBox
                                title={(payload[0].payload as MonthRow).label}
                                lines={[{ label: 'Pemeriksaan', value: String((payload[0].payload as MonthRow).examinations) }]}
                            />
                        ) : null
                    }
                />
                <Bar dataKey="examinations" fill="var(--chart-bar)" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                    {rows.length <= 12 && <LabelList dataKey="examinations" position="top" style={{ fill: 'var(--foreground)', fontSize: 12 }} />}
                </Bar>
            </BarChart>
        </ResponsiveContainer>
    );
}
