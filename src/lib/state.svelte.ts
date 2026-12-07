/** App-wide state. One instance, imported by every view. */
import baked from "./data/baked.json";
import { DATA_VERSION, type MiniData } from "./data/types.ts";
import { buildMiniData, fetchPrices, priceIds } from "./data/build.ts";
import { loadAccount, readAccount, saveAccount, type Account } from "./account.ts";
import type { Show, Sort, SourceFilter } from "./minis.ts";
import { local, session, type Store } from "./browser.ts";
import { HttpError } from "./gw2/api.ts";

export const VIEWS = ["objectives", "minis", "settings"] as const;
export type View = (typeof VIEWS)[number];
export type UiSize = "small" | "normal" | "large" | "larger";
export const UI_SIZES: { key: UiSize; label: string; scale: number }[] = [
  { key: "small", label: "Small", scale: 0.88 },
  { key: "normal", label: "Normal", scale: 1 },
  { key: "large", label: "Large", scale: 1.12 },
  { key: "larger", label: "Larger", scale: 1.25 },
];
export const REFRESH_MS = 10 * 60 * 1000;
const DATA_MAX_AGE_DAYS = 7;
const BAKED = baked as unknown as MiniData;
const DEMO = (import.meta.env.DEV || import.meta.env.MODE === "demo") && new URLSearchParams(location.search).has("demo");

function initialData(): MiniData {
  const raw = local.get("data");
  if (raw) {
    try {
      const d = JSON.parse(raw) as MiniData;
      if (d.version === DATA_VERSION && d.generated > BAKED.generated) return d;
    } catch {
      local.set("data", null);
    }
  }
  return BAKED;
}

/** The view in the address (#/minis), so reload and the back button work. */
function viewFromUrl(): View {
  const v = location.hash.replace(/^#\/?/, "");
  return (VIEWS as readonly string[]).includes(v) ? (v as View) : "objectives";
}

function errorText(err: unknown): string {
  if (err instanceof HttpError && (err.status === 401 || err.status === 403)) return "The API rejected this key. Check that it is complete and still exists.";
  if (err instanceof TypeError) return "Could not reach the GW2 API. Check your connection.";
  return err instanceof Error ? err.message : String(err);
}

/** With "Keep me signed in" off, the key and the account live in sessionStorage. */
const signedInStore = (): Store => (local.get("key") ? local : session);

class AppState {
  view = $state<View>(viewFromUrl());
  /** +1 when moving down the tab strip, -1 when moving up. Views slide in from that side. */
  navDir = $state(0);
  data = $state.raw<MiniData>(initialData());
  prices = $state.raw<Record<number, number>>({});
  pricesAt = $state<Date | null>(null);
  key = $state(signedInStore().get("key") ?? "");
  remember = $state(!session.get("key"));
  account = $state.raw<Account | null>(readAccount(signedInStore().get("account")));
  accountBusy = $state(false);
  /** Last refresh failed; the cached account stays on screen. */
  accountError = $state("");
  signInOpen = $state(false);
  signInError = $state("");
  dataProgress = $state("");
  dataError = $state("");
  uiSize = $state<UiSize>((local.get("ui") as UiSize | null) ?? "normal");
  manual = $state<Record<string, boolean>>(JSON.parse(local.get("manual") ?? "{}"));
  objectives = $state({
    /** Reward set on show; "monuments" is the overview of the Monument Masteries. */
    set: "monuments",
    query: "",
    sort: "default" as "default" | "progress" | "name",
    showDone: true,
  });
  minis = $state({
    source: "all" as SourceFilter,
    currency: null as string | null,
    show: "missing" as Show,
    /** Sort order per source; a source without one uses its first option. */
    sorts: {} as Partial<Record<SourceFilter, Sort>>,
    query: "",
    open: null as number | null,
    allCurrencies: false,
  });

  constructor() {
    this.prices = this.data.prices;
    if (!this.key) this.account = null;
  }

  get scale(): number {
    return UI_SIZES.find((s) => s.key === this.uiSize)?.scale ?? 1;
  }

  get store(): Store {
    return this.remember ? local : session;
  }

  go(view: View): void {
    if (view === this.view) return;
    this.navDir = Math.sign(VIEWS.indexOf(view) - VIEWS.indexOf(this.view));
    this.view = view;
    history.pushState(null, "", `#/${view}`);
  }

  async start(): Promise<void> {
    addEventListener("popstate", () => {
      const view = viewFromUrl();
      this.navDir = Math.sign(VIEWS.indexOf(view) - VIEWS.indexOf(this.view));
      this.view = view;
    });
    if (DEMO) {
      // ?demo[&source=vendor][&currency=Karma][&sort=dear][&open=<mini id>][&set=fundamentals], dev server only
      const { demoAccount } = await import("./demo.ts");
      const q = new URLSearchParams(location.search);
      this.account = demoAccount(this.data);
      this.minis.source = (q.get("source") as SourceFilter | null) ?? "all";
      this.minis.currency = q.get("currency");
      if (q.has("sort")) this.minis.sorts[this.minis.source] = q.get("sort") as Sort;
      this.minis.open = q.has("open") ? Number(q.get("open")) : null;
      this.objectives.set = q.get("set") ?? this.objectives.set;
      return;
    }
    await this.refresh();
    const ageDays = (Date.now() - Date.parse(this.data.generated)) / 86_400_000;
    if (ageDays > DATA_MAX_AGE_DAYS) void this.updateData();
  }

  async refresh(): Promise<void> {
    await Promise.all([this.refreshPrices(), this.refreshAccount()]);
  }

  async refreshPrices(): Promise<void> {
    try {
      this.prices = { ...this.data.prices, ...(await fetchPrices(priceIds(this.data))) };
      this.pricesAt = new Date();
    } catch {
      // Keep the last known prices; Settings shows their age.
    }
  }

  async refreshAccount(): Promise<void> {
    if (!this.key || this.accountBusy || DEMO) return;
    this.accountBusy = true;
    try {
      const account = await loadAccount(this.key, this.data);
      this.account = account;
      this.accountError = "";
      this.store.set("account", saveAccount(account));
    } catch (err) {
      this.accountError = errorText(err);
    } finally {
      this.accountBusy = false;
    }
  }

  openSignIn(): void {
    this.signInError = "";
    this.signInOpen = true;
  }

  async signIn(key: string, remember: boolean): Promise<void> {
    key = key.trim();
    if (!key || this.accountBusy) return;
    this.accountBusy = true;
    this.signInError = "";
    try {
      const account = await loadAccount(key, this.data);
      this.forget();
      this.remember = remember;
      this.key = key;
      this.account = account;
      this.accountError = "";
      this.store.set("key", key);
      this.store.set("account", saveAccount(account));
      this.signInOpen = false;
    } catch (err) {
      this.signInError = errorText(err);
    } finally {
      this.accountBusy = false;
    }
  }

  signOut(): void {
    this.forget();
    this.key = "";
    this.account = null;
    this.accountError = "";
  }

  private forget(): void {
    for (const s of [local, session]) {
      s.set("key", null);
      s.set("account", null);
    }
  }

  async updateData(): Promise<void> {
    if (this.dataProgress) return;
    this.dataError = "";
    try {
      const data = await buildMiniData((step) => (this.dataProgress = step));
      this.data = data;
      this.prices = data.prices;
      this.pricesAt = new Date();
      local.set("data", JSON.stringify(data));
    } catch (err) {
      this.dataError = errorText(err);
    } finally {
      this.dataProgress = "";
    }
  }

  setUiSize(size: UiSize): void {
    this.uiSize = size;
    local.set("ui", size);
  }

  setManual(id: string, done: boolean): void {
    this.manual = { ...this.manual, [id]: done };
    local.set("manual", JSON.stringify(this.manual));
  }
}

export const app = new AppState();
