import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import { formatMoney, loadGroupDetail, type GroupDetailData } from "../api";

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function balanceText(balance: number, currency: string): string {
  if (balance === 0) {
    return "Settled up";
  }
  return balance > 0
    ? `is owed ${formatMoney(balance, currency)}`
    : `owes ${formatMoney(Math.abs(balance), currency)}`;
}

export default function GroupDetail() {
  const { id } = useParams();
  const location = useLocation();
  const notice = (location.state as { notice?: string } | null)?.notice;
  const [data, setData] = useState<GroupDetailData | null | undefined>(
    undefined,
  );

  useEffect(() => {
    const groupId = Number(id);
    if (!Number.isInteger(groupId) || groupId <= 0) {
      setData(null);
      return;
    }
    loadGroupDetail(groupId).then(setData);
  }, [id]);

  if (data === undefined) {
    return (
      <section className="section">
        <h1>Group</h1>
        <p className="muted">Loading group...</p>
      </section>
    );
  }

  if (data === null) {
    return (
      <section className="section">
        <h1>Group not found</h1>
        <p className="muted">
          This group does not exist, or the backend is not running and it is
          not one of the demo groups.
        </p>
        <Link to="/groups" className="button">
          See all groups
        </Link>
      </section>
    );
  }

  const { group, expenses, settlements } = data;

  return (
    <section className="section">
      <p>
        <Link to="/groups" className="text-link">
          ← All groups
        </Link>
      </p>
      <div className="section-head">
        <div>
          <h1>{group.name}</h1>
          <p className="muted">
            {group.description || "No description yet."}
          </p>
          <p className="muted">
            {data.fromApi
              ? "Live data from the Django API."
              : "Showing demo data. Start the backend and run seed_demo for live data."}
          </p>
        </div>
        <div className="detail-head-stats">
          <p className="head-actions">
            <Link to="/balances" className="button button-ghost">
              Settle up
            </Link>
            <Link to={`/groups/${group.id}/add-expense`} className="button">
              Add expense
            </Link>
          </p>
          <span className="currency-chip">
            Base currency {group.base_currency}
          </span>
          <p className="summary-value">
            {formatMoney(group.total_spent, group.base_currency)}
          </p>
          <p className="muted">Total spent by the group</p>
        </div>
      </div>

      {notice && <p className="notice notice-success detail-notice">{notice}</p>}

      <div className="member-row" aria-label={`${group.member_count} members`}>
        {group.members.map((member) => (
          <span key={member.id} className="avatar" title={member.display_name}>
            {initials(member.display_name)}
          </span>
        ))}
        <span className="muted member-names">
          {group.members.map((member) => member.display_name).join(", ")}
        </span>
      </div>

      <h2 className="form-heading">Balances</h2>
      <div className="activity-card">
        <ul className="activity-list">
          {group.balances.map((balance) => {
            const value = Number(balance.balance);
            return (
              <li key={balance.member}>
                <div className="balance-member">
                  <span className="avatar">{initials(balance.member_name)}</span>
                  <p className="activity-title">{balance.member_name}</p>
                </div>
                <p
                  className={
                    value > 0 ? "owed" : value < 0 ? "owe" : "muted"
                  }
                >
                  {balanceText(value, group.base_currency)}
                </p>
              </li>
            );
          })}
        </ul>
      </div>

      <h2 className="form-heading">Expenses</h2>
      {expenses.length === 0 ? (
        <p className="muted">
          No expenses yet. Use the Add expense button above to add the first one.
        </p>
      ) : (
        <div className="activity-card">
          <ul className="activity-list">
            {expenses.map((expense) => (
              <li key={expense.id}>
                <div>
                  <p className="activity-title">{expense.title}</p>
                  <p className="muted">
                    Paid by {expense.paid_by_name} - {expense.date} -{" "}
                    {expense.category}
                  </p>
                </div>
                <div className="activity-amount">
                  <p>
                    {formatMoney(
                      expense.converted_amount,
                      expense.base_currency,
                    )}
                  </p>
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
      )}

      <h2 className="form-heading">Settlements</h2>
      {settlements.length === 0 ? (
        <p className="muted">No settlements recorded yet.</p>
      ) : (
        <div className="activity-card">
          <ul className="activity-list">
            {settlements.map((settlement) => (
              <li key={settlement.id}>
                <div>
                  <p className="activity-title">
                    {settlement.from_member_name} paid{" "}
                    {settlement.to_member_name}
                  </p>
                  <p className="muted">
                    {settlement.note || "Settlement"} -{" "}
                    {settlement.created_at.slice(0, 10)}
                  </p>
                </div>
                <div className="activity-amount">
                  <p>
                    {formatMoney(
                      settlement.converted_amount,
                      group.base_currency,
                    )}
                  </p>
                  {settlement.currency !== group.base_currency && (
                    <p className="muted">
                      paid as{" "}
                      {formatMoney(settlement.amount, settlement.currency)}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
