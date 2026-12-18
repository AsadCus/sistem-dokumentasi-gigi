import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { KeyRound, type LucideIcon, Palette, UserCog, UserRound } from 'lucide-react';

export interface SettingsItem {
    title: string;
    description: string;
    url: string;
    icon: LucideIcon;
    adminOnly?: boolean;
}

export const settingsItems: SettingsItem[] = [
    { title: 'Profil', description: 'Nama dan alamat email', url: '/settings/profile', icon: UserRound },
    { title: 'Password', description: 'Ganti password akun', url: '/settings/password', icon: KeyRound },
    { title: 'Anggota tim', description: 'Tambah atau hapus akun peneliti', url: '/settings/users', icon: UserCog, adminOnly: true },
    { title: 'Tampilan', description: 'Terang, gelap, atau mengikuti sistem', url: '/settings/appearance', icon: Palette },
];

/** The settings pages this user may open (Anggota tim is for admins only). */
export function useSettingsItems(): SettingsItem[] {
    const { auth } = usePage<SharedData>().props;

    return settingsItems.filter((item) => !item.adminOnly || auth.can.manageUsers);
}

/**
 * Desktop: "Pengaturan" with a side menu. Phones: the page's own title only; the menu is the
 * Pengaturan list page, which the top bar's back link returns to.
 */
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
    const currentPath = usePage().url.split('?')[0];
    const items = useSettingsItems();
    const current = items.find((item) => item.url === currentPath);

    return (
        <div className="px-4 py-6">
            <div className="md:hidden">
                <Heading title={current?.title ?? 'Pengaturan'} />
            </div>
            <div className="hidden md:block">
                <Heading title="Pengaturan" description="Kelola profil, password, dan tampilan" />
            </div>

            <div className="flex flex-col md:flex-row md:space-x-12">
                <aside className="hidden w-48 shrink-0 md:block">
                    <nav className="flex flex-col space-y-1">
                        {items.map((item) => (
                            <Button
                                key={item.url}
                                size="sm"
                                variant="ghost"
                                asChild
                                className={cn('w-full justify-start', currentPath === item.url && 'bg-sidebar-accent text-sidebar-accent-foreground')}
                            >
                                <Link href={item.url} prefetch>
                                    <item.icon className="h-4 w-4" />
                                    {item.title}
                                </Link>
                            </Button>
                        ))}
                    </nav>
                </aside>

                <div className="min-w-0 flex-1 md:max-w-2xl">
                    <section className="max-w-xl space-y-12">{children}</section>
                </div>
            </div>
        </div>
    );
}
