import { ConfirmDialog } from '@/components/confirm-dialog';
import HeadingSmall from '@/components/heading-small';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { formatDate } from '@/lib/format';
import { type BreadcrumbItem } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import { LoaderCircle, Trash2, UserPlus } from 'lucide-react';
import { type FormEventHandler, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Anggota tim', href: '/settings/users' }];

interface TeamMember {
    id: number;
    name: string;
    email: string;
    created_at: string | null;
    is_current: boolean;
}

export default function Users({ users }: { users: TeamMember[] }) {
    const [adding, setAdding] = useState(false);
    const [removing, setRemoving] = useState<TeamMember | null>(null);
    const [removingNow, setRemovingNow] = useState(false);

    const remove = () => {
        if (!removing) return;
        router.delete(route('users.destroy', removing.id), {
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
                        <HeadingSmall title="Anggota tim" description="Tidak ada pendaftaran publik. Akun baru hanya bisa dibuat di sini." />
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

            <AddUserDialog open={adding} onClose={() => setAdding(false)} />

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

function AddUserDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        name: '',
        email: '',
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
        post(route('users.store'), { preserveScroll: true, onSuccess: close });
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
                        <div className="grid gap-2">
                            <Label htmlFor="member-name">Nama</Label>
                            <Input id="member-name" value={data.name} onChange={(e) => setData('name', e.target.value)} required autoFocus />
                            <InputError message={errors.name} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="member-email">Email</Label>
                            <Input id="member-email" type="email" value={data.email} onChange={(e) => setData('email', e.target.value)} required />
                            <InputError message={errors.email} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="member-password">Password</Label>
                            <Input
                                id="member-password"
                                type="password"
                                autoComplete="new-password"
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                required
                            />
                            <InputError message={errors.password} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="member-password-confirmation">Ulangi password</Label>
                            <Input
                                id="member-password-confirmation"
                                type="password"
                                autoComplete="new-password"
                                value={data.password_confirmation}
                                onChange={(e) => setData('password_confirmation', e.target.value)}
                                required
                            />
                        </div>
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
