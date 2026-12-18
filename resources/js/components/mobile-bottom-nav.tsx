import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { UserInfo } from '@/components/user-info';
import { activeUrl } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import { logout } from '@/routes';
import { type SharedData } from '@/types';
import { Link, router, usePage } from '@inertiajs/react';
import { BarChart3, FolderOpen, LayoutGrid, LogOut, MapPin, Menu, Plus, Settings, UserCog, Users } from 'lucide-react';
import { type ComponentType, useState } from 'react';

const MORE_URLS = ['/analysis', '/locations', '/settings'];

/**
 * Bottom navigation for phones, where the app is used most. The centre button starts a new examination;
 * "Lainnya" holds the less frequent pages.
 */
export function MobileBottomNav() {
    const { url, props } = usePage<SharedData>();
    const [moreOpen, setMoreOpen] = useState(false);
    const active = activeUrl(['/dashboard', '/examinations', '/examinations/create', '/respondents', ...MORE_URLS], url);

    return (
        <>
            <nav
                className="bg-background/95 supports-[backdrop-filter]:bg-background/85 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
                aria-label="Navigasi utama"
            >
                <div className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
                    <NavLink href="/dashboard" label="Beranda" icon={LayoutGrid} active={active === '/dashboard'} />
                    <NavLink href="/examinations" label="Storage" icon={FolderOpen} active={active === '/examinations'} />
                    <Link
                        href="/examinations/create"
                        className="flex flex-col items-center gap-0.5 text-[11px] font-medium"
                        aria-current={active === '/examinations/create' ? 'page' : undefined}
                    >
                        <span
                            className={cn(
                                'bg-primary text-primary-foreground ring-background -mt-5 flex h-12 w-12 items-center justify-center rounded-full shadow-md ring-4',
                                active === '/examinations/create' && 'ring-primary/20',
                            )}
                        >
                            <Plus className="h-6 w-6" />
                        </span>
                        Input
                    </Link>
                    <NavLink href="/respondents" label="Responden" icon={Users} active={active === '/respondents'} />
                    <button
                        type="button"
                        onClick={() => setMoreOpen(true)}
                        className={cn(
                            'flex h-full flex-col items-center justify-center gap-1 text-[11px]',
                            active && MORE_URLS.includes(active) ? 'text-foreground font-medium' : 'text-muted-foreground',
                        )}
                    >
                        <Menu className="h-5 w-5" />
                        Lainnya
                    </button>
                </div>
            </nav>

            <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
                <SheetContent side="bottom" className="rounded-t-2xl pb-[calc(1rem+env(safe-area-inset-bottom))]">
                    <SheetHeader className="text-left">
                        <SheetTitle className="sr-only">Menu lainnya</SheetTitle>
                        <SheetDescription asChild>
                            <div className="flex items-center gap-2">
                                <UserInfo user={props.auth.user} showEmail />
                            </div>
                        </SheetDescription>
                    </SheetHeader>
                    <div className="grid gap-1 px-2">
                        <SheetLink href="/analysis" icon={BarChart3} label="Analisis" onNavigate={() => setMoreOpen(false)} />
                        <SheetLink href="/locations" icon={MapPin} label="Lokasi" onNavigate={() => setMoreOpen(false)} />
                        <SheetLink href="/settings/profile" icon={Settings} label="Pengaturan" onNavigate={() => setMoreOpen(false)} />
                        {props.auth.can.manageUsers && (
                            <SheetLink href="/settings/users" icon={UserCog} label="Anggota tim" onNavigate={() => setMoreOpen(false)} />
                        )}
                        <button
                            type="button"
                            onClick={() => {
                                setMoreOpen(false);
                                router.flushAll();
                                router.post(logout.url());
                            }}
                            className="text-destructive hover:bg-muted flex items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium"
                        >
                            <LogOut className="h-5 w-5" />
                            Keluar
                        </button>
                    </div>
                </SheetContent>
            </Sheet>
        </>
    );
}

interface NavLinkProps {
    href: string;
    label: string;
    icon: ComponentType<{ className?: string }>;
    active: boolean;
}

function NavLink({ href, label, icon: Icon, active }: NavLinkProps) {
    return (
        <Link
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
                'flex h-full flex-col items-center justify-center gap-1 text-[11px]',
                active ? 'text-foreground font-medium' : 'text-muted-foreground',
            )}
        >
            <Icon className={cn('h-5 w-5', active && 'stroke-[2.5]')} />
            {label}
        </Link>
    );
}

function SheetLink({
    href,
    icon: Icon,
    label,
    onNavigate,
}: {
    href: string;
    icon: ComponentType<{ className?: string }>;
    label: string;
    onNavigate: () => void;
}) {
    return (
        <Link href={href} onClick={onNavigate} className="hover:bg-muted flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium">
            <Icon className="text-muted-foreground h-5 w-5" />
            {label}
        </Link>
    );
}
