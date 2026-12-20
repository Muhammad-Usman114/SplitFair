import { demoExpenses, demoGroups, demoSettlements } from "./data/demo";
import type { Expense, Group, Settlement } from "./types";

const API_URL = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8000/api";

export interface DashboardData {
  groups: Group[];
  expenses: Expense[];
  fromApi: boolean;
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`);
  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }
  return (await response.json()) as T;
}

/**
 * Load groups and recent expenses from the Django API. If the backend is
 * not running yet, fall back to the built-in demo data and say so.
 */
export async function loadDashboard(): Promise<DashboardData> {
  try {
    const [groups, expenses] = await Promise.all([
      getJson<Group[]>("/groups/"),
      getJson<Expense[]>("/expenses/"),
    ]);
    if (groups.length === 0) {
      return { groups: demoGroups, expenses: demoExpenses, fromApi: false };
    }
    return { groups, expenses: expenses.slice(0, 6), fromApi: true };
  } catch {
    return { groups: demoGroups, expenses: demoExpenses, fromApi: false };
  }
}

export function formatMoney(amount: string | number, currency = "PKR"): string {
  const value = typeof amount === "string" ? Number(amount) : amount;
  const formatted = Math.abs(value).toLocaleString("en-PK", {
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  });
  const label = currency === "PKR" ? "Rs" : currency;
  return `${value < 0 ? "-" : ""}${label} ${formatted}`;
}

export const CURRENCIES = [
  { code: "PKR", label: "PKR - Pakistani Rupee (Rs)" },
  { code: "USD", label: "USD - US Dollar ($)" },
  { code: "EUR", label: "EUR - Euro" },
  { code: "GBP", label: "GBP - British Pound" },
  { code: "AED", label: "AED - UAE Dirham" },
  { code: "SAR", label: "SAR - Saudi Riyal" },
];

// Fixed demo rates, PKR per 1 unit. Same table as the backend
// (expenses/currency.py) so the share preview matches what gets saved.
export const PKR_RATES: Record<string, number> = {
  PKR: 1,
  USD: 278,
  EUR: 300,
  GBP: 352,
  AED: 75.7,
  SAR: 74.1,
};

export function convertAmount(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
): number {
  const from = PKR_RATES[fromCurrency] ?? 1;
  const to = PKR_RATES[toCurrency] ?? 1;
  return Math.round(((amount * from) / to) * 100) / 100;
}

export const CATEGORIES = [
  { code: "food", label: "Food and drink" },
  { code: "travel", label: "Travel" },
  { code: "stay", label: "Stay" },
  { code: "home", label: "Home and bills" },
  { code: "shopping", label: "Shopping" },
  { code: "other", label: "Other" },
];

export interface NewExpense {
  group: number;
  paid_by: number;
  title: string;
  category: string;
  amount: string;
  currency: string;
  date: string;
  note: string;
  split_member_ids: number[];
}

/**
 * Save an expense through the API. Throws with a plain message the form
 * can show. There is no demo fallback here on purpose: if the backend is
 * not running, the expense was NOT saved and the form must say so.
 */
export async function createExpense(payload: NewExpense): Promise<Expense> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/expenses/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      "Backend is not running, so the expense was not saved. Start Django " +
        "(python manage.py runserver in the backend folder), then try again.",
    );
  }
  if (!response.ok) {
    let detail = `The server could not save the expense (${response.status}).`;
    try {
      const data = (await response.json()) as Record<string, unknown>;
      const first = Object.values(data).flat()[0];
      if (typeof first === "string") {
        detail = first;
      }
    } catch {
      // Keep the plain message above.
    }
    throw new Error(detail);
  }
  return (await response.json()) as Expense;
}

export interface GroupsData {
  groups: Group[];
  fromApi: boolean;
}

export async function loadGroups(): Promise<GroupsData> {
  try {
    const groups = await getJson<Group[]>("/groups/");
    if (groups.length === 0) {
      return { groups: demoGroups, fromApi: false };
    }
    return { groups, fromApi: true };
  } catch {
    return { groups: demoGroups, fromApi: false };
  }
}

export interface NewGroup {
  name: string;
  description: string;
  base_currency: string;
  member_names: string[];
}

/**
 * Create a group through the API. Throws with a plain message the form can
 * show, including when the backend is simply not running.
 */
export async function createGroup(payload: NewGroup): Promise<Group> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/groups/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      "Backend is not running, so the group was not saved. Start Django " +
        "(python manage.py runserver in the backend folder), then try again.",
    );
  }
  if (!response.ok) {
    let detail = `The server could not create the group (${response.status}).`;
    try {
      const data = (await response.json()) as Record<string, unknown>;
      const first = Object.values(data).flat()[0];
      if (typeof first === "string") {
        detail = first;
      }
    } catch {
      // Keep the plain message above.
    }
    throw new Error(detail);
  }
  return (await response.json()) as Group;
}

export interface GroupDetailData {
  group: Group;
  expenses: Expense[];
  settlements: Settlement[];
  fromApi: boolean;
}

export async function loadGroupDetail(
  id: number,
): Promise<GroupDetailData | null> {
  try {
    const [group, expenses, settlements] = await Promise.all([
      getJson<Group>(`/groups/${id}/`),
      getJson<Expense[]>(`/expenses/?group=${id}`),
      getJson<Settlement[]>(`/settlements/?group=${id}`),
    ]);
    return { group, expenses, settlements, fromApi: true };
  } catch {
    const group = demoGroups.find((demo) => demo.id === id);
    if (!group) {
      return null;
    }
    return {
      group,
      expenses: demoExpenses.filter((expense) => expense.group === id),
      settlements: demoSettlements.filter(
        (settlement) => settlement.group === id,
      ),
      fromApi: false,
    };
  }
}

export interface SettleUpSuggestion {
  fromMember: number;
  fromName: string;
  toMember: number;
  toName: string;
  amount: number;
}

/**
 * Greedy settle-up list from per-member net balances: match the biggest
 * debtor with the biggest creditor until everyone is even, so the number
 * of payments stays small. Amounts are in the group base currency.
 */
export function settleUpSuggestions(group: Group): SettleUpSuggestion[] {
  const debtors = group.balances
    .filter((b) => Number(b.balance) < -0.005)
    .map((b) => ({ member: b.member, name: b.member_name, left: -Number(b.balance) }))
    .sort((a, b) => b.left - a.left);
  const creditors = group.balances
    .filter((b) => Number(b.balance) > 0.005)
    .map((b) => ({ member: b.member, name: b.member_name, left: Number(b.balance) }))
    .sort((a, b) => b.left - a.left);
  const suggestions: SettleUpSuggestion[] = [];
  let d = 0;
  let c = 0;
  while (d < debtors.length && c < creditors.length) {
    const amount = Math.round(Math.min(debtors[d].left, creditors[c].left) * 100) / 100;
    if (amount > 0) {
      suggestions.push({
        fromMember: debtors[d].member,
        fromName: debtors[d].name,
        toMember: creditors[c].member,
        toName: creditors[c].name,
        amount,
      });
    }
    debtors[d].left = Math.round((debtors[d].left - amount) * 100) / 100;
    creditors[c].left = Math.round((creditors[c].left - amount) * 100) / 100;
    if (debtors[d].left <= 0.005) d += 1;
    if (creditors[c].left <= 0.005) c += 1;
  }
  return suggestions;
}

export interface NewSettlement {
  group: number;
  from_member: number;
  to_member: number;
  amount: string;
  currency: string;
  note: string;
}

/**
 * Record a settlement through the API. No demo fallback on purpose: if the
 * backend is not running, the settlement was NOT saved and the form must
 * say so, same as createExpense.
 */
export async function createSettlement(
  payload: NewSettlement,
): Promise<Settlement> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/settlements/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      "Backend is not running, so the settlement was not saved. Start Django " +
        "(python manage.py runserver in the backend folder), then try again.",
    );
  }
  if (!response.ok) {
    let detail = `The server could not save the settlement (${response.status}).`;
    try {
      const data = (await response.json()) as Record<string, unknown>;
      const first = Object.values(data).flat()[0];
      if (typeof first === "string") {
        detail = first;
      }
    } catch {
      // Keep the plain message above.
    }
    throw new Error(detail);
  }
  return (await response.json()) as Settlement;
}

export interface ActivityData {
  groups: Group[];
  expenses: Expense[];
  settlements: Settlement[];
  fromApi: boolean;
}

/**
 * Load every expense and settlement across all groups for the activity
 * feed, plus the groups themselves for the filter. Read-only, so the demo
 * fallback is fine here as long as the page labels it as demo data.
 */
export async function loadActivity(): Promise<ActivityData> {
  try {
    const [groups, expenses, settlements] = await Promise.all([
      getJson<Group[]>("/groups/"),
      getJson<Expense[]>("/expenses/"),
      getJson<Settlement[]>("/settlements/"),
    ]);
    if (groups.length === 0) {
      return {
        groups: demoGroups,
        expenses: demoExpenses,
        settlements: demoSettlements,
        fromApi: false,
      };
    }
    return { groups, expenses, settlements, fromApi: true };
  } catch {
    return {
      groups: demoGroups,
      expenses: demoExpenses,
      settlements: demoSettlements,
      fromApi: false,
    };
  }
}

export interface FriendGroupBalance {
  groupId: number;
  groupName: string;
  baseCurrency: string;
  balance: number;
}

export interface Friend {
  name: string;
  groups: FriendGroupBalance[];
  // Net position summed only within the same base currency, so a PKR
  // balance is never added to a USD one.
  totalsByCurrency: { currency: string; amount: number }[];
}

export interface FriendsData {
  friends: Friend[];
  groupCount: number;
  fromApi: boolean;
}

/**
 * Collect people across all groups. Members are per-group display names,
 * so the same name in several groups is the same friend for this demo.
 * Sorted with Usman first, then by biggest absolute net position (totals
 * converted to PKR at the fixed demo rates for sorting only), then name.
 */
export function deriveFriends(groups: Group[]): Friend[] {
  const byName = new Map<string, Friend>();
  for (const group of groups) {
    const balanceByName = new Map(
      group.balances.map((balance) => [
        balance.member_name.trim().toLowerCase(),
        Number(balance.balance),
      ]),
    );
    const names = new Set<string>();
    for (const member of group.members) names.add(member.display_name.trim());
    for (const balance of group.balances) names.add(balance.member_name.trim());
    for (const name of names) {
      if (!name) continue;
      const key = name.toLowerCase();
      let friend = byName.get(key);
      if (!friend) {
        friend = { name, groups: [], totalsByCurrency: [] };
        byName.set(key, friend);
      }
      friend.groups.push({
        groupId: group.id,
        groupName: group.name,
        baseCurrency: group.base_currency,
        balance: balanceByName.get(key) ?? 0,
      });
    }
  }
  const friends = [...byName.values()];
  for (const friend of friends) {
    const totals = new Map<string, number>();
    for (const entry of friend.groups) {
      totals.set(
        entry.baseCurrency,
        Math.round(((totals.get(entry.baseCurrency) ?? 0) + entry.balance) * 100) /
          100,
      );
    }
    friend.totalsByCurrency = [...totals.entries()]
      .map(([currency, amount]) => ({ currency, amount }))
      .sort((a, b) => a.currency.localeCompare(b.currency));
  }
  const weight = (friend: Friend) =>
    friend.totalsByCurrency.reduce(
      (sum, total) => sum + Math.abs(total.amount) * (PKR_RATES[total.currency] ?? 1),
      0,
    );
  friends.sort((a, b) => {
    if (a.name === "Usman") return -1;
    if (b.name === "Usman") return 1;
    if (weight(b) !== weight(a)) return weight(b) - weight(a);
    return a.name.localeCompare(b.name);
  });
  return friends;
}

/**
 * Friends are derived from the groups list, which already carries each
 * member's balance. Read-only, so the labelled demo fallback is fine.
 */
export async function loadFriends(): Promise<FriendsData> {
  const { groups, fromApi } = await loadGroups();
  return { friends: deriveFriends(groups), groupCount: groups.length, fromApi };
}

/* Auth (Day 7): register + JWT login.
 *
 * Tokens are kept in localStorage for this demo so the signed-in state
 * survives a page refresh. That is simple, but any script on the page
 * could read them, so a production app should prefer httpOnly cookies
 * set by the backend instead. */

const ACCESS_KEY = "splitfair.access";
const REFRESH_KEY = "splitfair.refresh";
const USERNAME_KEY = "splitfair.username";
export const AUTH_CHANGED_EVENT = "splitfair-auth-changed";

export interface RegisteredUser {
  id: number;
  username: string;
  email: string;
}

function notifyAuthChanged() {
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}

export function getStoredUsername(): string | null {
  return localStorage.getItem(USERNAME_KEY);
}

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_KEY);
}

export function logoutUser(): void {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USERNAME_KEY);
  notifyAuthChanged();
}

async function postAuth<T>(
  path: string,
  payload: Record<string, string>,
  backendDownMessage: string,
  fallbackMessage: string,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(backendDownMessage);
  }
  if (!response.ok) {
    let detail = fallbackMessage;
    try {
      const data = (await response.json()) as Record<string, unknown>;
      if (typeof data.detail === "string" && response.status !== 401) {
        detail = data.detail;
      } else {
        const first = Object.values(data).flat()[0];
        if (typeof first === "string" && response.status !== 401) {
          detail = first;
        }
      }
    } catch {
      // Keep the plain fallback message above.
    }
    throw new Error(detail);
  }
  return (await response.json()) as T;
}

/**
 * Create an account through POST /api/auth/register/. Throws a plain
 * message for a taken username or a stopped backend; never fakes success.
 */
export async function registerUser(payload: {
  username: string;
  email: string;
  password: string;
}): Promise<RegisteredUser> {
  return postAuth<RegisteredUser>(
    "/auth/register/",
    payload,
    "Backend is not running, so the account was not created. Start Django " +
      "(python manage.py runserver in the backend folder), then try again.",
    "The server could not create the account. Please check your details and try again.",
  );
}

/**
 * Log in through POST /api/auth/token/ and store the JWT pair plus the
 * username. Wrong credentials and a stopped backend both throw plainly.
 */
export async function loginUser(
  username: string,
  password: string,
): Promise<void> {
  const tokens = await postAuth<{ access: string; refresh: string }>(
    "/auth/token/",
    { username, password },
    "Backend is not running, so you were not signed in. Start Django " +
      "(python manage.py runserver in the backend folder), then try again.",
    "Wrong username or password. Please check both and try again.",
  );
  localStorage.setItem(ACCESS_KEY, tokens.access);
  localStorage.setItem(REFRESH_KEY, tokens.refresh);
  localStorage.setItem(USERNAME_KEY, username);
  notifyAuthChanged();
}
