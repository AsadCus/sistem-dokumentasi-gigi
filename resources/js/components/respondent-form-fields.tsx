import InputError from '@/components/input-error';
import { LocationCombobox, type LocationValue } from '@/components/location-combobox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ageOn, today } from '@/lib/format';
import { type Gender, type Respondent } from '@/types';
import { useState } from 'react';

export interface RespondentFormData {
    name: string;
    gender: Gender | '';
    birth_date: string;
    location_id: number | null;
    location_name: string | null;
    notes: string;
    [key: string]: string | number | null;
}

export function respondentFormDefaults(respondent?: Respondent | null): RespondentFormData {
    return {
        name: respondent?.name ?? '',
        gender: respondent?.gender ?? '',
        birth_date: respondent?.birth_date ?? '',
        location_id: respondent?.location.id ?? null,
        location_name: null,
        notes: respondent?.notes ?? '',
    };
}

interface RespondentFormFieldsProps {
    data: RespondentFormData;
    setData: <K extends keyof RespondentFormData>(key: K, value: RespondentFormData[K]) => void;
    errors: Partial<Record<keyof RespondentFormData, string>>;
    /** Name of the currently selected location, for display. */
    locationLabel?: string | null;
    /** Date the age is calculated on: the examination date, or today. */
    ageDate?: string;
    disabled?: boolean;
}

/**
 * Respondent fields shared by the respondent pages and the examination form.
 * Age is never entered; it is derived from the birth date.
 */
export function RespondentFormFields({ data, setData, errors, locationLabel, ageDate, disabled }: RespondentFormFieldsProps) {
    // The form only holds the id (or a new name); the label of a picked location is kept here.
    const [location, setLocationState] = useState<LocationValue | null>(() =>
        data.location_id !== null
            ? { id: data.location_id, name: locationLabel ?? '' }
            : data.location_name
              ? { id: null, name: data.location_name }
              : null,
    );
    const age = ageOn(data.birth_date, ageDate ?? today());

    const setLocation = (value: LocationValue | null) => {
        setLocationState(value);
        setData('location_id', value?.id ?? null);
        setData('location_name', value && value.id === null ? value.name : null);
    };

    return (
        <div className="grid gap-5">
            <div className="grid gap-2">
                <Label htmlFor="name">Nama</Label>
                <Input
                    id="name"
                    value={data.name}
                    onChange={(e) => setData('name', e.target.value)}
                    placeholder="Nama lengkap responden"
                    autoComplete="off"
                    disabled={disabled}
                    required
                />
                <InputError message={errors.name} />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
                <div className="grid gap-2">
                    <Label htmlFor="gender">Jenis kelamin</Label>
                    <Select value={data.gender} onValueChange={(value) => setData('gender', value as Gender)} disabled={disabled}>
                        <SelectTrigger id="gender">
                            <SelectValue placeholder="Pilih jenis kelamin" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="L">Laki-laki</SelectItem>
                            <SelectItem value="P">Perempuan</SelectItem>
                        </SelectContent>
                    </Select>
                    <InputError message={errors.gender} />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="location">Lokasi</Label>
                    <LocationCombobox
                        id="location"
                        value={location}
                        onChange={setLocation}
                        invalid={Boolean(errors.location_id || errors.location_name)}
                    />
                    <InputError message={errors.location_id ?? errors.location_name} />
                </div>
            </div>

            <div className="grid grid-cols-[1fr_7rem] gap-5">
                <div className="grid gap-2">
                    <Label htmlFor="birth_date">Tanggal lahir</Label>
                    <Input
                        id="birth_date"
                        type="date"
                        value={data.birth_date}
                        max={today()}
                        onChange={(e) => setData('birth_date', e.target.value)}
                        disabled={disabled}
                        required
                    />
                    <InputError message={errors.birth_date} />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="age">Umur</Label>
                    <Input id="age" value={age !== null ? `${age} tahun` : ''} placeholder="Otomatis" disabled readOnly />
                </div>
            </div>

            <div className="grid gap-2">
                <Label htmlFor="notes">
                    Catatan <span className="text-muted-foreground font-normal">(opsional)</span>
                </Label>
                <Textarea
                    id="notes"
                    value={data.notes}
                    onChange={(e) => setData('notes', e.target.value)}
                    placeholder="Misalnya kelas atau informasi lain"
                    disabled={disabled}
                    rows={3}
                />
                <InputError message={errors.notes} />
            </div>
        </div>
    );
}
