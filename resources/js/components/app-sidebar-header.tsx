import AppLogoIcon from '@/components/app-logo-icon';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { type BreadcrumbItem as BreadcrumbItemType } from '@/types';
import { Link } from '@inertiajs/react';
import { ChevronLeft } from 'lucide-react';

export function AppSidebarHeader({ breadcrumbs = [] }: { breadcrumbs?: BreadcrumbItemType[] }) {
    const parent = breadcrumbs.length > 1 ? breadcrumbs[breadcrumbs.length - 2] : null;

    return (
        <header className="border-sidebar-border/50 bg-background/95 supports-[backdrop-filter]:bg-background/85 sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b px-4 backdrop-blur transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 md:static md:h-16 md:bg-transparent md:backdrop-blur-none">
            {/* Phones: the page itself carries its title, so the bar shows where "back" goes, or the app name on top-level pages. */}
            <div className="flex min-w-0 items-center gap-2 md:hidden">
                {parent ? (
                    <Link
                        href={parent.href}
                        className="hover:bg-muted -ml-2 flex min-h-10 min-w-0 items-center gap-1 rounded-md py-1.5 pr-2.5 pl-1.5"
                        aria-label={`Kembali ke ${parent.title}`}
                    >
                        <ChevronLeft className="h-5 w-5 shrink-0" />
                        <span className="truncate font-medium">{parent.title}</span>
                    </Link>
                ) : (
                    <>
                        <span className="bg-primary text-primary-foreground flex h-7 w-7 shrink-0 items-center justify-center rounded-md">
                            <AppLogoIcon className="h-4 w-4 fill-current" />
                        </span>
                        <span className="truncate font-semibold">Dokumentasi Gigi</span>
                    </>
                )}
            </div>

            <div className="hidden items-center gap-2 md:flex">
                <SidebarTrigger className="-ml-1" />
                <Breadcrumbs breadcrumbs={breadcrumbs} />
            </div>
        </header>
    );
}
