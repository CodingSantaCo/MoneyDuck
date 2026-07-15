import type { FinanceState, RecordKind } from "./finance-types";
import { parseRecord, recordFilename, serializeRecord } from "./markdown-codec";

type WritableDirectory = FileSystemDirectoryHandle & {
  entries(): AsyncIterableIterator<[string, FileSystemHandle]>;
  getDirectoryHandle(name: string, options?: FileSystemGetDirectoryOptions): Promise<WritableDirectory>;
};
type PickerWindow = Window & { showDirectoryPicker?: (options?: { mode?: "read" | "readwrite" }) => Promise<WritableDirectory> };
type PermissionDirectory = WritableDirectory & { queryPermission(options?: { mode?: "read" | "readwrite" }): Promise<PermissionState> };

function vaultHandleStore(mode: "read" | "write", value?: WritableDirectory) {
  return new Promise<WritableDirectory | undefined>((resolve, reject) => {
    const request = indexedDB.open("moneyduck-vault", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("handles");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const transaction = request.result.transaction("handles", mode === "read" ? "readonly" : "readwrite");
      const store = transaction.objectStore("handles");
      const operation = mode === "read" ? store.get("vault") : store.put(value, "vault");
      operation.onsuccess = () => resolve(operation.result as WritableDirectory | undefined);
      operation.onerror = () => reject(operation.error);
    };
  });
}

const folders = {
  wishes: "wishes",
  jars: "jars",
  gooseTransactions: "transactions",
  incomeRecords: "income",
  diary: "diary",
  recurringCosts: "recurring-costs",
  ownedItems: "owned-items",
} as const;

const kinds: Record<keyof typeof folders, RecordKind> = {
  wishes: "wish",
  jars: "jar",
  gooseTransactions: "transaction",
  incomeRecords: "income",
  diary: "diary",
  recurringCosts: "recurring-cost",
  ownedItems: "owned-item",
};

function labelOf(record: Record<string, unknown>) {
  return String(record.title ?? record.name ?? record.note ?? record.date ?? record.id ?? "Record");
}

async function writeText(directory: WritableDirectory, name: string, text: string) {
  const handle = await directory.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  await writable.write(text);
  await writable.close();
}

async function readFolder(directory: WritableDirectory, kind: RecordKind) {
  const records: Record<string, unknown>[] = [];
  const extras = new Map<string, Record<string, unknown>>();
  const errors: string[] = [];
  for await (const [name, handle] of directory.entries()) {
    if (handle.kind !== "file" || !name.endsWith(".md")) continue;
    try {
      const file = await (handle as FileSystemFileHandle).getFile();
      const parsed = parseRecord<Record<string, unknown>>(kind, await file.text());
      records.push(parsed.record);
      if (parsed.record.id) extras.set(String(parsed.record.id), parsed.extra);
    } catch (error) {
      errors.push(`${name}: ${error instanceof Error ? error.message : "Could not read file"}`);
    }
  }
  return { records, extras, errors };
}

export function isVaultSupported() {
  return typeof window !== "undefined" && typeof (window as PickerWindow).showDirectoryPicker === "function";
}

export class VaultStorage {
  readonly vaultName: string;
  private imagePaths = new Map<string, string>();
  private imageUrls: string[] = [];
  private extras = new Map<string, Record<string, unknown>>();
  private constructor(private root: WritableDirectory, vaultName: string) {
    this.vaultName = vaultName;
  }

  static async choose() {
    const picker = (window as PickerWindow).showDirectoryPicker;
    if (!picker) throw new Error("This browser cannot write to an Obsidian Vault. Use desktop Chrome or Edge.");
    const vault = await picker({ mode: "readwrite" });
    const root = await vault.getDirectoryHandle("MoneyDuck", { create: true }) as WritableDirectory;
    for (const folder of [...Object.values(folders), "assets"]) {
      await root.getDirectoryHandle(folder, { create: true });
    }
    await vaultHandleStore("write", vault);
    return new VaultStorage(root, vault.name);
  }

  static async restore() {
    const vault = await vaultHandleStore("read") as PermissionDirectory | undefined;
    if (!vault || await vault.queryPermission({ mode: "readwrite" }) !== "granted") return null;
    const root = await vault.getDirectoryHandle("MoneyDuck", { create: true }) as WritableDirectory;
    return new VaultStorage(root, vault.name);
  }

  async load(fallback: FinanceState) {
    const next: FinanceState = structuredClone(fallback);
    const errors: string[] = [];
    let foundRecords = false;

    for (const key of Object.keys(folders) as (keyof typeof folders)[]) {
      const directory = await this.root.getDirectoryHandle(folders[key]) as WritableDirectory;
      const result = await readFolder(directory, kinds[key]);
      (next[key] as Record<string, unknown>[]) = result.records;
      result.extras.forEach((extra, id) => this.extras.set(`${kinds[key]}:${id}`, extra));
      foundRecords ||= result.records.length > 0;
      errors.push(...result.errors.map((message) => `${folders[key]}/${message}`));
    }

    const assets = await this.root.getDirectoryHandle("assets") as WritableDirectory;
    for (const url of this.imageUrls) URL.revokeObjectURL(url);
    this.imageUrls = [];
    for (const wish of next.wishes) {
      if (!wish.imageUrl.startsWith("../assets/")) continue;
      this.imagePaths.set(wish.id, wish.imageUrl);
      try {
        const file = await (await assets.getFileHandle(wish.imageUrl.slice("../assets/".length))).getFile();
        const objectUrl = URL.createObjectURL(file);
        this.imageUrls.push(objectUrl);
        wish.imageUrl = objectUrl;
      } catch {
        errors.push(`assets: image for ${wish.title} is missing`);
      }
    }

    try {
      const settingsFile = await this.root.getFileHandle("settings.md");
      const settingsRecord = parseRecord<Record<string, unknown>>("settings", await (await settingsFile.getFile()).text());
      const parsed = settingsRecord.record;
      this.extras.set("settings", settingsRecord.extra);
      next.split = { goose: Number(parsed.goose), jars: Number(parsed.jars), spending: Number(parsed.spending) };
      next.settings = { defaultCurrency: String(parsed.defaultCurrency) as FinanceState["settings"]["defaultCurrency"] };
      foundRecords = true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "NotFoundError") {
        // A brand-new Vault is seeded below.
      } else {
        errors.push(`settings.md: ${error instanceof Error ? error.message : "Could not read settings"}`);
      }
    }

    if (!foundRecords) await this.write(fallback);
    return { state: foundRecords ? next : fallback, errors };
  }

  async write(state: FinanceState) {
    for (const key of Object.keys(folders) as (keyof typeof folders)[]) {
      const directory = await this.root.getDirectoryHandle(folders[key], { create: true }) as WritableDirectory;
      const keep = new Set<string>();
      for (const record of state[key] as unknown as Record<string, unknown>[]) {
        const name = recordFilename(labelOf(record), String(record.id));
        keep.add(name);
        const persisted = key === "wishes" && String(record.imageUrl ?? "").startsWith("blob:")
          ? { ...record, imageUrl: this.imagePaths.get(String(record.id)) ?? "" }
          : record;
        await writeText(directory, name, serializeRecord(kinds[key], persisted, this.extras.get(`${kinds[key]}:${String(record.id)}`)));
      }
      for await (const [name, handle] of directory.entries()) {
        if (handle.kind === "file" && name.endsWith(".md") && !keep.has(name)) {
          await directory.removeEntry(name);
        }
      }
    }
    await writeText(this.root, "settings.md", serializeRecord("settings", {
      goose: state.split.goose,
      jars: state.split.jars,
      spending: state.split.spending,
      defaultCurrency: state.settings.defaultCurrency,
    }, this.extras.get("settings")));
  }

  async saveImage(file: File, id: string) {
    const assets = await this.root.getDirectoryHandle("assets", { create: true });
    const extension = file.name.split(".").pop()?.replace(/[^a-z0-9]/gi, "").toLowerCase() || "jpg";
    const name = `${id}.${extension}`;
    const handle = await assets.getFileHandle(name, { create: true });
    const writable = await handle.createWritable();
    await writable.write(file);
    await writable.close();
    return `../assets/${name}`;
  }
}
