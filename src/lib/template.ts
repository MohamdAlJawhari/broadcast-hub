const PLACEHOLDER = /{{\s*([^{}]+?)\s*}}/g;

// "Hi {{ name }}, order {{order}}" -> ["name", "order"]
export function findPlaceholders(template: string): string[] {
    const names = new Set<string>();
    for (const match of template.matchAll(PLACEHOLDER)) names.add(match[1].trim());
    return [...names];
}

// Replace each {{key}} with the contact's value; a missing value becomes ""
export function renderMessage(template: string, fields: Record<string, unknown> | null | undefined): string {
    return template.replace(PLACEHOLDER, (_, key: string) => {
        const value = fields?.[key.trim()];
        return value === null || value === undefined ? "" : String(value);
    });
}