import Papa from "papaparse";

const VALID_PHONE = /^\+\d+$/;

// Cells starting with = + - @ get a leading ' so spreadsheet programs don't run them as formulas.
// Valid phone numbers ("+" then digits only) are left alone. The importer strips the ' again.
export function escapeCell(value: unknown): string {
    if (value === null || value === undefined) return "";
    const text = typeof value === "object" ? JSON.stringify(value) : String(value);
    if (VALID_PHONE.test(text)) return text;
    return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

export function toCsv(columns: string[], rows: Record<string, unknown>[]): string {
    return Papa.unparse({
        fields: columns,
        data: rows.map((row) => columns.map((c) => escapeCell(row[c]))),
    });
}

export function csvResponse(csv: string, filename: string): Response {
    // The BOM makes Excel read the file as UTF-8 (Arabic names, emoji)
    return new Response("\uFEFF" + csv, {
        status: 200,
        headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="${filename}"`,
            "Cache-Control": "no-store",
        },
    });
}
