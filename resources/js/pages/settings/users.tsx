import { ConfirmDialog } from '@/components/confirm-dialog';
import { FormField } from '@/components/form-field';
import HeadingSmall from '@/components/heading-small';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { formatDate } from '@/lib/format';
import userRoutes from '@/routes/users';
import { type BreadcrumbItem } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import { LoaderCircle, Trash2, UserPlus } from 'lucide-react';
import { type FormEventHandler, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Pengaturan', href: '/settings' },
    { title: 'Anggota tim', href: '/settings/users' },
];

interface TeamMember {
    id: number;
    name: string;
    email: string;
    role: string;
    role_label: string;
    respondents_count: number;
    created_at: string | null;
    is_current: boolean;
}

interface RoleOption {
    value: string;
    label: string;
}

export default function Users({ users, roles }: { users: TeamMember[]; roles: RoleOption[] }) {
    const [adding, setAdding] = useState(false);
    const [removing, setRemoving] = useState<TeamMember | null>(null);
    const [removingNow, setRemovingNow] = useState(false);

    const remove = () => {
        if (!removing) return;
        router.delete(userRoutes.destroy.url(removing.id), {
            preserveScroll: true,
            onStart: () => setRemovingNow(true),
            onFinish: () => {
                setRemovingNow(false);
                setRemoving(null);
            },
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Anggota tim" />

            <SettingsLayout>
                <div className="space-y-6">
                    <div className="flex items-start justify-between gap-4">
                        <HeadingSmall
                            title="Anggota tim"
                            description="Tidak ada pendaftaran publik. Admin melihat semua data; peneliti hanya melihat responden yang ia catat."
                        />
                        <Button onClick={() => setAdding(true)} className="shrink-0">
                            <UserPlus className="h-4 w-4" />
                            Tambah
                        </Button>
                    </div>

                    <ul className="divide-y rounded-xl border">
                        {users.map((user) => (
                            <li key={user.id} className="flex items-center gap-4 px-4 py-3">
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium">
                                        {user.name}
                                        {user.is_current && (
                                            <Badge variant="secondary" className="ml-2 font-normal">
                                                Anda
                                            </Badge>
                                        )}
                                    </p>
                                    <p className="text-muted-foreground truncate text-sm">{user.email}</p>
                                </div>
                                <Badge variant={user.role === 'admin' ? 'default' : 'outline'} className="font-normal">
                                    {user.role_label}
                                </Badge>
                                <p className="text-muted-foreground hidden text-sm md:block">{user.respondents_count} responden</p>
                                <p className="text-muted-foreground hidden text-sm sm:block">Sejak {formatDate(user.created_at)}</p>
                                {!user.is_current && (
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="text-destructive hover:text-destructive"
                                        onClick={() => setRemoving(user)}
                                    >
                                        <Trash2 className="h-4 w-4" />
                                        <span className="sr-only">Hapus {user.name}</span>
                                    </Button>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            </SettingsLayout>

            <AddUserDialog open={adding} roles={roles} onClose={() => setAdding(false)} />

            <ConfirmDialog
                open={removing !== null}
                onOpenChange={(open) => !open && setRemoving(null)}
                title="Hapus anggota tim?"
                description={removing ? `${removing.name} (${removing.email}) tidak akan bisa masuk lagi.` : undefined}
                processing={removingNow}
                onConfirm={remove}
            />
        </AppLayout>
    );
}

function AddUserDialog({ open, roles, onClose }: { open: boolean; roles: RoleOption[]; onClose: () => void }) {
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        name: '',
        email: '',
        role: 'peneliti',
        password: '',
        password_confirmation: '',
    });

    const close = () => {
        reset();
        clearErrors();
        onClose();
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(userRoutes.store.url(), { preserveScroll: true, onSuccess: close });
    };

    return (
        <Dialog open={open} onOpenChange={(value) => !value && close()}>
            <DialogContent>
                <form onSubmit={submit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>Tambah anggota tim</DialogTitle>
                        <DialogDescription>Bagikan email dan password ini ke anggota baru. Password bisa diganti setelah masuk.</DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-4">
                        <FormField label="Nama" htmlFor="member-name" required error={errors.name}>
                            <Input id="member-name" value={data.name} onChange={(e) => setData('name', e.target.value)} required autoFocus />
                        </FormField>
                        <FormField label="Email" htmlFor="member-email" required error={errors.email} hint="Dipakai untuk masuk dan reset password.">
                            <Input id="member-email" type="email" value={data.email} onChange={(e) => setData('email', e.target.value)} required />
                        </FormField>
                        <FormField
                            label="Peran"
                            htmlFor="member-role"
                            required
                            error={errors.role}
                            hint="Admin melihat semua data dan mengelola anggota tim. Peneliti hanya melihat responden yang ia catat."
                        >
                            <Select value={data.role} onValueChange={(value) => setData('role', value)}>
                                <SelectTrigger id="member-role">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {roles.map((role) => (
                                        <SelectItem key={role.value} value={role.value}>
                                            {role.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </FormField>
                        <FormField label="Password" htmlFor="member-password" required error={errors.password} hint="Minimal 8 karakter.">
                            <Input
                                id="member-password"
                                type="password"
                                autoComplete="new-password"
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                required
                            />
                        </FormField>
                        <FormField label="Ulangi password" htmlFor="member-password-confirmation" required>
                            <Input
                                id="member-password-confirmation"
                                type="password"
                                autoComplete="new-password"
                                value={data.password_confirmation}
                                onChange={(e) => setData('password_confirmation', e.target.value)}
                                required
                            />
                        </FormField>
                    </div>

                    <DialogFooter className="gap-2">
                        <Button type="button" variant="secondary" onClick={close}>
                            Batal
                        </Button>
                        <Button type="submit" disabled={processing}>
                            {processing && <LoaderCircle className="h-4 w-4 animate-spin" />}
                            Tambah anggota
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
