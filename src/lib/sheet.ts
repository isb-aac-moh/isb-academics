// Reads rows pasted from a spreadsheet (tab-separated, as Excel and Google Sheets copy them) or a
// CSV file. The first row is the header; headers are matched without case, spaces or punctuation,
// so "Course code", "course_code" and "COURSE CODE" are the same column.

export type SheetRow = Record<string, string>;

export const headerKey = (h: string) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"' && cur === "") quoted = true;
    else if (ch === sep) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((v) => v.trim());
}

/** Header row plus one object per non-empty row, keyed by headerKey(). */
export function parseSheet(text: string): { headers: string[]; rows: SheetRow[] } {
  const lines = text.replace(/\r\n?/g, "\n").split("\n").filter((l) => l.trim() !== "");
  if (lines.length === 0) return { headers: [], rows: [] };
  const sep = lines[0].includes("\t") ? "\t" : ",";
  const headers = splitCsvLine(lines[0], sep).map(headerKey);
  const rows = lines.slice(1).map((line) => {
    const values = splitCsvLine(line, sep);
    return Object.fromEntries(headers.map((h, i) => [h, values[i] ?? ""]));
  });
  return { headers, rows };
}

/** "yes"/"no"/blank → true/false/null. Anything else is an error the caller reports. */
export function yesNo(v: string): boolean | null | undefined {
  const s = v.trim().toLowerCase();
  if (s === "") return null;
  if (["yes", "y", "true", "1"].includes(s)) return true;
  if (["no", "n", "false", "0"].includes(s)) return false;
  return undefined;
}

/** Blank → null; a number → that number; anything else → undefined (an error). */
export function num(v: string): number | null | undefined {
  const s = v.trim().replace(/%$/, "");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** A date as ISB's calendars write it (07-Sep-2026, 18-07-2026, 18/07/2026, 7 Sep 2026) or as
    2026-09-07 → "2026-09-07". Blank → null; anything else → undefined (an error). Day first, never month first. */
export function isoDate(v: string): string | null | undefined {
  const s = v.trim();
  if (s === "") return null;
  let y: number, m: number, d: number;
  let r = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (r) [y, m, d] = [Number(r[1]), Number(r[2]), Number(r[3])];
  else if ((r = s.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4})$/))) [d, m, y] = [Number(r[1]), Number(r[2]), Number(r[3])];
  else if ((r = s.match(/^(\d{1,2})[- ]([A-Za-z]{3})[A-Za-z]*,?[- ](\d{4})$/))) [d, m, y] = [Number(r[1]), MONTHS.indexOf(r[2].toLowerCase()) + 1, Number(r[3])];
  else return undefined;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (m < 1 || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return undefined;
  return date.toISOString().slice(0, 10);
}

/** "Finance; Marketing" → ["Finance", "Marketing"]. */
export const list = (v: string) => v.split(/[;|]/).map((x) => x.trim()).filter(Boolean);
