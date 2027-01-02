// Reads a CSV exported from another tool into the tickets the API imports.

export const IMPORT_FIELDS = ["title", "description", "list", "priority", "labels", "assigneeEmail", "dueDate", "startDate", "completed"] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];
export type ColumnMapping = Partial<Record<ImportField, string>>;
export type DateOrder = "dmy" | "mdy";
export type CsvImportItem = {
  title: string;
  description?: string;
  list?: string;
  priority?: string;
  labels?: string[];
  assigneeEmail?: string;
  dueDate?: string;
  startDate?: string;
  completed?: boolean;
};

export const MAX_IMPORT_ITEMS = 500;

/** RFC 4180, with the delimiter taken from the first line (comma, semicolon or tab). */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const firstLine = source.slice(0, source.search(/[\r\n]|$/));
  const delimiter = [",", ";", "\t"].reduce((best, next) => (firstLine.split(next).length > firstLine.split(best).length ? next : best));
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (source[i + 1] === '"') cell += source[++i];
      else quoted = false;
    } else if (char === '"' && cell === "") quoted = true;
    else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i++;
      rows.push([...row, cell]);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell !== "" || row.length > 0) rows.push([...row, cell]);
  return rows.filter((cells) => cells.some((value) => value.trim() !== ""));
}

// Column names used by the exports of Asana, Jira, Linear, ClickUp and Trello, and their Spanish equivalents.
const HEADERS: Record<ImportField, string[]> = {
  title: ["title", "name", "summary", "task name", "card name", "título", "titulo", "nombre"],
  description: ["description", "notes", "task content", "card description", "descripción", "descripcion"],
  list: ["status", "section/column", "column", "list", "list name", "state", "estado", "lista", "columna"],
  priority: ["priority", "prioridad"],
  labels: ["labels", "tags", "etiquetas"],
  assigneeEmail: ["assignee email", "assignee", "assignees", "asignado"],
  dueDate: ["due date", "due", "fecha límite", "fecha limite", "fecha de entrega"],
  startDate: ["start date", "fecha de inicio"],
  completed: ["completed", "completed at", "completado"],
};

export function guessMapping(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  for (const field of IMPORT_FIELDS) {
    const header = HEADERS[field].map((name) => headers.find((h) => h.trim().toLowerCase() === name)).find(Boolean);
    if (header) mapping[field] = header;
  }
  return mapping;
}

const SLASHED = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/;

/** "dmy" or "mdy" for dates like 03/04/2027; a number over 12 settles it. */
export function guessDateOrder(values: string[]): DateOrder {
  return values.some((value) => Number(SLASHED.exec(value.trim())?.[1] ?? 0) > 12) ? "dmy" : "mdy";
}

export const isSlashedDate = (value: string) => SLASHED.test(value.trim());

/** YYYY-MM-DD, or undefined for a date that cannot be read. */
export function toIsoDate(value: string, order: DateOrder): string | undefined {
  const text = value.trim();
  const pad = (n: number) => String(n).padStart(2, "0");
  const build = (year: number, month: number, day: number) => {
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? `${year}-${pad(month)}-${pad(day)}` : undefined;
  };
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text);
  if (iso) return build(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const slashed = SLASHED.exec(text);
  if (slashed) {
    const [first, second] = [Number(slashed[1]), Number(slashed[2])];
    return build(Number(slashed[3]), order === "dmy" ? second : first, order === "dmy" ? first : second);
  }
  // Written months ("Jan 5, 2027", "02/Jan/27 9:00 AM" from Jira).
  const written = /[a-z]{3}/i.test(text) ? new Date(text.replace(/^(\d{1,2})\/([a-z]{3})\/(\d{2})\b/i, "$1 $2 20$3")) : null;
  return written && !Number.isNaN(written.getTime()) ? build(written.getFullYear(), written.getMonth() + 1, written.getDate()) : undefined;
}

/** Rows without a title are left out. Repeated column names (Jira's "Labels") are read together. */
export function toImportItems(headers: string[], rows: string[][], mapping: ColumnMapping, order: DateOrder): CsvImportItem[] {
  const read = (row: string[], field: ImportField) =>
    mapping[field] ? headers.flatMap((header, i) => (header === mapping[field] && row[i]?.trim() ? [row[i].trim()] : [])) : [];
  return rows.flatMap((row) => {
    const first = (field: ImportField) => read(row, field)[0];
    const title = first("title");
    if (!title) return [];
    const labels = [...new Set(read(row, "labels").flatMap((value) => value.replace(/^\[|\]$/g, "").split(/[,;]/)).map((label) => label.trim().slice(0, 50)).filter(Boolean))].slice(0, 20);
    const email = first("assigneeEmail");
    const completed = first("completed");
    const due = toIsoDate(first("dueDate") ?? "", order);
    const start = toIsoDate(first("startDate") ?? "", order);
    const description = first("description");
    const list = first("list");
    const priority = first("priority");
    return [
      {
        title: title.slice(0, 500),
        ...(description && { description: description.slice(0, 20_000) }),
        ...(list && { list: list.slice(0, 100) }),
        ...(priority && { priority: priority.slice(0, 20) }),
        ...(labels.length > 0 && { labels }),
        ...(email?.includes("@") && { assigneeEmail: email.slice(0, 320) }),
        ...(due && { dueDate: due }),
        ...(start && { startDate: start }),
        ...(completed && !/^(false|no|0)$/i.test(completed) && { completed: true }),
      },
    ];
  });
}
