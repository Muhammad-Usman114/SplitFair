import { demoExpenses, demoGroups } from "./data/demo";
import type { Expense, Group } from "./types";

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
