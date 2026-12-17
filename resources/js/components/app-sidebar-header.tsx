import AppLogoIcon from '@/components/app-logo-icon';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { type BreadcrumbItem as BreadcrumbItemType } from '@/types';
import { Link } from '@inertiajs/react';
import { ChevronLeft } from 'lucide-react';

export function AppSidebarHeader({ breadcrumbs = [] }: { breadcrumbs?: BreadcrumbItemType[] }) {
    const current = breadcrumbs[breadcrumbs.length - 1];
    const parent = breadcrumbs.length > 1 ? breadcrumbs[breadcrumbs.length - 2] : null;

    return (
        <header className="border-sidebar-border/50 bg-background/95 supports-[backdrop-filter]:bg-background/85 sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b px-4 backdrop-blur transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 md:static md:h-16 md:bg-transparent md:backdrop-blur-none">
            {/* Phones: back to the parent page, and the current page title. */}
            <div className="flex min-w-0 items-center gap-2 md:hidden">
                {parent ? (
                    <Link href={parent.href} className="hover:bg-muted -ml-2 rounded-md p-1.5" aria-label={`Kembali ke ${parent.title}`}>
                        <ChevronLeft className="h-5 w-5" />
                    </Link>
                ) : (
                    <span className="bg-primary text-primary-foreground flex h-7 w-7 items-center justify-center rounded-md">
                        <AppLogoIcon className="h-4 w-4 fill-current" />
                    </span>
                )}
                <span className="truncate font-medium">{current?.title ?? 'Dokumentasi Gigi'}</span>
            </div>

            <div className="hidden items-center gap-2 md:flex">
                <SidebarTrigger className="-ml-1" />
                <Breadcrumbs breadcrumbs={breadcrumbs} />
            </div>
        </header>
    );
}
