import Heading from '@/components/heading';
import { UserInfo } from '@/components/user-info';
import AppLayout from '@/layouts/app-layout';
import { useSettingsItems } from '@/layouts/settings/layout';
import { logout } from '@/routes';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { ChevronRight, LogOut } from 'lucide-react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Pengaturan', href: '/settings' }];

/** The settings menu as a list, the way phone settings apps work; each row opens its own page. */
export default function SettingsIndex() {
    const { auth } = usePage<SharedData>().props;
    const items = useSettingsItems();

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Pengaturan" />

            <div className="mx-auto w-full max-w-xl px-4 py-6">
                <Heading title="Pengaturan" description="Kelola akun dan tampilan aplikasi" />

                <div className="bg-card mb-4 flex items-center gap-3 rounded-xl border p-4">
                    <UserInfo user={auth.user} showEmail />
                </div>

                <nav className="bg-card divide-y overflow-hidden rounded-xl border" aria-label="Menu pengaturan">
                    {items.map((item) => (
                        <Link key={item.url} href={item.url} prefetch className="hover:bg-muted/60 flex min-h-14 items-center gap-3 px-4 py-3">
                            <span className="bg-sidebar-accent text-sidebar-accent-foreground flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">
                                <item.icon className="h-4.5 w-4.5" />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block text-sm font-medium">{item.title}</span>
                                <span className="text-muted-foreground block truncate text-xs">{item.description}</span>
                            </span>
                            <ChevronRight className="text-muted-foreground h-4 w-4 shrink-0" />
                        </Link>
                    ))}
                </nav>

                <button
                    type="button"
                    onClick={() => {
                        router.flushAll();
                        router.post(logout.url());
                    }}
                    className="bg-card text-destructive hover:bg-muted/60 mt-4 flex min-h-14 w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium"
                >
                    <span className="bg-destructive/10 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">
                        <LogOut className="h-4.5 w-4.5" />
                    </span>
                    Keluar
                </button>
            </div>
        </AppLayout>
    );
}
