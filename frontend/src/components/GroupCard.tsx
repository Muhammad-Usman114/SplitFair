import { Link } from "react-router-dom";

import { formatMoney } from "../api";
import type { Group } from "../types";

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function GroupCard({ group }: { group: Group }) {
  const yourBalance = group.balances.find(
    (balance) => balance.member_name === "Usman",
  );
  const balanceValue = yourBalance ? Number(yourBalance.balance) : 0;

  return (
    <article className="group-card">
      <div className="group-card-head">
        <div>
          <h3>{group.name}</h3>
          <p className="muted">{group.description}</p>
        </div>
        <span className="currency-chip">{group.base_currency}</span>
      </div>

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

      <dl className="group-stats">
        <div>
          <dt>Total spent</dt>
          <dd>{formatMoney(group.total_spent, group.base_currency)}</dd>
        </div>
        <div>
          <dt>Your balance</dt>
          <dd className={balanceValue >= 0 ? "owed" : "owe"}>
            {balanceValue === 0
              ? "Settled up"
              : balanceValue > 0
                ? `You are owed ${formatMoney(balanceValue, group.base_currency)}`
                : `You owe ${formatMoney(Math.abs(balanceValue), group.base_currency)}`}
          </dd>
        </div>
      </dl>

      <p className="group-card-link">
        <Link to={`/groups/${group.id}`} className="text-link">
          View group →
        </Link>
      </p>
    </article>
  );
}
