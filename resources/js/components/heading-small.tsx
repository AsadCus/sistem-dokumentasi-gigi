export default function HeadingSmall({ title, description }: { title: string; description?: string }) {
    return (
        <header>
            {/* On phones the settings layout already shows this title as the page heading. */}
            <h3 className="mb-0.5 text-base font-medium max-md:sr-only">{title}</h3>
            {description && <p className="text-muted-foreground text-sm">{description}</p>}
        </header>
    );
}
