import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { formatMoney, loadDashboard, type DashboardData } from "../api";
import GroupCard from "../components/GroupCard";

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    loadDashboard().then(setData);
  }, []);

  const totals = useMemo(() => {
    if (!data) {
      return { owed: 0, owe: 0, spent: 0 };
    }
    let owed = 0;
    let owe = 0;
    let spent = 0;
    for (const group of data.groups) {
      spent += Number(group.total_spent);
      const yours = group.balances.find(
        (balance) => balance.member_name === "Usman",
      );
      if (yours) {
        const value = Number(yours.balance);
        if (value > 0) {
          owed += value;
        } else {
          owe += Math.abs(value);
        }
      }
    }
    return { owed, owe, spent };
  }, [data]);

  if (!data) {
    return (
      <section className="section">
        <h1>Dashboard</h1>
        <p className="muted">Loading your groups...</p>
      </section>
    );
  }

  return (
    <section className="section dashboard">
      <div className="section-head">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">
            {data.fromApi
              ? "Live data from the Django API."
              : "Showing demo data. Start the backend and run seed_demo for live data."}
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

      <div className="summary-grid">
        <article className="summary-card">
          <p className="summary-label">You are owed</p>
          <p className="summary-value owed">{formatMoney(totals.owed)}</p>
          <p className="muted">Across {data.groups.length} groups</p>
        </article>
        <article className="summary-card">
          <p className="summary-label">You owe</p>
          <p className="summary-value owe">{formatMoney(totals.owe)}</p>
          <p className="muted">
            {totals.owe === 0 ? "Nothing to pay back right now" : "Settle up soon"}
          </p>
        </article>
        <article className="summary-card">
          <p className="summary-label">Total group spending</p>
          <p className="summary-value">{formatMoney(totals.spent)}</p>
          <p className="muted">All demo groups, in Rs</p>
        </article>
      </div>

      <h2>Your groups</h2>
      <div className="group-grid">
        {data.groups.map((group) => (
          <GroupCard key={group.id} group={group} />
        ))}
      </div>

      <div className="section-head">
        <h2>Recent activity</h2>
        <Link to="/activity" className="text-link">
          View all activity
        </Link>
      </div>
      <div className="activity-card">
        <ul className="activity-list">
          {data.expenses.map((expense) => (
            <li key={expense.id}>
              <div>
                <p className="activity-title">{expense.title}</p>
                <p className="muted">
                  {expense.group_name} - paid by {expense.paid_by_name} -{" "}
                  {expense.date}
                </p>
              </div>
              <div className="activity-amount">
                <p>{formatMoney(expense.converted_amount, expense.base_currency)}</p>
                {expense.currency !== expense.base_currency && (
                  <p className="muted">
                    paid as {formatMoney(expense.amount, expense.currency)}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
