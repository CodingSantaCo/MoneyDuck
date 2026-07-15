import { dump, load } from "js-yaml";
import type { RecordKind } from "./finance-types";

type UnknownMap = Record<string, unknown>;

const knownFields: Record<RecordKind, string[]> = {
  wish: ["id", "type", "title", "description", "targetAmount", "currentAmount", "imageUrl", "priority", "coreWish"],
  jar: ["id", "type", "name", "targetAmount", "currentAmount", "linkedWishId"],
  transaction: ["id", "type", "transactionType", "amount", "note", "date"],
  income: ["id", "type", "amount", "gooseAmount", "jarsAmount", "spendingAmount", "note", "date"],
  diary: ["id", "type", "title", "body", "amount", "date"],
  "recurring-cost": ["id", "type", "name", "amount", "currency", "cadence", "nextDate", "category", "active"],
  "owned-item": ["id", "type", "name", "amount", "currency", "purchaseDate", "category", "targetDailyCost", "active"],
  settings: ["type", "goose", "jars", "spending", "defaultCurrency"],
};

function splitFrontmatter(text: string) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/);
  if (!match) throw new Error("Markdown frontmatter is missing or malformed");
  const value = load(match[1]);
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Markdown frontmatter must be an object");
  }
  return { frontmatter: value as UnknownMap, body: match[2].trim() };
}

export function parseRecord<T extends UnknownMap>(kind: RecordKind, text: string) {
  const { frontmatter } = splitFrontmatter(text);
  if (frontmatter.type !== kind) throw new Error(`Expected ${kind} record`);
  const record: UnknownMap = {};
  const extra: UnknownMap = {};
  for (const [key, value] of Object.entries(frontmatter)) {
    (knownFields[kind].includes(key) ? record : extra)[key] = value;
  }
  delete record.type;
  if (kind === "transaction" && "transactionType" in record) {
    record.type = record.transactionType;
    delete record.transactionType;
  }
  return { record: record as T, extra };
}

export function serializeRecord(kind: RecordKind, record: UnknownMap, extra: UnknownMap = {}) {
  const raw = { ...extra, ...record, type: kind } as UnknownMap;
  if (kind === "transaction") {
    raw.transactionType = record.type;
    raw.type = kind;
    delete raw.note;
    raw.note = record.note;
  }
  const heading = String(record.title ?? record.name ?? (kind === "settings" ? "MoneyDuck settings" : kind));
  const prose = String(record.description ?? record.body ?? record.note ?? "");
  return `---\n${dump(raw, { noRefs: true, lineWidth: -1 }).trim()}\n---\n\n# ${heading}\n${prose ? `\n${prose}\n` : ""}`;
}

export function sanitizeFilename(value: string) {
  return value
    .normalize("NFKC")
    .replace(/[\\/:*?"<>|]/g, " ")
    .replace(/\.\./g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/g, "")
    .slice(0, 80) || "Untitled";
}

export function recordFilename(label: string, id: string) {
  return `${sanitizeFilename(label)}--${sanitizeFilename(id)}.md`;
}
