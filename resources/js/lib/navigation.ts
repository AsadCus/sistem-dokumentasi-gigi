import { type NavItem } from '@/types';
import { BarChart3, ClipboardPlus, FolderOpen, LayoutGrid, MapPin, Users } from 'lucide-react';

/** Main menu, shared by the desktop sidebar and the mobile bottom navigation. */
export const mainNavItems: NavItem[] = [
    { title: 'Beranda', url: '/dashboard', icon: LayoutGrid },
    { title: 'Input pemeriksaan', url: '/examinations/create', icon: ClipboardPlus },
    { title: 'Storage Data', url: '/examinations', icon: FolderOpen },
    { title: 'Responden', url: '/respondents', icon: Users },
    { title: 'Analisis', url: '/analysis', icon: BarChart3 },
    { title: 'Lokasi', url: '/locations', icon: MapPin },
];

/** The URL among `urls` that best matches the current page: exact, or the longest parent path. */
export function activeUrl(urls: string[], currentUrl: string): string | undefined {
    const path = currentUrl.split('?')[0];

    return urls.filter((url) => path === url || path.startsWith(`${url}/`)).sort((a, b) => b.length - a.length)[0];
}
