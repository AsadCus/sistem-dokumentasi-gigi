import { LucideIcon } from 'lucide-react';

export interface Auth {
    user: User;
    can: { manageUsers: boolean };
}

export interface BreadcrumbItem {
    title: string;
    href: string;
}

export interface NavGroup {
    title: string;
    items: NavItem[];
}

export interface NavItem {
    title: string;
    url: string;
    icon?: LucideIcon | null;
    isActive?: boolean;
}

export interface SharedData {
    name: string;
    quote: { message: string; author: string };
    auth: Auth;
    flash: { success: string | null; error: string | null; created: boolean };
    [key: string]: unknown;
}

/** Laravel's length-aware paginator, as serialized to JSON. */
export interface Paginated<T> {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
}

/** Search, sort and pagination state of a server-side table. */
export interface TableFilters {
    search: string | null;
    sort: string;
    direction: 'asc' | 'desc';
    per_page: number;
    [key: string]: string | number | null;
}

export interface LocationOption {
    id: number;
    name: string;
}

export interface Location extends LocationOption {
    address: string | null;
    respondents_count: number;
    created_at: string | null;
}

export type Gender = 'L' | 'P';

export interface Respondent {
    id: number;
    code: string;
    name: string;
    gender: Gender;
    gender_label: string;
    birth_date: string;
    age: number;
    location: LocationOption;
    notes: string | null;
    created_by: { id: number; name: string } | null;
}

export interface User {
    id: number;
    name: string;
    email: string;
    avatar?: string;
    role: 'admin' | 'peneliti';
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
    [key: string]: unknown; // This allows for additional properties...
}

export interface RespondentOption extends Respondent {
    examination_dates: string[];
}
