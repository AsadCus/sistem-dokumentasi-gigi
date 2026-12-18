import { cn } from '@/lib/utils';
import { type LucideIcon } from 'lucide-react';
import { type ReactNode } from 'react';

interface EmptyStateProps {
    icon: LucideIcon;
    title: string;
    description?: ReactNode;
    /** Usually one button: the first thing to do. */
    action?: ReactNode;
    className?: string;
}

/** What a page shows before it has any data: what will appear here, and the first step to take. */
export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
    return (
        <div className={cn('flex flex-col items-center px-6 py-12 text-center', className)}>
            <span className="bg-sidebar-accent text-sidebar-accent-foreground mb-4 flex h-12 w-12 items-center justify-center rounded-full">
                <Icon className="h-6 w-6" />
            </span>
            <p className="font-medium">{title}</p>
            {description && <p className="text-muted-foreground mt-1 max-w-sm text-sm">{description}</p>}
            {action && <div className="mt-5">{action}</div>}
        </div>
    );
}
