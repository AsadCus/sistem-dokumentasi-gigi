import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { Info } from 'lucide-react';
import { type ReactNode } from 'react';

export interface FieldRequirements {
    /** Shows a red asterisk. Mirror the server-side `required` rule. */
    required?: boolean;
    /** What the field is for; shown in a tooltip next to the label. */
    hint?: string;
    /** A sample value, shown in the tooltip under the hint. */
    example?: string;
    /** The value is calculated, not entered (e.g. age); shows "(otomatis)". */
    auto?: boolean;
}

interface FormFieldProps extends FieldRequirements {
    label: string;
    htmlFor?: string;
    error?: string;
    /** Extra content on the right of the label row, such as a link. */
    labelAction?: ReactNode;
    className?: string;
    children: ReactNode;
}

/**
 * The one way to lay out a form field: label, requirement marker, optional hint,
 * the input itself, then the validation error. Use it for every field in app forms.
 */
export function FormField({ label, htmlFor, error, required, hint, example, auto, labelAction, className, children }: FormFieldProps) {
    return (
        <div className={cn('grid gap-2', className)}>
            <div className="flex items-center gap-1.5">
                <Label htmlFor={htmlFor}>
                    {label}
                    {auto ? (
                        <span className="text-muted-foreground ml-1 font-normal">(otomatis)</span>
                    ) : required ? (
                        <span className="text-destructive ml-0.5" aria-hidden>
                            *
                        </span>
                    ) : (
                        <span className="text-muted-foreground ml-1 font-normal">(opsional)</span>
                    )}
                </Label>
                {(hint || example) && (
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger type="button" tabIndex={-1} className="text-muted-foreground hover:text-foreground">
                                <Info className="h-3.5 w-3.5" />
                                <span className="sr-only">Info {label}</span>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-64">
                                {hint && <p>{hint}</p>}
                                {example && <p className="opacity-80">Contoh: {example}</p>}
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                )}
                {labelAction && <div className="ml-auto">{labelAction}</div>}
            </div>
            {children}
            <InputError message={error} />
        </div>
    );
}
