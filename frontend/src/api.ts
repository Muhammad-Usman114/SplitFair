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
