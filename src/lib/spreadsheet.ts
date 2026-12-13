import Papa from "papaparse";
import ExcelJS from "exceljs";
import BadRequestException from "@/exceptions/bad-request-exception";

export type SheetRow = Record<string, string>;

// "Phone Number " -> "phone_number", so placeholders are predictable: {{phone_number}}
export function cleanHeader(h: string): string {
    return h.trim().toLowerCase().replace(/\s+/g, "_");
}

// Trim and remove one leading ' (CSV formula protection, as your YAML says)
function cleanValue(v: unknown): string {
    return String(v ?? "").trim().replace(/^'/, "");
}

export async function readSpreadsheet(file: File): Promise<SheetRow[]> {
    const name = file.name.toLowerCase();
    if (name.endsWith(".csv")) return readCsv(await file.text());
    if (name.endsWith(".xlsx")) return readXlsx(await file.arrayBuffer());
    throw new BadRequestException("Only .csv and .xlsx files are supported");
}

function readCsv(text: string): SheetRow[] {
    const result = Papa.parse<Record<string, unknown>>(text, {
        header: true,                 // first line = column names
        skipEmptyLines: "greedy",     // ignore blank lines, even ones with only commas
        transformHeader: cleanHeader,
    });
    return result.data.map((row) =>
        Object.fromEntries(Object.entries(row).map(([k, v]) => [k, cleanValue(v)]))
    );
}

async function readXlsx(data: ArrayBuffer): Promise<SheetRow[]> {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(data);
    // ...rest unchanged

    const sheet = workbook.worksheets[0];
    if (!sheet) throw new BadRequestException("The file has no sheets");

    // Row 1 = headers. ExcelJS columns start at 1, not 0.
    const headers: string[] = [];
    sheet.getRow(1).eachCell((cell, col) => { headers[col] = cleanHeader(cell.text); });

    const rows: SheetRow[] = [];
    sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return; // skip the header row
        const obj: SheetRow = {};
        headers.forEach((h, col) => { if (h) obj[h] = cleanValue(row.getCell(col).text); });
        rows.push(obj);
    });
    return rows;
}