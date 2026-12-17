import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import respondentRoutes from '@/routes/respondents';
import { type RespondentOption } from '@/types';
import { Check, ChevronsUpDown, LoaderCircle, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';

/** An existing respondent, or a new one identified only by the typed name. */
export type RespondentChoice = { existing: RespondentOption } | { newName: string };

interface RespondentComboboxProps {
    id?: string;
    value: RespondentChoice | null;
    onChange: (value: RespondentChoice) => void;
    invalid?: boolean;
}

/** Searches the user's own respondents; typing a name that is not there offers to add a new respondent. */
export function RespondentCombobox({ id, value, onChange, invalid }: RespondentComboboxProps) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [options, setOptions] = useState<RespondentOption[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!open) return;

        const controller = new AbortController();
        const timeout = setTimeout(() => {
            setLoading(true);
            fetch(respondentRoutes.options.url({ query: { search } }), { headers: { Accept: 'application/json' }, signal: controller.signal })
                .then((response) => response.json())
                .then((data: RespondentOption[]) => setOptions(data))
                .catch(() => {})
                .finally(() => setLoading(false));
        }, 200);

        return () => {
            clearTimeout(timeout);
            controller.abort();
        };
    }, [search, open]);

    const typed = search.trim();
    const selectedId = value && 'existing' in value ? value.existing.id : null;
    const label = value ? ('existing' in value ? `${value.existing.name} · ${value.existing.code}` : value.newName) : null;

    const choose = (choice: RespondentChoice) => {
        onChange(choice);
        setOpen(false);
        setSearch('');
    };

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    id={id}
                    type="button"
                    variant="outline"
                    role="combobox"
                    aria-expanded={open}
                    aria-invalid={invalid}
                    className={cn(
                        'h-auto min-h-10 w-full justify-between font-normal',
                        !value && 'text-muted-foreground',
                        invalid && 'border-destructive',
                    )}
                >
                    <span className="min-w-0 truncate text-left">
                        {label ?? 'Cari nama atau kode responden'}
                        {value && 'newName' in value && <span className="text-muted-foreground ml-2 text-xs">(responden baru)</span>}
                    </span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                <Command shouldFilter={false}>
                    <CommandInput placeholder="Ketik nama atau kode..." value={search} onValueChange={setSearch} />
                    <CommandList>
                        {loading && options.length === 0 ? (
                            <div className="flex justify-center py-6">
                                <LoaderCircle className="text-muted-foreground h-4 w-4 animate-spin" />
                            </div>
                        ) : (
                            <CommandEmpty>{typed ? 'Responden tidak ditemukan.' : 'Belum ada responden.'}</CommandEmpty>
                        )}
                        {options.length > 0 && (
                            <CommandGroup>
                                {options.map((option) => (
                                    <CommandItem key={option.id} value={String(option.id)} onSelect={() => choose({ existing: option })}>
                                        <Check className={cn('h-4 w-4', selectedId === option.id ? 'opacity-100' : 'opacity-0')} />
                                        <div className="min-w-0">
                                            <p className="truncate">{option.name}</p>
                                            <p className="text-muted-foreground truncate text-xs">
                                                {option.code} · {option.location.name}
                                            </p>
                                        </div>
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        )}
                        {typed && (
                            <CommandGroup>
                                <CommandItem value={`new:${typed}`} onSelect={() => choose({ newName: typed })}>
                                    <UserPlus className="h-4 w-4" />
                                    <span className="truncate">
                                        Tambah responden baru: <span className="font-medium">{typed}</span>
                                    </span>
                                </CommandItem>
                            </CommandGroup>
                        )}
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
}
