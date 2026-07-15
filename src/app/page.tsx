"use client";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BookOpenText,
  Calendar,
  Check,
  Feather,
  Gift,
  Goal,
  ImagePlus,
  Landmark,
  LayoutDashboard,
  Laptop,
  Pencil,
  PiggyBank,
  Plus,
  ReceiptText,
  Repeat,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import React, { createContext, FormEvent, useContext, useMemo, useState } from "react";
import { configureFinanceDb, vaultDb } from "@/lib/local-finance-db";
import { isVaultSupported, VaultStorage } from "@/lib/vault-storage";

type PageId =
  | "dashboard"
  | "wishes"
  | "jars"
  | "goose"
  | "splitter"
  | "costs"
  | "diary";

type CurrencyCode = "CNY" | "SGD" | "USD" | "EUR" | "JPY" | "GBP";

type UserSettings = {
  defaultCurrency: CurrencyCode;
};

type Wish = {
  id: string;
  title: string;
  description: string;
  targetAmount: number;
  currentAmount: number;
  imageUrl: string;
  priority: "Low" | "Medium" | "High";
  coreWish: boolean;
};

type Jar = {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  linkedWishId: string;
};

type GooseTransaction = {
  id: string;
  type: "deposit" | "withdraw" | "yield";
  amount: number;
  note: string;
  date: string;
};

type IncomeSplit = {
  goose: number;
  jars: number;
  spending: number;
};

type IncomeRecord = {
  id: string;
  amount: number;
  gooseAmount: number;
  jarsAmount: number;
  spendingAmount: number;
  note: string;
  date: string;
};

type DiaryEntry = {
  id: string;
  title: string;
  body: string;
  amount?: number;
  date: string;
};

type RecurringCost = {
  id: string;
  name: string;
  amount: number;
  currency: CurrencyCode;
  cadence: "weekly" | "monthly" | "yearly";
  nextDate: string;
  category: string;
  active: boolean;
};

type OwnedItem = {
  id: string;
  name: string;
  amount: number;
  currency: CurrencyCode;
  purchaseDate: string;
  category: string;
  targetDailyCost: number;
  active: boolean;
};

type FinanceState = {
  wishes: Wish[];
  jars: Jar[];
  gooseTransactions: GooseTransaction[];
  split: IncomeSplit;
  incomeRecords: IncomeRecord[];
  diary: DiaryEntry[];
  recurringCosts: RecurringCost[];
  ownedItems: OwnedItem[];
  settings: UserSettings;
};

const storageKey = "moneyduck-state-v1";
type User = { id: string };

type WishRow = {
  id: string;
  title: string;
  description: string;
  target_amount: number | string;
  current_amount: number | string;
  image_url: string;
  priority: Wish["priority"];
  core_wish: boolean;
};

type JarRow = {
  id: string;
  name: string;
  target_amount: number | string;
  current_amount: number | string;
  linked_wish_id: string | null;
};

type GooseTransactionRow = {
  id: string;
  type: GooseTransaction["type"];
  amount: number | string;
  note: string;
  date: string;
};

type IncomeRecordRow = {
  id: string;
  amount: number | string;
  goose_amount: number | string;
  jars_amount: number | string;
  spending_amount: number | string;
  note: string;
  date: string;
};

type DiaryEntryRow = {
  id: string;
  title: string;
  body: string;
  amount: number | string | null;
  date: string;
};

type SettingsRow = {
  goose_pct: number | string;
  jars_pct: number | string;
  spending_pct: number | string;
  default_currency?: string | null;
};

type RecurringCostRow = {
  id: string;
  name: string;
  amount: number | string;
  currency: string | null;
  cadence: RecurringCost["cadence"];
  next_date: string;
  category: string | null;
  active: boolean | null;
};

type OwnedItemRow = {
  id: string;
  name: string;
  amount: number | string;
  currency: string | null;
  purchase_date: string;
  category: string | null;
  target_daily_cost: number | string | null;
  active: boolean | null;
};

const currencyOptions: CurrencyCode[] = ["CNY", "SGD", "USD", "EUR", "JPY", "GBP"];

const CurrencyContext = createContext<CurrencyCode>("CNY");

const starterState: FinanceState = {
  wishes: [
    {
      id: "wish-1",
      title: "Creative sabbatical",
      description: "A three-month reserve for writing, learning, and deep rest.",
      targetAmount: 9000,
      currentAmount: 2600,
      imageUrl:
        "https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=900&q=80",
      priority: "High",
      coreWish: true,
    },
    {
      id: "wish-2",
      title: "Japan spring trip",
      description: "Flights, ryokan stays, train pass, and food budget.",
      targetAmount: 4200,
      currentAmount: 1350,
      imageUrl:
        "https://images.unsplash.com/photo-1528164344705-47542687000d?auto=format&fit=crop&w=900&q=80",
      priority: "Medium",
      coreWish: true,
    },
  ],
  jars: [
    {
      id: "jar-1",
      name: "Freedom jar",
      targetAmount: 9000,
      currentAmount: 2600,
      linkedWishId: "wish-1",
    },
    {
      id: "jar-2",
      name: "Travel jar",
      targetAmount: 4200,
      currentAmount: 1350,
      linkedWishId: "wish-2",
    },
  ],
  gooseTransactions: [
    {
      id: "goose-1",
      type: "deposit",
      amount: 1500,
      note: "Monthly asset-building transfer",
      date: "2026-05-01",
    },
    {
      id: "goose-2",
      type: "yield",
      amount: 64,
      note: "Dividend and interest income",
      date: "2026-05-03",
    },
  ],
  split: { goose: 25, jars: 45, spending: 30 },
  incomeRecords: [
    {
      id: "income-1",
      amount: 5000,
      gooseAmount: 1250,
      jarsAmount: 2250,
      spendingAmount: 1500,
      note: "Starter monthly income",
      date: "2026-05-01",
    },
  ],
  diary: [
    {
      id: "diary-1",
      title: "Protected the goose account",
      body: "Moved bonus income into long-term assets before planning spending.",
      amount: 800,
      date: "2026-05-02",
    },
  ],
  recurringCosts: [
    {
      id: "recurring-1",
      name: "Music subscription",
      amount: 15,
      currency: "SGD",
      cadence: "monthly",
      nextDate: "2026-06-15",
      category: "Subscription",
      active: true,
    },
  ],
  ownedItems: [
    {
      id: "owned-1",
      name: "Laptop",
      amount: 15000,
      currency: "CNY",
      purchaseDate: "2026-06-01",
      category: "Electronics",
      targetDailyCost: 20,
      active: true,
    },
  ],
  settings: {
    defaultCurrency: "CNY",
  },
};

const navItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "wishes", label: "Wishes", icon: Gift },
  { id: "jars", label: "Savings Jars", icon: PiggyBank },
  { id: "goose", label: "Goose Account", icon: Landmark },
  { id: "splitter", label: "Income Splitter", icon: ReceiptText },
  { id: "costs", label: "Daily Costs", icon: Calendar },
  { id: "diary", label: "Success Diary", icon: BookOpenText },
] satisfies { id: PageId; label: string; icon: typeof LayoutDashboard }[];

function isCurrencyCode(value: string | null | undefined): value is CurrencyCode {
  return currencyOptions.includes(value as CurrencyCode);
}

function money(value: number, currency: CurrencyCode = "CNY") {
  return new Intl.NumberFormat(currency === "CNY" ? "zh-CN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: currency === "JPY" ? 0 : 2,
  }).format(Number.isFinite(value) ? value : 0);
}

function useMoney() {
  const defaultCurrency = useContext(CurrencyContext);
  return (value: number, currency = defaultCurrency) => money(value, currency);
}

function daysSince(date: string) {
  const start = new Date(`${date}T00:00:00`);
  if (Number.isNaN(start.getTime())) return 1;
  const now = new Date(`${today()}T00:00:00`);
  const diff = now.getTime() - start.getTime();
  return Math.max(1, Math.floor(diff / 86400000) + 1);
}

function dailyCost(item: OwnedItem) {
  return item.amount / daysSince(item.purchaseDate);
}

function targetDate(item: OwnedItem) {
  if (!item.targetDailyCost || item.targetDailyCost <= 0) return "";
  const requiredDays = Math.ceil(item.amount / item.targetDailyCost);
  const date = new Date(`${item.purchaseDate}T00:00:00`);
  date.setDate(date.getDate() + requiredDays - 1);
  return date.toISOString().slice(0, 10);
}

function monthlyCost(cost: RecurringCost) {
  if (cost.cadence === "weekly") return (cost.amount * 52) / 12;
  if (cost.cadence === "yearly") return cost.amount / 12;
  return cost.amount;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function reportActionError(error: unknown) {
  console.error(error);
  let message = "Action failed. Check Vault permission and file format.";

  if (error instanceof Error) {
    message = error.message;
  } else if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    const parts = [
      typeof record.message === "string" ? record.message : "",
      typeof record.details === "string" ? record.details : "",
      typeof record.hint === "string" ? record.hint : "",
      typeof record.code === "string" ? `Code: ${record.code}` : "",
    ].filter(Boolean);

    if (parts.length) {
      message = parts.join("\n");
    }
  } else if (typeof error === "string") {
    message = error;
  }

  window.alert(message);
}

function withTimeout<T>(promise: Promise<T>, message: string, ms = 10000) {
  return Promise.race([
    promise,
    new Promise<T>((_resolve, reject) => {
      window.setTimeout(() => reject(new Error(message)), ms);
    }),
  ]);
}

function numberValue(value: number | string | null | undefined) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function progress(current: number, target: number) {
  if (!target) return 0;
  return Math.min(100, Math.max(0, (current / target) * 100));
}

function syncJarWithWish(jar: Jar, wish: Wish) {
  return {
    ...jar,
    targetAmount: wish.targetAmount,
    currentAmount: wish.currentAmount,
  };
}

function allocateAcrossJars(jars: Jar[], amount: number) {
  if (!jars.length || amount <= 0) return jars;
  const remaining = jars.map((jar) => Math.max(0, jar.targetAmount - jar.currentAmount));
  const totalRemaining = remaining.reduce((sum, value) => sum + value, 0);

  return jars.map((jar, index) => {
    const share =
      totalRemaining > 0 ? (amount * remaining[index]) / totalRemaining : amount / jars.length;
    return {
      ...jar,
      currentAmount: Math.min(jar.targetAmount || jar.currentAmount + share, jar.currentAmount + share),
    };
  });
}

function normalizeFinanceState(state: Partial<FinanceState>): FinanceState {
  const wishes = Array.isArray(state.wishes) ? state.wishes : starterState.wishes;
  const jars = Array.isArray(state.jars) ? state.jars : starterState.jars;
  const gooseTransactions = Array.isArray(state.gooseTransactions)
    ? state.gooseTransactions
    : starterState.gooseTransactions;
  const diary = Array.isArray(state.diary) ? state.diary : starterState.diary;
  const incomeRecords = Array.isArray(state.incomeRecords)
    ? state.incomeRecords
    : starterState.incomeRecords;
  const recurringCosts = Array.isArray(state.recurringCosts)
    ? state.recurringCosts
    : starterState.recurringCosts;
  const ownedItems = Array.isArray(state.ownedItems) ? state.ownedItems : starterState.ownedItems;
  const split = state.split ?? starterState.split;
  const settings = state.settings ?? starterState.settings;

  return {
    wishes,
    gooseTransactions,
    split,
    incomeRecords,
    diary,
    recurringCosts,
    ownedItems,
    settings: {
      defaultCurrency: isCurrencyCode(settings.defaultCurrency)
        ? settings.defaultCurrency
        : starterState.settings.defaultCurrency,
    },
    jars: jars.map((jar) => {
      const linkedWish = wishes.find((wish) => wish.id === jar.linkedWishId);
      return linkedWish ? syncJarWithWish(jar, linkedWish) : jar;
    }),
  };
}

function mapWish(row: WishRow): Wish {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    targetAmount: numberValue(row.target_amount),
    currentAmount: numberValue(row.current_amount),
    imageUrl: row.image_url ?? "",
    priority: row.priority ?? "Medium",
    coreWish: Boolean(row.core_wish),
  };
}

function mapJar(row: JarRow): Jar {
  return {
    id: row.id,
    name: row.name,
    targetAmount: numberValue(row.target_amount),
    currentAmount: numberValue(row.current_amount),
    linkedWishId: row.linked_wish_id ?? "",
  };
}

function mapGooseTransaction(row: GooseTransactionRow): GooseTransaction {
  return {
    id: row.id,
    type: row.type,
    amount: numberValue(row.amount),
    note: row.note ?? "",
    date: row.date,
  };
}

function mapIncomeRecord(row: IncomeRecordRow): IncomeRecord {
  return {
    id: row.id,
    amount: numberValue(row.amount),
    gooseAmount: numberValue(row.goose_amount),
    jarsAmount: numberValue(row.jars_amount),
    spendingAmount: numberValue(row.spending_amount),
    note: row.note ?? "",
    date: row.date,
  };
}

function mapDiaryEntry(row: DiaryEntryRow): DiaryEntry {
  return {
    id: row.id,
    title: row.title,
    body: row.body ?? "",
    amount: row.amount == null ? undefined : numberValue(row.amount),
    date: row.date,
  };
}

function mapRecurringCost(row: RecurringCostRow): RecurringCost {
  return {
    id: row.id,
    name: row.name,
    amount: numberValue(row.amount),
    currency: isCurrencyCode(row.currency) ? row.currency : "CNY",
    cadence: row.cadence ?? "monthly",
    nextDate: row.next_date,
    category: row.category ?? "",
    active: row.active ?? true,
  };
}

function mapOwnedItem(row: OwnedItemRow): OwnedItem {
  return {
    id: row.id,
    name: row.name,
    amount: numberValue(row.amount),
    currency: isCurrencyCode(row.currency) ? row.currency : "CNY",
    purchaseDate: row.purchase_date,
    category: row.category ?? "",
    targetDailyCost: numberValue(row.target_daily_cost),
    active: row.active ?? true,
  };
}

function fileToDataUrl(file: File) {
  if (!file.type.startsWith("image/")) return Promise.resolve("");

  return new Promise<string>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      const maxSize = 1200;
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");

      if (!context) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Could not prepare image"));
        return;
      }

      context.drawImage(image, 0, 0, width, height);
      URL.revokeObjectURL(objectUrl);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    };

    image.src = objectUrl;
  });
}

let activeVault: VaultStorage | null = null;

function useFinanceState() {
  const [state, reactSetState] = useState<FinanceState>(starterState);
  const [vault, setVault] = useState<VaultStorage | null>(null);
  const [loading, setLoading] = useState(false);
  const [vaultError, setVaultError] = useState("");
  const stateRef = React.useRef(state);
  const queueRef = React.useRef(Promise.resolve());

  const commit = React.useCallback(async (updater: (current: FinanceState) => FinanceState) => {
    const next = normalizeFinanceState(updater(stateRef.current));
    if (!activeVault) throw new Error("Choose an Obsidian Vault first");
    queueRef.current = queueRef.current.then(() => activeVault!.write(next));
    await queueRef.current;
    stateRef.current = next;
    reactSetState(next);
  }, []);

  const setState: React.Dispatch<React.SetStateAction<FinanceState>> = React.useCallback((value) => {
    void commit((current) => typeof value === "function" ? value(current) : value).catch(reportActionError);
  }, [commit]);

  configureFinanceDb(() => stateRef.current, commit);

  React.useEffect(() => {
    if (!isVaultSupported()) return;
    setLoading(true);
    VaultStorage.restore()
      .then(async (restored) => {
        if (!restored) return;
        const loaded = await restored.load(starterState);
        activeVault = restored;
        setVault(restored);
        stateRef.current = normalizeFinanceState(loaded.state);
        reactSetState(stateRef.current);
        setVaultError(loaded.errors.join("\n"));
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  async function connect() {
    setLoading(true);
    setVaultError("");
    try {
      const selected = await VaultStorage.choose();
      const loaded = await selected.load(starterState);
      activeVault = selected;
      setVault(selected);
      stateRef.current = normalizeFinanceState(loaded.state);
      reactSetState(stateRef.current);
      setVaultError(loaded.errors.join("\n"));
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setVaultError(error instanceof Error ? error.message : "Could not open the Vault");
    } finally {
      setLoading(false);
    }
  }

  async function refresh() {
    if (!vault) return;
    const loaded = await vault.load(starterState);
    stateRef.current = normalizeFinanceState(loaded.state);
    reactSetState(stateRef.current);
    setVaultError(loaded.errors.join("\n"));
  }

  function changeVault() {
    activeVault = null;
    setVault(null);
  }

  return { state, setState, user: vault ? { id: "local-vault" } : null, vault, loading, vaultError, connect, refresh, changeVault };
}

async function uploadWishImage(_client: unknown, _userId: string, file: File) {
  if (!activeVault) throw new Error("Choose an Obsidian Vault first");
  return activeVault.saveImage(file, uid("wish-image"));
}

function VaultGate({ children, vault, loading, error, connect }: { children: React.ReactNode; vault: VaultStorage | null; loading: boolean; error: string; connect: () => Promise<void> }) {
  if (vault) return <>{children}</>;
  return (
    <main className="min-h-screen bg-paper p-6">
      <section className="panel mx-auto mt-16 max-w-xl p-7">
        <Brand />
        <p className="label mt-8">Local-first storage</p>
        <h1 className="mt-2 text-2xl font-black text-ink">Connect your Obsidian Vault</h1>
        <p className="mt-3 text-sm leading-6 text-black/60">
          MoneyDuck stores readable Markdown files inside a MoneyDuck folder in the Vault you choose. Nothing is uploaded.
        </p>
        {!isVaultSupported() && <div className="mt-4 rounded-lg bg-clay/10 p-3 text-sm font-semibold text-clay">Use desktop Chrome or Edge. This browser cannot grant folder write access.</div>}
        {error && <div className="mt-4 whitespace-pre-wrap rounded-lg bg-clay/10 p-3 text-sm font-semibold text-clay">{error}</div>}
        <button className="btn btn-primary mt-6 w-full" type="button" disabled={loading || !isVaultSupported()} onClick={() => void connect()}>
          {loading ? "Opening Vault…" : "Choose Obsidian Vault"}
        </button>
      </section>
    </main>
  );
}

export default function HomePage() {
  const [activePage, setActivePage] = useState<PageId>("dashboard");
  const {
    state,
    setState,
    user,
    loading,
    vault,
    vaultError,
    connect,
    refresh,
    changeVault,
  } = useFinanceState();
  const formatMoney = (value: number, currency = state.settings.defaultCurrency) =>
    money(value, currency);

  const totals = useMemo(() => {
    const wishTarget = state.wishes.reduce((sum, wish) => sum + wish.targetAmount, 0);
    const wishSaved = state.wishes.reduce((sum, wish) => sum + wish.currentAmount, 0);
    const jarSaved = state.jars.reduce((sum, jar) => sum + jar.currentAmount, 0);
    const diaryToday = state.diary.filter((entry) => entry.date === today()).length;
    const freeSpending = state.incomeRecords.reduce(
      (sum, record) => sum + record.spendingAmount,
      0,
    );
    const gooseBalance = state.gooseTransactions.reduce((sum, item) => {
      return item.type === "withdraw" ? sum - item.amount : sum + item.amount;
    }, 0);
    return { wishTarget, wishSaved, jarSaved, gooseBalance, diaryToday, freeSpending };
  }, [state]);

  const pageTitle = navItems.find((item) => item.id === activePage)?.label ?? "Dashboard";

  async function updateDefaultCurrency(currency: CurrencyCode) {
    if (!user) return;
    setState((current) => ({
      ...current,
      settings: { ...current.settings, defaultCurrency: currency },
    }));
    const { error } = await vaultDb.from("user_settings").upsert({
      user_id: user.id,
      goose_pct: state.split.goose,
      jars_pct: state.split.jars,
      spending_pct: state.split.spending,
      default_currency: currency,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
  }

  return (
    <VaultGate vault={vault} loading={loading} error={vaultError} connect={connect}>
    <CurrencyContext.Provider value={state.settings.defaultCurrency}>
    <main className="min-h-screen bg-paper">
      <div className="flex min-h-screen">
        <aside className="hidden w-72 shrink-0 border-r border-black/10 bg-white px-5 py-6 lg:block">
          <Brand />
          <nav className="mt-8 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActivePage(item.id)}
                  className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-semibold transition ${
                    isActive
                      ? "bg-mint text-fern"
                      : "text-black/60 hover:bg-black/[0.04] hover:text-ink"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-10 border-b border-black/10 bg-paper/90 px-4 py-4 backdrop-blur lg:px-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="lg:hidden">
                  <Brand compact />
                </div>
                <p className="label mt-3 lg:mt-0">Money mapped to wishes</p>
                <h1 className="mt-1 text-2xl font-bold tracking-normal text-ink">
                  {pageTitle}
                </h1>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <StatPill icon={Landmark} label="Goose" value={formatMoney(totals.gooseBalance)} />
                <StatPill icon={Goal} label="Wish progress" value={`${Math.round(progress(totals.wishSaved, totals.wishTarget))}%`} />
                <label className="flex items-center gap-2 rounded-lg border border-black/10 bg-white px-3 py-2 text-sm font-bold text-ink">
                  <span className="text-[11px] uppercase tracking-[0.12em] text-black/45">Currency</span>
                  <select
                    className="bg-transparent text-sm font-black outline-none"
                    value={state.settings.defaultCurrency}
                    onChange={(event) =>
                      void updateDefaultCurrency(event.target.value as CurrencyCode).catch(reportActionError)
                    }
                  >
                    {currencyOptions.map((currency) => (
                      <option key={currency} value={currency}>
                        {currency}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="btn btn-secondary"
                  type="button"
                  onClick={() => void refresh().catch(reportActionError)}
                >
                  Refresh Vault
                </button>
                <button className="btn btn-secondary" type="button" onClick={changeVault}>
                  Change Vault
                </button>
              </div>
            </div>
            <nav className="mt-4 flex gap-2 overflow-x-auto pb-1 lg:hidden">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActivePage(item.id)}
                    className={`btn shrink-0 ${
                      activePage === item.id ? "btn-primary" : "btn-secondary"
                    }`}
                    aria-label={item.label}
                    title={item.label}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="hidden sm:inline">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </header>

          <div className="p-4 lg:p-8">
            {activePage === "dashboard" && (
              <Dashboard state={state} totals={totals} setActivePage={setActivePage} />
            )}
            {activePage === "wishes" && user && (
              <Wishes state={state} setState={setState} user={user} refresh={refresh} />
            )}
            {activePage === "jars" && user && (
              <Jars state={state} setState={setState} user={user} refresh={refresh} />
            )}
            {activePage === "goose" && user && (
              <Goose state={state} setState={setState} user={user} refresh={refresh} />
            )}
            {activePage === "splitter" && user && (
              <Splitter state={state} setState={setState} user={user} refresh={refresh} />
            )}
            {activePage === "costs" && user && (
              <DailyCosts state={state} setState={setState} user={user} refresh={refresh} />
            )}
            {activePage === "diary" && user && (
              <Diary state={state} setState={setState} user={user} refresh={refresh} />
            )}
          </div>
        </section>
      </div>
    </main>
    </CurrencyContext.Provider>
    </VaultGate>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-honey text-ink">
        <Feather className="h-5 w-5" />
      </div>
      <div>
        <p className="text-base font-black leading-tight text-ink">MoneyDuck</p>
        {!compact && <p className="text-xs font-medium text-black/50">Golden goose finance</p>}
      </div>
    </div>
  );
}

function StatPill({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Landmark;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-black/10 bg-white px-3 py-2">
      <Icon className="h-4 w-4 text-fern" />
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-black/45">
          {label}
        </p>
        <p className="text-sm font-bold text-ink">{value}</p>
      </div>
    </div>
  );
}

function Dashboard({
  state,
  totals,
  setActivePage,
}: {
  state: FinanceState;
  totals: {
    wishTarget: number;
    wishSaved: number;
    jarSaved: number;
    gooseBalance: number;
    diaryToday: number;
    freeSpending: number;
  };
  setActivePage: (page: PageId) => void;
}) {
  const money = useMoney();
  const coreWishes = state.wishes.filter((wish) => wish.coreWish).slice(0, 3);
  const allocation = [
    { label: "Goose", value: state.split.goose, color: "#2f7d5b" },
    { label: "Jars", value: state.split.jars, color: "#f6c453" },
    { label: "Free", value: state.split.spending, color: "#c66a3d" },
  ];
  const savingTrend = state.incomeRecords
    .slice()
    .reverse()
    .reduce<{ label: string; value: number; amount: number }[]>((rows, record) => {
      const previous = rows.at(-1)?.value ?? 0;
      rows.push({
        label: record.date.slice(5),
        amount: record.gooseAmount + record.jarsAmount,
        value: previous + record.gooseAmount + record.jarsAmount,
      });
      return rows;
    }, []);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Metric icon={Gift} label="Core wishes" value={`${coreWishes.length}/3`} />
        <Metric icon={PiggyBank} label="Active jars" value={String(state.jars.length)} />
        <Metric icon={Landmark} label="Goose balance" value={money(totals.gooseBalance)} />
        <section className="panel p-5">
          <Sparkles className="h-5 w-5 text-fern" />
          <p className="mt-4 text-sm font-semibold text-black/50">Success diary</p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <MetricMini label="Today" value={String(totals.diaryToday)} />
            <MetricMini label="Total" value={String(state.diary.length)} />
          </div>
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
        <section className="panel p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="label">Three core wishes</p>
              <h2 className="mt-1 text-lg font-bold text-ink">What the money is for</h2>
            </div>
            <button className="btn btn-secondary" onClick={() => setActivePage("wishes")}>
              <Gift className="h-4 w-4" />
              Wishes
            </button>
          </div>
          <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_1fr]">
            <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-1">
              {coreWishes.map((wish) => {
                const linkedJar = state.jars.find((jar) => jar.linkedWishId === wish.id);
                return (
                  <div key={wish.id} className="rounded-lg border border-black/10 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-ink">{wish.title}</p>
                        <p className="mt-1 text-xs text-black/50">
                          {linkedJar ? `Jar: ${linkedJar.name}` : "No linked jar"}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-fern">
                        {Math.round(progress(wish.currentAmount, wish.targetAmount))}%
                      </span>
                    </div>
                    <div className="mt-3">
                      <ProgressBar value={progress(wish.currentAmount, wish.targetAmount)} />
                    </div>
                  </div>
                );
              })}
              {coreWishes.length === 0 && <EmptyState text="Mark up to three wishes as core." />}
            </div>
            <LineChart title="Saving trend" rows={savingTrend} />
          </div>
        </section>

        <section className="panel p-5">
          <p className="label">Income rhythm</p>
          <h2 className="mt-1 text-lg font-bold text-ink">Current split</h2>
          <PieChart segments={allocation} />
          <div className="mt-5 space-y-3">
            {allocation.map((item) => (
              <div key={item.label} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-semibold">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
                  {item.label}
                </span>
                <span className="text-black/60">{item.value}%</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="panel p-5">
          <p className="label">Pocket money</p>
          <h2 className="mt-1 text-lg font-bold text-ink">{money(totals.freeSpending)}</h2>
          <p className="mt-1 text-sm text-black/55">Total free spending allocated from income records.</p>
        </section>

        <section className="panel p-5">
          <p className="label">Savings jars</p>
          <h2 className="mt-1 text-lg font-bold text-ink">Jar progress</h2>
          <div className="mt-5 space-y-4">
            {state.jars.slice(0, 5).map((jar) => (
              <ProgressRow
                key={jar.id}
                label={jar.name}
                current={jar.currentAmount}
                target={jar.targetAmount}
              />
            ))}
          </div>
        </section>

        <section className="panel p-5">
          <p className="label">Success diary</p>
          <h2 className="mt-1 text-lg font-bold text-ink">Recent wins</h2>
          <div className="mt-5 space-y-3">
            {state.diary.slice(0, 4).map((entry) => (
              <div key={entry.id} className="rounded-lg border border-black/10 p-3">
                <div className="flex items-start justify-between gap-4">
                  <p className="font-semibold text-ink">{entry.title}</p>
                  <span className="text-xs text-black/45">{entry.date}</span>
                </div>
                <p className="mt-1 text-sm text-black/60">{entry.body}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Gift;
  label: string;
  value: string;
}) {
  return (
    <section className="panel p-5">
      <Icon className="h-5 w-5 text-fern" />
      <p className="mt-4 text-sm font-semibold text-black/50">{label}</p>
      <p className="mt-1 text-2xl font-black text-ink">{value}</p>
    </section>
  );
}

function Wishes({
  state,
  setState,
  user,
  refresh,
}: {
  state: FinanceState;
  setState: React.Dispatch<React.SetStateAction<FinanceState>>;
  user: User;
  refresh: () => Promise<void>;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);

  async function addWish(formData: FormData) {
    if (!vaultDb) return;
    const imageFile = formData.get("imageFile");
    const imageUrl =
      imageFile instanceof File && imageFile.size > 0
        ? await uploadWishImage(vaultDb, user.id, imageFile)
        : "";
    const { error } = await vaultDb.from("wishes").insert({
      user_id: user.id,
      title: String(formData.get("title") || "Untitled wish"),
      description: String(formData.get("description") || ""),
      target_amount: Number(formData.get("targetAmount") || 0),
      current_amount: Number(formData.get("currentAmount") || 0),
      image_url: imageUrl,
      priority: String(formData.get("priority") || "Medium") as Wish["priority"],
      core_wish: formData.get("coreWish") === "on",
    });
    if (error) throw error;
    await refresh();
  }

  async function deleteWish(id: string) {
    if (!vaultDb) return;
    const { error } = await vaultDb.from("wishes").delete().eq("id", id).eq("user_id", user.id);
    if (error) throw error;
    await refresh();
  }

  async function updateWish(id: string, formData: FormData) {
    if (!vaultDb) return;
    const imageFile = formData.get("imageFile");
    const nextImageUrl =
      imageFile instanceof File && imageFile.size > 0
        ? await uploadWishImage(vaultDb, user.id, imageFile)
        : undefined;
    const targetAmount = Number(formData.get("targetAmount") || 0);
    const currentAmount = Number(formData.get("currentAmount") || 0);
    const { error } = await vaultDb
      .from("wishes")
      .update({
        title: String(formData.get("title") || "Untitled wish"),
        description: String(formData.get("description") || ""),
        target_amount: targetAmount,
        current_amount: currentAmount,
        ...(nextImageUrl ? { image_url: nextImageUrl } : {}),
        priority: String(formData.get("priority") || "Medium") as Wish["priority"],
        core_wish: formData.get("coreWish") === "on",
      })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) throw error;

    const { error: jarError } = await vaultDb
      .from("jars")
      .update({ target_amount: targetAmount, current_amount: currentAmount })
      .eq("linked_wish_id", id)
      .eq("user_id", user.id);
    if (jarError) throw jarError;

    setEditingId(null);
    await refresh();
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
      <FormPanel title="Create wish" icon={Gift} onSubmit={addWish}>
        <TextInput name="title" label="Title" required />
        <TextArea name="description" label="Description" />
        <div className="grid grid-cols-2 gap-3">
          <NumberInput name="targetAmount" label="Target" required />
          <NumberInput name="currentAmount" label="Current" />
        </div>
        <FileInput name="imageFile" label="Image" />
        <SelectInput name="priority" label="Priority" options={["High", "Medium", "Low"]} />
        <label className="flex items-center gap-2 text-sm font-semibold text-ink">
          <input type="checkbox" name="coreWish" className="h-4 w-4 accent-fern" />
          One of my three core wishes
        </label>
      </FormPanel>

      <section className="grid gap-4 md:grid-cols-2">
        {state.wishes.map((wish) => (
          editingId === wish.id ? (
            <EditWishForm
              key={wish.id}
              wish={wish}
              onCancel={() => setEditingId(null)}
              onSubmit={(formData) => updateWish(wish.id, formData)}
            />
          ) : (
            <WishCard
              key={wish.id}
              wish={wish}
              onEdit={() => setEditingId(wish.id)}
              onDelete={() => deleteWish(wish.id)}
            />
          )
        ))}
      </section>
    </div>
  );
}

function WishCard({
  wish,
  compact = false,
  onEdit,
  onDelete,
}: {
  wish: Wish;
  compact?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
}) {
  const money = useMoney();
  const pct = progress(wish.currentAmount, wish.targetAmount);
  return (
    <article className="panel overflow-hidden">
      <div
        className={`bg-mint ${compact ? "h-28" : "h-44"}`}
        style={{
          backgroundImage: wish.imageUrl ? `url(${wish.imageUrl})` : undefined,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-ink">{wish.title}</h3>
              {wish.coreWish && (
                <span className="rounded-full bg-honey/25 px-2 py-0.5 text-xs font-bold text-ink">
                  Core
                </span>
              )}
            </div>
            {!compact && <p className="mt-1 text-sm text-black/60">{wish.description}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded-md border border-black/10 px-2 py-1 text-xs font-bold text-black/55">
              {wish.priority}
            </span>
            {onEdit ? <IconButton icon={Pencil} label={`Edit ${wish.title}`} onClick={onEdit} /> : null}
            {onDelete ? (
              <IconButton label={`Delete ${wish.title}`} onClick={onDelete} />
            ) : null}
          </div>
        </div>
        <div className="mt-4">
          <ProgressBar value={pct} />
          <div className="mt-2 flex justify-between text-sm">
            <span className="font-bold text-ink">{money(wish.currentAmount)}</span>
            <span className="text-black/50">{money(wish.targetAmount)}</span>
          </div>
        </div>
      </div>
    </article>
  );
}

function EditWishForm({
  wish,
  onCancel,
  onSubmit,
}: {
  wish: Wish;
  onCancel: () => void;
  onSubmit: (formData: FormData) => void | Promise<void>;
}) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await Promise.resolve(onSubmit(new FormData(event.currentTarget))).catch(reportActionError);
  }

  return (
    <form onSubmit={submit} className="panel p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="label">Edit wish</p>
          <h3 className="font-bold text-ink">{wish.title}</h3>
        </div>
        <EditFormActions onCancel={onCancel} />
      </div>
      <div className="mt-5 space-y-4">
        <TextInput name="title" label="Title" defaultValue={wish.title} required />
        <TextArea name="description" label="Description" defaultValue={wish.description} />
        <div className="grid grid-cols-2 gap-3">
          <NumberInput name="targetAmount" label="Target" defaultValue={wish.targetAmount} required />
          <NumberInput name="currentAmount" label="Current" defaultValue={wish.currentAmount} />
        </div>
        <FileInput name="imageFile" label="Replace image" />
        <SelectInput
          name="priority"
          label="Priority"
          options={["High", "Medium", "Low"]}
          defaultValue={wish.priority}
        />
        <label className="flex items-center gap-2 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            name="coreWish"
            defaultChecked={wish.coreWish}
            className="h-4 w-4 accent-fern"
          />
          One of my three core wishes
        </label>
      </div>
    </form>
  );
}

function Jars({
  state,
  setState,
  user,
  refresh,
}: {
  state: FinanceState;
  setState: React.Dispatch<React.SetStateAction<FinanceState>>;
  user: User;
  refresh: () => Promise<void>;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);

  async function addJar(formData: FormData) {
    if (!vaultDb) return;
    const linkedWishId = String(formData.get("linkedWishId") || "");
    const linkedWish = state.wishes.find((wish) => wish.id === linkedWishId);
    const { error } = await vaultDb.from("jars").insert({
      user_id: user.id,
      name: String(formData.get("name") || "New jar"),
      target_amount: linkedWish?.targetAmount ?? Number(formData.get("targetAmount") || 0),
      current_amount: linkedWish?.currentAmount ?? Number(formData.get("currentAmount") || 0),
      linked_wish_id: linkedWishId || null,
    });
    if (error) throw error;
    await refresh();
  }

  async function deleteJar(id: string) {
    if (!vaultDb) return;
    const { error } = await vaultDb.from("jars").delete().eq("id", id).eq("user_id", user.id);
    if (error) throw error;
    await refresh();
  }

  async function updateJar(id: string, formData: FormData) {
    if (!vaultDb) return;
    const linkedWishId = String(formData.get("linkedWishId") || "");
    const linkedWish = state.wishes.find((wish) => wish.id === linkedWishId);
    const { error } = await vaultDb
      .from("jars")
      .update({
        name: String(formData.get("name") || "New jar"),
        target_amount: linkedWish?.targetAmount ?? Number(formData.get("targetAmount") || 0),
        current_amount: linkedWish?.currentAmount ?? Number(formData.get("currentAmount") || 0),
        linked_wish_id: linkedWishId || null,
      })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) throw error;
    setEditingId(null);
    await refresh();
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
      <FormPanel title="Create jar" icon={PiggyBank} onSubmit={addJar}>
        <TextInput name="name" label="Jar name" required />
        <div className="grid grid-cols-2 gap-3">
          <NumberInput name="targetAmount" label="Target" required />
          <NumberInput name="currentAmount" label="Current" />
        </div>
        <label className="space-y-1">
          <span className="label block">Linked wish</span>
          <select name="linkedWishId" className="field">
            <option value="">None</option>
            {state.wishes.map((wish) => (
              <option key={wish.id} value={wish.id}>
                {wish.title}
              </option>
            ))}
          </select>
        </label>
      </FormPanel>

      <section className="grid gap-4 md:grid-cols-2">
        {state.jars.map((jar) => {
          const wish = state.wishes.find((item) => item.id === jar.linkedWishId);
          if (editingId === jar.id) {
            return (
              <EditJarForm
                key={jar.id}
                jar={jar}
                wishes={state.wishes}
                onCancel={() => setEditingId(null)}
                onSubmit={(formData) => updateJar(jar.id, formData)}
              />
            );
          }
          return (
            <article key={jar.id} className="panel p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-ink">{jar.name}</h3>
                  <p className="mt-1 text-sm text-black/55">
                    {wish ? `Linked to ${wish.title}` : "Standalone savings jar"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <PiggyBank className="h-5 w-5 text-fern" />
                  <IconButton icon={Pencil} label={`Edit ${jar.name}`} onClick={() => setEditingId(jar.id)} />
                  <IconButton label={`Delete ${jar.name}`} onClick={() => deleteJar(jar.id)} />
                </div>
              </div>
              <div className="mt-6">
                <ProgressRow
                  label="Funded"
                  current={jar.currentAmount}
                  target={jar.targetAmount}
                />
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}

function EditJarForm({
  jar,
  wishes,
  onCancel,
  onSubmit,
}: {
  jar: Jar;
  wishes: Wish[];
  onCancel: () => void;
  onSubmit: (formData: FormData) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    Promise.resolve(onSubmit(new FormData(event.currentTarget))).catch(reportActionError);
  }

  return (
    <form onSubmit={submit} className="panel p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="label">Edit jar</p>
          <h3 className="font-bold text-ink">{jar.name}</h3>
        </div>
        <EditFormActions onCancel={onCancel} />
      </div>
      <div className="mt-5 space-y-4">
        <TextInput name="name" label="Jar name" defaultValue={jar.name} required />
        <div className="grid grid-cols-2 gap-3">
          <NumberInput name="targetAmount" label="Target" defaultValue={jar.targetAmount} required />
          <NumberInput name="currentAmount" label="Current" defaultValue={jar.currentAmount} />
        </div>
        <label className="space-y-1">
          <span className="label block">Linked wish</span>
          <select name="linkedWishId" className="field" defaultValue={jar.linkedWishId}>
            <option value="">None</option>
            {wishes.map((wish) => (
              <option key={wish.id} value={wish.id}>
                {wish.title}
              </option>
            ))}
          </select>
        </label>
      </div>
    </form>
  );
}

function Goose({
  state,
  setState,
  user,
  refresh,
}: {
  state: FinanceState;
  setState: React.Dispatch<React.SetStateAction<FinanceState>>;
  user: User;
  refresh: () => Promise<void>;
}) {
  const money = useMoney();
  const [editingId, setEditingId] = useState<string | null>(null);
  const balance = state.gooseTransactions.reduce(
    (sum, item) => (item.type === "withdraw" ? sum - item.amount : sum + item.amount),
    0,
  );
  const yieldTotal = state.gooseTransactions
    .filter((item) => item.type === "yield")
    .reduce((sum, item) => sum + item.amount, 0);
  const capitalIn = state.gooseTransactions
    .filter((item) => item.type === "deposit")
    .reduce((sum, item) => sum + item.amount, 0);
  const yieldRate = capitalIn > 0 ? (yieldTotal / capitalIn) * 100 : 0;

  async function addTransaction(formData: FormData) {
    if (!vaultDb) return;
    const { error } = await vaultDb.from("goose_transactions").insert({
      user_id: user.id,
      type: String(formData.get("type") || "deposit") as GooseTransaction["type"],
      amount: Number(formData.get("amount") || 0),
      note: String(formData.get("note") || ""),
      date: String(formData.get("date") || today()),
    });
    if (error) throw error;
    await refresh();
  }

  async function deleteTransaction(id: string) {
    if (!vaultDb) return;
    const { error } = await vaultDb
      .from("goose_transactions")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) throw error;
    await refresh();
  }

  async function updateTransaction(id: string, formData: FormData) {
    if (!vaultDb) return;
    const { error } = await vaultDb
      .from("goose_transactions")
      .update({
        type: String(formData.get("type") || "deposit") as GooseTransaction["type"],
        amount: Number(formData.get("amount") || 0),
        note: String(formData.get("note") || ""),
        date: String(formData.get("date") || today()),
      })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) throw error;
    setEditingId(null);
    await refresh();
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
      <div className="space-y-6">
        <section className="panel p-5">
          <p className="label">Golden goose</p>
          <p className="mt-2 text-4xl font-black text-ink">{money(balance)}</p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <MetricMini label="Yield earned" value={money(yieldTotal)} />
            <MetricMini label="Yield rate" value={`${yieldRate.toFixed(1)}%`} />
          </div>
        </section>
        <FormPanel title="Record transaction" icon={Landmark} onSubmit={addTransaction}>
          <SelectInput name="type" label="Type" options={["deposit", "withdraw", "yield"]} />
          <NumberInput name="amount" label="Amount" required />
          <TextInput name="note" label="Note" />
          <TextInput name="date" label="Date" type="date" defaultValue={today()} />
        </FormPanel>
      </div>

      <section className="panel overflow-hidden">
        <div className="border-b border-black/10 p-5">
          <p className="label">Ledger</p>
          <h2 className="mt-1 text-lg font-bold">Transactions</h2>
        </div>
        <div className="divide-y divide-black/10">
          {state.gooseTransactions.map((item) => (
            editingId === item.id ? (
              <EditTransactionForm
                key={item.id}
                item={item}
                onCancel={() => setEditingId(null)}
                onSubmit={(formData) => updateTransaction(item.id, formData)}
              />
            ) : (
            <div key={item.id} className="flex items-center justify-between gap-4 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-mint text-fern">
                  {item.type === "withdraw" ? (
                    <ArrowUpFromLine className="h-4 w-4" />
                  ) : (
                    <ArrowDownToLine className="h-4 w-4" />
                  )}
                </div>
                <div>
                  <p className="font-semibold capitalize text-ink">{item.type}</p>
                  <p className="text-sm text-black/55">{item.note || item.date}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <div className="text-right">
                  <p
                    className={`font-black ${
                      item.type === "withdraw" ? "text-clay" : "text-fern"
                    }`}
                  >
                    {item.type === "withdraw" ? "-" : "+"}
                    {money(item.amount)}
                  </p>
                  <p className="text-xs text-black/45">{item.date}</p>
                </div>
                <IconButton
                  icon={Pencil}
                  label={`Edit ${item.type} transaction`}
                  onClick={() => setEditingId(item.id)}
                />
                <IconButton
                  label={`Delete ${item.type} transaction`}
                  onClick={() => deleteTransaction(item.id)}
                />
              </div>
            </div>
            )
          ))}
        </div>
      </section>
    </div>
  );
}

function EditTransactionForm({
  item,
  onCancel,
  onSubmit,
}: {
  item: GooseTransaction;
  onCancel: () => void;
  onSubmit: (formData: FormData) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    Promise.resolve(onSubmit(new FormData(event.currentTarget))).catch(reportActionError);
  }

  return (
    <form onSubmit={submit} className="p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="label">Edit transaction</p>
          <h3 className="font-bold capitalize text-ink">{item.type}</h3>
        </div>
        <EditFormActions onCancel={onCancel} />
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <SelectInput
          name="type"
          label="Type"
          options={["deposit", "withdraw", "yield"]}
          defaultValue={item.type}
        />
        <NumberInput name="amount" label="Amount" defaultValue={item.amount} required />
        <TextInput name="note" label="Note" defaultValue={item.note} />
        <TextInput name="date" label="Date" type="date" defaultValue={item.date} />
      </div>
    </form>
  );
}

function Splitter({
  state,
  setState,
  user,
  refresh,
}: {
  state: FinanceState;
  setState: React.Dispatch<React.SetStateAction<FinanceState>>;
  user: User;
  refresh: () => Promise<void>;
}) {
  const money = useMoney();
  const totalPct = state.split.goose + state.split.jars + state.split.spending;
  const freeSpendingTotal = state.incomeRecords.reduce(
    (sum, record) => sum + record.spendingAmount,
    0,
  );
  const incomeChartRows = state.incomeRecords
    .slice()
    .reverse()
    .map((record) => ({
      label: record.date.slice(5),
      value: record.amount,
      amount: record.amount,
    }));

  async function updateSplit(key: keyof IncomeSplit, value: number) {
    if (!vaultDb) return;
    const nextSplit = { ...state.split, [key]: value };
    setState((current) => ({
      ...current,
      split: nextSplit,
    }));
    const { error } = await vaultDb.from("user_settings").upsert({
      user_id: user.id,
      goose_pct: nextSplit.goose,
      jars_pct: nextSplit.jars,
      spending_pct: nextSplit.spending,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
  }

  async function recordIncome(formData: FormData) {
    if (!vaultDb) return;
    const amount = Number(formData.get("amount") || 0);
    if (!amount) return;

    const date = String(formData.get("date") || today());
    const note = String(formData.get("note") || "");
    const gooseAmount = (amount * state.split.goose) / 100;
    const jarsAmount = (amount * state.split.jars) / 100;
    const spendingAmount = (amount * state.split.spending) / 100;
    const record: IncomeRecord = {
      id: uid("income"),
      amount,
      gooseAmount,
      jarsAmount,
      spendingAmount,
      note,
      date,
    };
    const transaction: GooseTransaction = {
      id: uid("goose"),
      type: "deposit",
      amount: gooseAmount,
      note: note ? `Income split: ${note}` : "Income split",
      date,
    };

    const nextJars = allocateAcrossJars(state.jars, jarsAmount);
    const nextWishes = state.wishes.map((wish) => {
      const linkedJar = nextJars.find((jar) => jar.linkedWishId === wish.id);
      return linkedJar ? { ...wish, currentAmount: linkedJar.currentAmount } : wish;
    });

    const { error: incomeError } = await vaultDb.from("income_records").insert({
      user_id: user.id,
      amount: record.amount,
      goose_amount: record.gooseAmount,
      jars_amount: record.jarsAmount,
      spending_amount: record.spendingAmount,
      note: record.note,
      date: record.date,
    });
    if (incomeError) throw incomeError;

    const { error: gooseError } = await vaultDb.from("goose_transactions").insert({
      user_id: user.id,
      type: transaction.type,
      amount: transaction.amount,
      note: transaction.note,
      date: transaction.date,
    });
    if (gooseError) throw gooseError;

    for (const jar of nextJars) {
      const oldJar = state.jars.find((item) => item.id === jar.id);
      if (!oldJar || oldJar.currentAmount === jar.currentAmount) continue;
      const { error } = await vaultDb
        .from("jars")
        .update({ current_amount: jar.currentAmount })
        .eq("id", jar.id)
        .eq("user_id", user.id);
      if (error) throw error;
    }

    for (const wish of nextWishes) {
      const oldWish = state.wishes.find((item) => item.id === wish.id);
      if (!oldWish || oldWish.currentAmount === wish.currentAmount) continue;
      const { error } = await vaultDb
        .from("wishes")
        .update({ current_amount: wish.currentAmount })
        .eq("id", wish.id)
        .eq("user_id", user.id);
      if (error) throw error;
    }

    await refresh();
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
        <section className="panel p-5">
          <p className="label">Income splitter</p>
          <h2 className="mt-1 text-lg font-bold text-ink">Record income</h2>
          <form
            className="mt-5 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              void recordIncome(new FormData(form))
                .then(() => form.reset())
                .catch(reportActionError);
            }}
          >
            <NumberInput name="amount" label="Income amount" required />
            <TextInput name="note" label="Note" />
            <TextInput name="date" label="Date" type="date" defaultValue={today()} />
            <button className="btn btn-primary w-full" type="submit">
              <Plus className="h-4 w-4" />
              Record and allocate
            </button>
          </form>
        </section>

        <section className="panel p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="label">Allocation rules</p>
              <h2 className="mt-1 text-lg font-bold text-ink">Current split</h2>
            </div>
            <div className="rounded-lg bg-mint px-3 py-2 text-sm font-black text-fern">
              Pocket money: {money(freeSpendingTotal)}
            </div>
          </div>
          <div className="mt-5 grid gap-5 lg:grid-cols-[220px_1fr]">
            <PieChart
              segments={[
                { label: "Goose", value: state.split.goose, color: "#2f7d5b" },
                { label: "Jars", value: state.split.jars, color: "#f6c453" },
                { label: "Free", value: state.split.spending, color: "#c66a3d" },
              ]}
            />
            <div className="space-y-4">
              {(["goose", "jars", "spending"] as const).map((key) => (
                <label key={key} className="block space-y-2">
                  <span className="flex justify-between text-sm font-semibold capitalize">
                    <span>{key === "spending" ? "Free spending" : key}</span>
                    <span>{state.split[key]}%</span>
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={state.split[key]}
                    onChange={(event) =>
                      void updateSplit(key, Number(event.target.value)).catch(reportActionError)
                    }
                    className="w-full accent-fern"
                  />
                </label>
              ))}
              <div
                className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                  totalPct === 100 ? "bg-mint text-fern" : "bg-clay/10 text-clay"
                }`}
              >
                Total allocation: {totalPct}%
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <section className="panel overflow-hidden">
          <div className="border-b border-black/10 p-5">
            <p className="label">Income records</p>
            <h2 className="mt-1 text-lg font-bold text-ink">Recorded one by one</h2>
          </div>
          <div className="divide-y divide-black/10">
            {state.incomeRecords.map((record) => (
              <div key={record.id} className="grid gap-3 p-4 lg:grid-cols-[1fr_1fr]">
                <div>
                  <p className="font-bold text-ink">{money(record.amount)}</p>
                  <p className="mt-1 text-sm text-black/55">{record.note || record.date}</p>
                  <p className="mt-1 text-xs text-black/45">{record.date}</p>
                </div>
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <MetricMini label="Goose" value={money(record.gooseAmount)} />
                  <MetricMini label="Jars" value={money(record.jarsAmount)} />
                  <MetricMini label="Free" value={money(record.spendingAmount)} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <LineChart title="Income chart" rows={incomeChartRows} />
      </div>
    </div>
  );
}

function DailyCosts({
  state,
  setState,
  user,
  refresh,
}: {
  state: FinanceState;
  setState: React.Dispatch<React.SetStateAction<FinanceState>>;
  user: User;
  refresh: () => Promise<void>;
}) {
  const money = useMoney();
  const [editingRecurringId, setEditingRecurringId] = useState<string | null>(null);
  const [editingOwnedId, setEditingOwnedId] = useState<string | null>(null);
  const activeRecurring = state.recurringCosts.filter((cost) => cost.active);
  const activeOwned = state.ownedItems.filter((item) => item.active);
  const recurringByCurrency = activeRecurring.reduce<Record<string, number>>((totals, cost) => {
    totals[cost.currency] = (totals[cost.currency] ?? 0) + monthlyCost(cost);
    return totals;
  }, {});
  const ownedDailyByCurrency = activeOwned.reduce<Record<string, number>>((totals, item) => {
    totals[item.currency] = (totals[item.currency] ?? 0) + dailyCost(item);
    return totals;
  }, {});

  async function addRecurringCost(formData: FormData) {
    if (!vaultDb) return;
    const { error } = await vaultDb.from("recurring_costs").insert({
      user_id: user.id,
      name: String(formData.get("name") || "Recurring cost"),
      amount: Number(formData.get("amount") || 0),
      currency: String(formData.get("currency") || state.settings.defaultCurrency),
      cadence: String(formData.get("cadence") || "monthly") as RecurringCost["cadence"],
      next_date: String(formData.get("nextDate") || today()),
      category: String(formData.get("category") || ""),
      active: true,
    });
    if (error) throw error;
    await refresh();
  }

  async function updateRecurringCost(id: string, formData: FormData) {
    if (!vaultDb) return;
    const { error } = await vaultDb
      .from("recurring_costs")
      .update({
        name: String(formData.get("name") || "Recurring cost"),
        amount: Number(formData.get("amount") || 0),
        currency: String(formData.get("currency") || state.settings.defaultCurrency),
        cadence: String(formData.get("cadence") || "monthly") as RecurringCost["cadence"],
        next_date: String(formData.get("nextDate") || today()),
        category: String(formData.get("category") || ""),
        active: formData.get("active") === "on",
      })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) throw error;
    setEditingRecurringId(null);
    await refresh();
  }

  async function deleteRecurringCost(id: string) {
    if (!vaultDb) return;
    const { error } = await vaultDb
      .from("recurring_costs")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) throw error;
    await refresh();
  }

  async function addOwnedItem(formData: FormData) {
    if (!vaultDb) return;
    const { error } = await vaultDb.from("owned_items").insert({
      user_id: user.id,
      name: String(formData.get("name") || "Owned item"),
      amount: Number(formData.get("amount") || 0),
      currency: String(formData.get("currency") || state.settings.defaultCurrency),
      purchase_date: String(formData.get("purchaseDate") || today()),
      category: String(formData.get("category") || ""),
      target_daily_cost: Number(formData.get("targetDailyCost") || 0),
      active: true,
    });
    if (error) throw error;
    await refresh();
  }

  async function updateOwnedItem(id: string, formData: FormData) {
    if (!vaultDb) return;
    const { error } = await vaultDb
      .from("owned_items")
      .update({
        name: String(formData.get("name") || "Owned item"),
        amount: Number(formData.get("amount") || 0),
        currency: String(formData.get("currency") || state.settings.defaultCurrency),
        purchase_date: String(formData.get("purchaseDate") || today()),
        category: String(formData.get("category") || ""),
        target_daily_cost: Number(formData.get("targetDailyCost") || 0),
        active: formData.get("active") === "on",
      })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) throw error;
    setEditingOwnedId(null);
    await refresh();
  }

  async function deleteOwnedItem(id: string) {
    if (!vaultDb) return;
    const { error } = await vaultDb.from("owned_items").delete().eq("id", id).eq("user_id", user.id);
    if (error) throw error;
    await refresh();
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <section className="panel p-5">
          <Repeat className="h-5 w-5 text-fern" />
          <p className="mt-4 text-sm font-semibold text-black/50">Monthly fixed costs</p>
          <div className="mt-2 space-y-1">
            {Object.entries(recurringByCurrency).length ? (
              Object.entries(recurringByCurrency).map(([currency, value]) => (
                <p key={currency} className="text-2xl font-black text-ink">
                  {money(value, currency as CurrencyCode)}
                </p>
              ))
            ) : (
              <p className="text-2xl font-black text-ink">{money(0)}</p>
            )}
          </div>
        </section>
        <section className="panel p-5">
          <Laptop className="h-5 w-5 text-fern" />
          <p className="mt-4 text-sm font-semibold text-black/50">Owned item daily cost</p>
          <div className="mt-2 space-y-1">
            {Object.entries(ownedDailyByCurrency).length ? (
              Object.entries(ownedDailyByCurrency).map(([currency, value]) => (
                <p key={currency} className="text-2xl font-black text-ink">
                  {money(value, currency as CurrencyCode)}/day
                </p>
              ))
            ) : (
              <p className="text-2xl font-black text-ink">{money(0)}/day</p>
            )}
          </div>
        </section>
        <section className="panel p-5">
          <Calendar className="h-5 w-5 text-fern" />
          <p className="mt-4 text-sm font-semibold text-black/50">Tracked records</p>
          <p className="mt-2 text-2xl font-black text-ink">
            {activeRecurring.length + activeOwned.length}
          </p>
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-6">
          <FormPanel title="Add subscription" icon={Repeat} onSubmit={addRecurringCost}>
            <TextInput name="name" label="Name" required />
            <div className="grid grid-cols-2 gap-3">
              <NumberInput name="amount" label="Amount" step="0.01" required />
              <CurrencySelect name="currency" label="Currency" defaultValue={state.settings.defaultCurrency} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <SelectInput name="cadence" label="Cadence" options={["weekly", "monthly", "yearly"]} />
              <TextInput name="nextDate" label="Next charge" type="date" defaultValue={today()} />
            </div>
            <TextInput name="category" label="Category" />
          </FormPanel>

          <section className="panel overflow-hidden">
            <div className="border-b border-black/10 p-5">
              <p className="label">Subscriptions</p>
              <h2 className="mt-1 text-lg font-bold text-ink">Fixed recurring costs</h2>
            </div>
            <div className="divide-y divide-black/10">
              {state.recurringCosts.map((cost) =>
                editingRecurringId === cost.id ? (
                  <EditRecurringCostForm
                    key={cost.id}
                    cost={cost}
                    onCancel={() => setEditingRecurringId(null)}
                    onSubmit={(formData) => updateRecurringCost(cost.id, formData)}
                  />
                ) : (
                  <div key={cost.id} className="flex items-center justify-between gap-4 p-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-ink">{cost.name}</p>
                        {!cost.active && (
                          <span className="rounded-md bg-black/5 px-2 py-1 text-xs font-bold text-black/45">
                            paused
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-black/55">
                        {cost.category || "Uncategorized"} · next {cost.nextDate}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <div className="text-right">
                        <p className="font-black text-ink">{money(cost.amount, cost.currency)}</p>
                        <p className="text-xs font-semibold text-black/45">
                          {money(monthlyCost(cost), cost.currency)}/mo
                        </p>
                      </div>
                      <IconButton icon={Pencil} label={`Edit ${cost.name}`} onClick={() => setEditingRecurringId(cost.id)} />
                      <IconButton label={`Delete ${cost.name}`} onClick={() => deleteRecurringCost(cost.id)} />
                    </div>
                  </div>
                ),
              )}
              {state.recurringCosts.length === 0 && (
                <div className="p-4">
                  <EmptyState text="Add rent, subscriptions, plans, and other recurring costs." />
                </div>
              )}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <FormPanel title="Add owned item" icon={Laptop} onSubmit={addOwnedItem}>
            <TextInput name="name" label="Name" required />
            <div className="grid grid-cols-2 gap-3">
              <NumberInput name="amount" label="Purchase price" step="0.01" required />
              <CurrencySelect name="currency" label="Currency" defaultValue={state.settings.defaultCurrency} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <TextInput name="purchaseDate" label="Purchase date" type="date" defaultValue={today()} />
              <NumberInput name="targetDailyCost" label="Target per day" step="0.01" />
            </div>
            <TextInput name="category" label="Category" />
          </FormPanel>

          <section className="grid gap-4">
            {state.ownedItems.map((item) =>
              editingOwnedId === item.id ? (
                <EditOwnedItemForm
                  key={item.id}
                  item={item}
                  onCancel={() => setEditingOwnedId(null)}
                  onSubmit={(formData) => updateOwnedItem(item.id, formData)}
                />
              ) : (
                <article key={item.id} className="panel p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-ink">{item.name}</h3>
                        {!item.active && (
                          <span className="rounded-md bg-black/5 px-2 py-1 text-xs font-bold text-black/45">
                            archived
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-black/55">
                        {item.category || "Uncategorized"} · bought {item.purchaseDate}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <IconButton icon={Pencil} label={`Edit ${item.name}`} onClick={() => setEditingOwnedId(item.id)} />
                      <IconButton label={`Delete ${item.name}`} onClick={() => deleteOwnedItem(item.id)} />
                    </div>
                  </div>
                  <div className="mt-5 grid gap-3 sm:grid-cols-3">
                    <MetricMini label="Paid" value={money(item.amount, item.currency)} />
                    <MetricMini label="Days owned" value={String(daysSince(item.purchaseDate))} />
                    <MetricMini label="Today" value={`${money(dailyCost(item), item.currency)}/day`} />
                  </div>
                  {item.targetDailyCost > 0 && (
                    <div className="mt-4 rounded-lg bg-mint px-3 py-2 text-sm font-semibold text-fern">
                      Target {money(item.targetDailyCost, item.currency)}/day on {targetDate(item)}
                    </div>
                  )}
                </article>
              ),
            )}
            {state.ownedItems.length === 0 && (
              <EmptyState text="Add computers, phones, appliances, tools, or anything you want to watch get cheaper per day." />
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function CurrencySelect({
  label,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return (
    <label className="block space-y-1">
      <span className="label block">{label}</span>
      <select className="field" {...props}>
        {currencyOptions.map((currency) => (
          <option key={currency} value={currency}>
            {currency}
          </option>
        ))}
      </select>
    </label>
  );
}

function EditRecurringCostForm({
  cost,
  onCancel,
  onSubmit,
}: {
  cost: RecurringCost;
  onCancel: () => void;
  onSubmit: (formData: FormData) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    Promise.resolve(onSubmit(new FormData(event.currentTarget))).catch(reportActionError);
  }

  return (
    <form onSubmit={submit} className="p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="label">Edit subscription</p>
          <h3 className="font-bold text-ink">{cost.name}</h3>
        </div>
        <EditFormActions onCancel={onCancel} />
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <TextInput name="name" label="Name" defaultValue={cost.name} required />
        <NumberInput name="amount" label="Amount" step="0.01" defaultValue={cost.amount} required />
        <CurrencySelect name="currency" label="Currency" defaultValue={cost.currency} />
        <SelectInput
          name="cadence"
          label="Cadence"
          options={["weekly", "monthly", "yearly"]}
          defaultValue={cost.cadence}
        />
        <TextInput name="nextDate" label="Next charge" type="date" defaultValue={cost.nextDate} />
        <TextInput name="category" label="Category" defaultValue={cost.category} />
        <label className="flex items-center gap-2 text-sm font-semibold text-ink">
          <input type="checkbox" name="active" defaultChecked={cost.active} className="h-4 w-4 accent-fern" />
          Active
        </label>
      </div>
    </form>
  );
}

function EditOwnedItemForm({
  item,
  onCancel,
  onSubmit,
}: {
  item: OwnedItem;
  onCancel: () => void;
  onSubmit: (formData: FormData) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    Promise.resolve(onSubmit(new FormData(event.currentTarget))).catch(reportActionError);
  }

  return (
    <form onSubmit={submit} className="panel p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="label">Edit owned item</p>
          <h3 className="font-bold text-ink">{item.name}</h3>
        </div>
        <EditFormActions onCancel={onCancel} />
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <TextInput name="name" label="Name" defaultValue={item.name} required />
        <NumberInput name="amount" label="Purchase price" step="0.01" defaultValue={item.amount} required />
        <CurrencySelect name="currency" label="Currency" defaultValue={item.currency} />
        <TextInput name="purchaseDate" label="Purchase date" type="date" defaultValue={item.purchaseDate} />
        <NumberInput
          name="targetDailyCost"
          label="Target per day"
          step="0.01"
          defaultValue={item.targetDailyCost}
        />
        <TextInput name="category" label="Category" defaultValue={item.category} />
        <label className="flex items-center gap-2 text-sm font-semibold text-ink">
          <input type="checkbox" name="active" defaultChecked={item.active} className="h-4 w-4 accent-fern" />
          Active
        </label>
      </div>
    </form>
  );
}

function Diary({
  state,
  setState,
  user,
  refresh,
}: {
  state: FinanceState;
  setState: React.Dispatch<React.SetStateAction<FinanceState>>;
  user: User;
  refresh: () => Promise<void>;
}) {
  const money = useMoney();
  const [editingId, setEditingId] = useState<string | null>(null);

  async function addEntry(formData: FormData) {
    if (!vaultDb) return;
    const amount = Number(formData.get("amount") || 0);
    const { error } = await vaultDb.from("diary_entries").insert({
      user_id: user.id,
      title: String(formData.get("title") || "Money win"),
      body: String(formData.get("body") || ""),
      amount: amount || undefined,
      date: String(formData.get("date") || today()),
    });
    if (error) throw error;
    await refresh();
  }

  async function deleteEntry(id: string) {
    if (!vaultDb) return;
    const { error } = await vaultDb
      .from("diary_entries")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) throw error;
    await refresh();
  }

  async function updateEntry(id: string, formData: FormData) {
    if (!vaultDb) return;
    const amount = Number(formData.get("amount") || 0);
    const { error } = await vaultDb
      .from("diary_entries")
      .update({
        title: String(formData.get("title") || "Money win"),
        body: String(formData.get("body") || ""),
        amount: amount || null,
        date: String(formData.get("date") || today()),
      })
      .eq("id", id)
      .eq("user_id", user.id);
    if (error) throw error;
    setEditingId(null);
    await refresh();
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
      <FormPanel title="Add success" icon={BookOpenText} onSubmit={addEntry}>
        <TextInput name="title" label="Title" required />
        <TextArea name="body" label="What happened?" required />
        <NumberInput name="amount" label="Optional amount" />
        <TextInput name="date" label="Date" type="date" defaultValue={today()} />
      </FormPanel>

      <section className="space-y-4">
        {state.diary.map((entry) => (
          editingId === entry.id ? (
            <EditDiaryForm
              key={entry.id}
              entry={entry}
              onCancel={() => setEditingId(null)}
              onSubmit={(formData) => updateEntry(entry.id, formData)}
            />
          ) : (
          <article key={entry.id} className="panel p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="label">{entry.date}</p>
                <h3 className="mt-1 text-lg font-bold text-ink">{entry.title}</h3>
              </div>
              <div className="flex items-center gap-2">
                {entry.amount ? (
                  <span className="rounded-lg bg-mint px-3 py-2 text-sm font-black text-fern">
                    {money(entry.amount)}
                  </span>
                ) : null}
                <IconButton icon={Pencil} label={`Edit ${entry.title}`} onClick={() => setEditingId(entry.id)} />
                <IconButton label={`Delete ${entry.title}`} onClick={() => deleteEntry(entry.id)} />
              </div>
            </div>
            <p className="mt-3 text-sm leading-6 text-black/65">{entry.body}</p>
          </article>
          )
        ))}
      </section>
    </div>
  );
}

function EditDiaryForm({
  entry,
  onCancel,
  onSubmit,
}: {
  entry: DiaryEntry;
  onCancel: () => void;
  onSubmit: (formData: FormData) => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    Promise.resolve(onSubmit(new FormData(event.currentTarget))).catch(reportActionError);
  }

  return (
    <form onSubmit={submit} className="panel p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="label">Edit success</p>
          <h3 className="font-bold text-ink">{entry.title}</h3>
        </div>
        <EditFormActions onCancel={onCancel} />
      </div>
      <div className="mt-5 space-y-4">
        <TextInput name="title" label="Title" defaultValue={entry.title} required />
        <TextArea name="body" label="What happened?" defaultValue={entry.body} required />
        <NumberInput name="amount" label="Optional amount" defaultValue={entry.amount} />
        <TextInput name="date" label="Date" type="date" defaultValue={entry.date} />
      </div>
    </form>
  );
}

function FormPanel({
  title,
  icon: Icon,
  children,
  onSubmit,
}: {
  title: string;
  icon: typeof Plus;
  children: React.ReactNode;
  onSubmit: (formData: FormData) => void | Promise<void>;
}) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await onSubmit(new FormData(form));
      form.reset();
    } catch (error) {
      reportActionError(error);
    }
  }

  return (
    <form onSubmit={submit} className="panel h-fit p-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-mint text-fern">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="label">New record</p>
          <h2 className="font-bold text-ink">{title}</h2>
        </div>
      </div>
      <div className="mt-5 space-y-4">{children}</div>
      <button className="btn btn-primary mt-5 w-full" type="submit">
        <Plus className="h-4 w-4" />
        Add
      </button>
    </form>
  );
}

function TextInput({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block space-y-1">
      <span className="label block">{label}</span>
      <input className="field" {...props} />
    </label>
  );
}

function NumberInput({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return <TextInput label={label} type="number" min="0" step="1" {...props} />;
}

function TextArea({
  label,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="block space-y-1">
      <span className="label block">{label}</span>
      <textarea className="field min-h-24 resize-y" {...props} />
    </label>
  );
}

function FileInput({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block space-y-1">
      <span className="label block">{label}</span>
      <span className="flex min-h-24 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-black/15 bg-black/[0.02] px-4 py-5 text-center transition hover:bg-black/[0.04]">
        <ImagePlus className="h-5 w-5 text-fern" />
        <span className="mt-2 text-sm font-semibold text-ink">Choose image</span>
        <span className="mt-1 text-xs text-black/45">PNG, JPG, GIF, or WebP</span>
        <input className="sr-only" type="file" accept="image/*" {...props} />
      </span>
    </label>
  );
}

function SelectInput({
  label,
  options,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  options: string[];
}) {
  return (
    <label className="block space-y-1">
      <span className="label block">{label}</span>
      <select className="field" {...props}>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function ProgressBar({ value }: { value: number }) {
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-black/5">
      <div className="h-full rounded-full bg-fern" style={{ width: `${value}%` }} />
    </div>
  );
}

function ProgressRow({
  label,
  current,
  target,
}: {
  label: string;
  current: number;
  target: number;
}) {
  const money = useMoney();
  const pct = progress(current, target);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-4 text-sm">
        <span className="font-semibold text-ink">{label}</span>
        <span className="text-black/55">
          {money(current)} / {money(target)}
        </span>
      </div>
      <ProgressBar value={pct} />
    </div>
  );
}

function MetricMini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-black/10 p-3">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-black/45">
        {label}
      </p>
      <p className="mt-1 text-lg font-black text-ink">{value}</p>
    </div>
  );
}

function EditFormActions({ onCancel }: { onCancel: () => void }) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <button type="submit" className="btn btn-primary">
        <Check className="h-4 w-4" />
        Save
      </button>
      <button type="button" onClick={onCancel} className="btn btn-secondary">
        <X className="h-4 w-4" />
        Cancel
      </button>
    </div>
  );
}

function IconButton({
  icon: Icon = Trash2,
  label,
  onClick,
}: {
  icon?: typeof Trash2;
  label: string;
  onClick: () => void | Promise<void>;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => Promise.resolve(onClick()).catch(reportActionError)}
      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-black/10 bg-white text-black/45 transition hover:border-clay/30 hover:bg-clay/10 hover:text-clay"
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

function PieChart({
  segments,
}: {
  segments: { label: string; value: number; color: string }[];
}) {
  const total = segments.reduce((sum, item) => sum + item.value, 0) || 1;
  let offset = 25;

  return (
    <div className="flex items-center justify-center">
      <svg viewBox="0 0 42 42" className="h-44 w-44">
        <circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#ece8dd" strokeWidth="5" />
        {segments.map((segment) => {
          const dash = (segment.value / total) * 100;
          const strokeDasharray = `${dash} ${100 - dash}`;
          const strokeDashoffset = offset;
          offset -= dash;
          return (
            <circle
              key={segment.label}
              cx="21"
              cy="21"
              r="15.915"
              fill="transparent"
              stroke={segment.color}
              strokeWidth="5"
              strokeDasharray={strokeDasharray}
              strokeDashoffset={strokeDashoffset}
            />
          );
        })}
        <text x="21" y="20" textAnchor="middle" className="fill-ink text-[5px] font-black">
          {total}%
        </text>
        <text x="21" y="25" textAnchor="middle" className="fill-black/50 text-[3px] font-bold">
          split
        </text>
      </svg>
    </div>
  );
}

function LineChart({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; value: number; amount?: number }[];
}) {
  const money = useMoney();
  const chartRows = rows.length ? rows : [{ label: "", value: 0 }];
  const max = Math.max(...chartRows.map((row) => row.value), 1);
  const points = chartRows
    .map((row, index) => {
      const x = chartRows.length === 1 ? 50 : (index / (chartRows.length - 1)) * 100;
      const y = 90 - (row.value / max) * 75;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <section className="panel p-5">
      <p className="label">{title}</p>
      <h3 className="mt-1 text-lg font-bold text-ink">
        {money(chartRows.at(-1)?.value ?? 0)}
      </h3>
      <svg viewBox="0 0 100 100" className="mt-4 h-44 w-full overflow-visible">
        <line x1="0" y1="90" x2="100" y2="90" stroke="rgba(0,0,0,.12)" strokeWidth="1" />
        <polyline
          points={points}
          fill="none"
          stroke="#2f7d5b"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="3"
        />
        {chartRows.map((row, index) => {
          const x = chartRows.length === 1 ? 50 : (index / (chartRows.length - 1)) * 100;
          const y = 90 - (row.value / max) * 75;
          return <circle key={`${row.label}-${index}`} cx={x} cy={y} r="2.6" fill="#f6c453" />;
        })}
      </svg>
      <div className="mt-2 flex justify-between text-xs font-semibold text-black/45">
        <span>{chartRows[0]?.label}</span>
        <span>{chartRows.at(-1)?.label}</span>
      </div>
    </section>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-black/15 p-6 text-sm font-semibold text-black/45">
      {text}
    </div>
  );
}
