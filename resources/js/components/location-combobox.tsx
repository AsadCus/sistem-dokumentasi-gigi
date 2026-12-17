import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import locationRoutes from '@/routes/locations';
import { type LocationOption } from '@/types';
import { Check, ChevronsUpDown, LoaderCircle, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';

/** A picked location: an existing one (id set) or a new name typed by the user (id null). */
export interface LocationValue {
    id: number | null;
    name: string;
}

interface LocationComboboxProps {
    id?: string;
    value: LocationValue | null;
    onChange: (value: LocationValue | null) => void;
    invalid?: boolean;
}

/**
 * Searchable location select. Typing a name that does not exist offers to create it;
 * the location is created on the server when the form is saved.
 */
export function LocationCombobox({ id, value, onChange, invalid }: LocationComboboxProps) {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [options, setOptions] = useState<LocationOption[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!open) {
            return;
        }

        const controller = new AbortController();
        const timeout = setTimeout(() => {
            setLoading(true);
            fetch(locationRoutes.options.url({ query: { search } }), { headers: { Accept: 'application/json' }, signal: controller.signal })
                .then((response) => response.json())
                .then((data: LocationOption[]) => setOptions(data))
                .catch(() => {})
                .finally(() => setLoading(false));
        }, 200);

        return () => {
            clearTimeout(timeout);
            controller.abort();
        };
    }, [search, open]);

    const typed = search.trim();
    const exactMatch = options.some((option) => option.name.toLowerCase() === typed.toLowerCase());

    const select = (next: LocationValue) => {
        onChange(next);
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
                    className={cn('w-full justify-between font-normal', !value && 'text-muted-foreground', invalid && 'border-destructive')}
                >
                    <span className="min-w-0 truncate">
                        {value ? value.name : 'Pilih atau ketik lokasi'}
                        {value && value.id === null && <span className="text-muted-foreground ml-2 text-xs">(baru)</span>}
                    </span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                <Command shouldFilter={false}>
                    <CommandInput placeholder="Cari lokasi..." value={search} onValueChange={setSearch} />
                    <CommandList>
                        {loading && options.length === 0 ? (
                            <div className="flex justify-center py-6">
                                <LoaderCircle className="text-muted-foreground h-4 w-4 animate-spin" />
                            </div>
                        ) : (
                            <CommandEmpty>{typed ? 'Lokasi belum ada.' : 'Belum ada lokasi.'}</CommandEmpty>
                        )}
                        {options.length > 0 && (
                            <CommandGroup>
                                {options.map((option) => (
                                    <CommandItem key={option.id} value={String(option.id)} onSelect={() => select(option)}>
                                        <Check className={cn('h-4 w-4', value?.id === option.id ? 'opacity-100' : 'opacity-0')} />
                                        {option.name}
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        )}
                        {typed && !exactMatch && (
                            <CommandGroup>
                                <CommandItem value={`new:${typed}`} onSelect={() => select({ id: null, name: typed })}>
                                    <Plus className="h-4 w-4" />
                                    <span className="truncate">
                                        Tambah lokasi baru: <span className="font-medium">{typed}</span>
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
