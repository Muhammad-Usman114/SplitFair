import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { CATEGORIES, formatMoney, loadActivity, type ActivityData } from "../api";
import type { Expense, Settlement } from "../types";

type ActivityItem =
  | { kind: "expense"; expense: Expense }
  | { kind: "settlement"; settlement: Settlement };

function categoryLabel(code: string): string {
  return CATEGORIES.find((category) => category.code === code)?.label ?? code;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Merge key: expenses sort by their expense date, settlements by when they
// were recorded. Within the same day, the newer record comes first.
function sortDay(item: ActivityItem): string {
  return item.kind === "expense"
    ? item.expense.date
    : item.settlement.created_at.slice(0, 10);
}

function sortTime(item: ActivityItem): string {
  return item.kind === "expense"
    ? (item.expense.created_at ?? item.expense.date)
    : item.settlement.created_at;
}

function sortId(item: ActivityItem): number {
  return item.kind === "expense" ? item.expense.id : item.settlement.id;
}

export default function Activity() {
  const [data, setData] = useState<ActivityData | null>(null);
  const [groupFilter, setGroupFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  useEffect(() => {
    loadActivity().then(setData);
  }, []);

  const items = useMemo<ActivityItem[]>(() => {
    if (!data) return [];
    const merged: ActivityItem[] = [
      ...data.expenses.map((expense) => ({ kind: "expense" as const, expense })),
      ...data.settlements.map((settlement) => ({
        kind: "settlement" as const,
        settlement,
      })),
    ];
    merged.sort((a, b) => {
      if (sortDay(a) !== sortDay(b)) return sortDay(a) < sortDay(b) ? 1 : -1;
      if (sortTime(a) !== sortTime(b)) return sortTime(a) < sortTime(b) ? 1 : -1;
      return sortId(b) - sortId(a);
    });
    return merged.filter((item) => {
      const groupId =
        item.kind === "expense" ? item.expense.group : item.settlement.group;
      if (groupFilter !== "all" && groupId !== Number(groupFilter)) return false;
      if (typeFilter !== "all" && item.kind !== typeFilter) return false;
      if (categoryFilter !== "all") {
        if (item.kind !== "expense") return false;
        if (item.expense.category !== categoryFilter) return false;
      }
      return true;
    });
  }, [data, groupFilter, typeFilter, categoryFilter]);

  if (!data) {
    return (
      <section className="section">
        <h1>Activity</h1>
        <p className="muted">Loading activity...</p>
      </section>
    );
  }

  const hasFilters =
    groupFilter !== "all" || typeFilter !== "all" || categoryFilter !== "all";

  function clearFilters() {
    setGroupFilter("all");
    setTypeFilter("all");
    setCategoryFilter("all");
  }

  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h1>Activity</h1>
          <p className="muted">
            {data.fromApi
              ? "Every expense and settlement across your groups, newest first."
              : "Showing demo activity. Start the backend and run seed_demo for live data."}
          </p>
        </div>
        <div className="head-actions">
          <Link to="/friends" className="button button-ghost">
            Friends
          </Link>
          <Link to="/balances" className="button button-ghost">
            Balances &amp; settle up
          </Link>
          <Link to="/add-expense" className="button">
            Add expense
          </Link>
        </div>
      </div>

      <div className="activity-filters">
        <label>
          Group
          <select
            value={groupFilter}
            onChange={(event) => setGroupFilter(event.target.value)}
          >
            <option value="all">All groups</option>
            {data.groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Type
          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
          >
            <option value="all">All activity</option>
            <option value="expense">Expenses</option>
            <option value="settlement">Settlements</option>
          </select>
        </label>
        <label>
          Category
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
          >
            <option value="all">All categories</option>
            {CATEGORIES.map((category) => (
              <option key={category.code} value={category.code}>
                {category.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="muted activity-count">
        {items.length} {items.length === 1 ? "item" : "items"}
        {hasFilters ? " match these filters" : " in total"}
      </p>

      <div className="activity-card">
        {items.length === 0 ? (
          <div className="activity-empty">
            <p className="activity-title">Nothing matches these filters.</p>
            <p className="muted">
              Try another group, type or category, or clear the filters to see
              everything again.
            </p>
            <button type="button" className="button button-ghost" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        ) : (
          <ul className="activity-list">
            {items.map((item) =>
              item.kind === "expense" ? (
                <li key={`expense-${item.expense.id}`}>
                  <div>
                    <p className="activity-title">
                      <span className="activity-badge">Expense</span>{" "}
                      {item.expense.title}
                    </p>
                    <p className="muted">
                      <Link to={`/groups/${item.expense.group}`}>
                        {item.expense.group_name}
                      </Link>{" "}
                      - paid by {item.expense.paid_by_name} -{" "}
                      {categoryLabel(item.expense.category)} -{" "}
                      {formatDate(item.expense.date)}
                    </p>
                    {item.expense.note && (
                      <p className="muted">{item.expense.note}</p>
                    )}
                  </div>
                  <div className="activity-amount">
                    <p>
                      {formatMoney(
                        item.expense.converted_amount,
                        item.expense.base_currency,
                      )}
                    </p>
                    {item.expense.currency !== item.expense.base_currency && (
                      <p className="muted">
                        paid as{" "}
                        {formatMoney(item.expense.amount, item.expense.currency)}
                      </p>
                    )}
                  </div>
                </li>
              ) : (
                <li key={`settlement-${item.settlement.id}`}>
                  <div>
                    <p className="activity-title">
                      <span className="activity-badge activity-badge-settlement">
                        Settlement
                      </span>{" "}
                      {item.settlement.from_member_name} paid{" "}
                      {item.settlement.to_member_name}
                    </p>
                    <p className="muted">
                      <Link to={`/groups/${item.settlement.group}`}>
                        {item.settlement.group_name ?? "Group"}
                      </Link>{" "}
                      - {formatDate(item.settlement.created_at)}
                      {item.settlement.note ? ` - ${item.settlement.note}` : ""}
                    </p>
                  </div>
                  <div className="activity-amount">
                    <p>
                      {formatMoney(
                        item.settlement.converted_amount,
                        item.settlement.base_currency ?? "PKR",
                      )}
                    </p>
                    {item.settlement.base_currency &&
                      item.settlement.currency !== item.settlement.base_currency && (
                        <p className="muted">
                          paid as{" "}
                          {formatMoney(
                            item.settlement.amount,
                            item.settlement.currency,
                          )}
                        </p>
                      )}
                  </div>
                </li>
              ),
            )}
          </ul>
        )}
      </div>
    </section>
  );
}
