import AppLogoIcon from '@/components/app-logo-icon';
import { home } from '@/routes';
import { Link } from '@inertiajs/react';

interface AuthLayoutProps {
    children: React.ReactNode;
    name?: string;
    title?: string;
    description?: string;
}

export default function AuthSimpleLayout({ children, title, description }: AuthLayoutProps) {
    return (
        <div className="bg-background relative flex min-h-svh flex-col items-center justify-center p-6 md:p-10">
            {/* A soft wash of the brand blue behind the card. */}
            <div
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,color-mix(in_oklab,var(--primary)_14%,transparent),transparent_70%)]"
            />
            <div className="relative w-full max-w-sm">
                <Link href={home.url()} className="mb-8 flex flex-col items-center gap-3">
                    <span className="bg-primary text-primary-foreground flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm">
                        <AppLogoIcon className="size-8 fill-current" />
                    </span>
                    <span className="text-center">
                        <span className="block text-lg font-semibold tracking-tight">Dokumentasi Gigi</span>
                        <span className="text-muted-foreground block text-sm">Foto dan PHP Index untuk penelitian</span>
                    </span>
                </Link>

                <div className="bg-card rounded-2xl border p-6 shadow-sm">
                    <div className="mb-6 space-y-1">
                        <h1 className="text-lg font-semibold">{title}</h1>
                        {description && <p className="text-muted-foreground text-sm">{description}</p>}
                    </div>
                    {children}
                </div>
            </div>
        </div>
    );
}
