import { SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { type NavItem } from '@/types';
import { Link, usePage } from '@inertiajs/react';

/** The item whose URL is the longest match for the current path, so sub-pages keep their menu item active. */
function activeUrl(items: NavItem[], currentUrl: string): string | undefined {
    const path = currentUrl.split('?')[0];

    return items
        .map((item) => item.url)
        .filter((url) => path === url || path.startsWith(`${url}/`))
        .sort((a, b) => b.length - a.length)[0];
}

export function NavMain({ items = [] }: { items: NavItem[] }) {
    const page = usePage();
    const active = activeUrl(items, page.url);

    return (
        <SidebarGroup className="px-2 py-0">
            <SidebarGroupLabel>Menu</SidebarGroupLabel>
            <SidebarMenu>
                {items.map((item) => (
                    <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton asChild isActive={item.url === active}>
                            <Link href={item.url} prefetch>
                                {item.icon && <item.icon />}
                                <span>{item.title}</span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                ))}
            </SidebarMenu>
        </SidebarGroup>
    );
}
