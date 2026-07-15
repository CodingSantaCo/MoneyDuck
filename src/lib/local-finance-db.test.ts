import { describe, expect, it } from "vitest";
import { configureFinanceDb, vaultDb } from "./local-finance-db";
import type { FinanceState } from "./finance-types";

function emptyState(): FinanceState {
  return { wishes: [], jars: [], gooseTransactions: [], split: { goose: 25, jars: 45, spending: 30 }, incomeRecords: [], diary: [], recurringCosts: [], ownedItems: [], settings: { defaultCurrency: "CNY" } };
}

describe("local finance database compatibility layer", () => {
  it("inserts, updates, and deletes records through Vault commits", async () => {
    let state = emptyState();
    configureFinanceDb(() => state, async (update) => { state = update(state); });
    await vaultDb.from("wishes").insert({ title: "Japan", description: "", target_amount: 100, current_amount: 10, image_url: "", priority: "High", core_wish: true });
    expect(state.wishes[0].targetAmount).toBe(100);
    const id = state.wishes[0].id;
    await vaultDb.from("wishes").update({ current_amount: 50 }).eq("id", id).eq("user_id", "local-vault");
    expect(state.wishes[0].currentAmount).toBe(50);
    await vaultDb.from("wishes").delete().eq("id", id).eq("user_id", "local-vault");
    expect(state.wishes).toEqual([]);
  });

  it("updates settings without losing the default currency", async () => {
    let state = emptyState();
    configureFinanceDb(() => state, async (update) => { state = update(state); });
    await vaultDb.from("user_settings").upsert({ goose_pct: 20, jars_pct: 50, spending_pct: 30, default_currency: "SGD" });
    expect(state.split).toEqual({ goose: 20, jars: 50, spending: 30 });
    expect(state.settings.defaultCurrency).toBe("SGD");
  });
});
