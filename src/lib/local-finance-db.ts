import type { FinanceState } from "./finance-types";

type Commit = (updater: (state: FinanceState) => FinanceState) => Promise<void>;
let getState: () => FinanceState;
let commit: Commit;

export function configureFinanceDb(stateReader: () => FinanceState, stateCommit: Commit) {
  getState = stateReader;
  commit = stateCommit;
}

const tableKeys = {
  wishes: "wishes",
  jars: "jars",
  goose_transactions: "gooseTransactions",
  income_records: "incomeRecords",
  diary_entries: "diary",
  recurring_costs: "recurringCosts",
  owned_items: "ownedItems",
} as const;

const fields: Record<string, string> = {
  target_amount: "targetAmount", current_amount: "currentAmount", image_url: "imageUrl", core_wish: "coreWish",
  linked_wish_id: "linkedWishId", goose_amount: "gooseAmount", jars_amount: "jarsAmount", spending_amount: "spendingAmount",
  next_date: "nextDate", purchase_date: "purchaseDate", target_daily_cost: "targetDailyCost", default_currency: "defaultCurrency",
  goose_pct: "goose", jars_pct: "jars", spending_pct: "spending",
};

function camelRow(row: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(row).filter(([key]) => key !== "user_id" && key !== "updated_at").map(([key, value]) => [fields[key] ?? key, value ?? ""]));
}

class Query implements PromiseLike<{ data: unknown; error: null }> {
  private action: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  private payload: Record<string, unknown> | Record<string, unknown>[] = {};
  private filters: [string, unknown][] = [];
  constructor(private table: string) {}
  select() { return this; }
  order() { return this; }
  maybeSingle() { return this; }
  single() { return this; }
  insert(value: Record<string, unknown> | Record<string, unknown>[]) { this.action = "insert"; this.payload = value; return this; }
  update(value: Record<string, unknown>) { this.action = "update"; this.payload = value; return this; }
  upsert(value: Record<string, unknown>) { this.action = "upsert"; this.payload = value; return this; }
  delete() { this.action = "delete"; return this; }
  eq(field: string, value: unknown) { if (field !== "user_id") this.filters.push([fields[field] ?? field, value]); return this; }
  private matches(row: Record<string, unknown>) { return this.filters.every(([key, value]) => row[key] === value); }

  private async run() {
    if (!commit || !getState) throw new Error("Choose an Obsidian Vault first");
    if (this.table === "user_settings") {
      if (this.action !== "select") {
        const row = camelRow(this.payload as Record<string, unknown>);
        await commit((state) => ({ ...state, split: { goose: Number(row.goose ?? state.split.goose), jars: Number(row.jars ?? state.split.jars), spending: Number(row.spending ?? state.split.spending) }, settings: { defaultCurrency: String(row.defaultCurrency ?? state.settings.defaultCurrency) as FinanceState["settings"]["defaultCurrency"] } }));
      }
      return { data: null, error: null as null };
    }
    const key = tableKeys[this.table as keyof typeof tableKeys];
    if (!key) throw new Error(`Unknown MoneyDuck table: ${this.table}`);
    let inserted: Record<string, unknown> | null = null;
    if (this.action !== "select") {
      await commit((state) => {
        let rows = [...(state[key] as unknown as Record<string, unknown>[])];
        if (this.action === "insert") {
          const incoming = (Array.isArray(this.payload) ? this.payload : [this.payload]).map((item) => ({ id: crypto.randomUUID(), ...camelRow(item) }));
          inserted = incoming[0];
          rows = [...incoming, ...rows];
        } else if (this.action === "update") {
          const changes = camelRow(this.payload as Record<string, unknown>);
          rows = rows.map((row) => this.matches(row) ? { ...row, ...changes } : row);
        } else if (this.action === "delete") {
          rows = rows.filter((row) => !this.matches(row));
        }
        return { ...state, [key]: rows } as FinanceState;
      });
    }
    const selected = (getState()[key] as unknown as Record<string, unknown>[]).filter((row) => this.matches(row));
    return { data: inserted ?? selected, error: null as null };
  }
  then<TResult1 = { data: unknown; error: null }, TResult2 = never>(onfulfilled?: ((value: { data: unknown; error: null }) => TResult1 | PromiseLike<TResult1>) | null, onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null) {
    return this.run().then(onfulfilled, onrejected);
  }
}

export const vaultDb = { from(table: string) { return new Query(table); } };
