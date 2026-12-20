import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { formatMoney, loadFriends, type Friend, type FriendsData } from "../api";

function balanceLabel(amount: number, currency: string): string {
  if (amount > 0.005) return `is owed ${formatMoney(amount, currency)}`;
  if (amount < -0.005) return `owes ${formatMoney(Math.abs(amount), currency)}`;
  return "settled up";
}

function balanceClass(amount: number): string {
  if (amount > 0.005) return "owed";
  if (amount < -0.005) return "owe";
  return "muted";
}

function FriendCard({ friend }: { friend: Friend }) {
  return (
    <article className="feature-card friend-card">
      <div className="friend-head">
        <span className="friend-avatar" aria-hidden="true">
          {friend.name.charAt(0).toUpperCase()}
        </span>
        <div>
          <h3>
            {friend.name}
            {friend.name === "Usman" && (
              <span className="activity-badge friend-you">You</span>
            )}
          </h3>
          <p className="muted">
            In {friend.groups.length}{" "}
            {friend.groups.length === 1 ? "group" : "groups"}
          </p>
        </div>
      </div>

      <div className="friend-totals">
        {friend.totalsByCurrency.map((total) => (
          <p key={total.currency} className={balanceClass(total.amount)}>
            Overall {balanceLabel(total.amount, total.currency)}
            {friend.totalsByCurrency.length > 1 && ` (${total.currency})`}
          </p>
        ))}
      </div>

      <ul className="friend-groups">
        {friend.groups.map((entry) => (
          <li key={entry.groupId}>
            <Link to={`/groups/${entry.groupId}`}>{entry.groupName}</Link>
            <span className={balanceClass(entry.balance)}>
              {balanceLabel(entry.balance, entry.baseCurrency)}
            </span>
          </li>
        ))}
      </ul>
    </article>
  );
}

export default function Friends() {
  const [data, setData] = useState<FriendsData | null>(null);

  useEffect(() => {
    loadFriends().then(setData);
  }, []);

  if (!data) {
    return (
      <section className="section">
        <h1>Friends</h1>
        <p className="muted">Loading your friends...</p>
      </section>
    );
  }

  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h1>Friends</h1>
          <p className="muted">
            {data.fromApi
              ? "Everyone across your groups, with their net position in each one. You are first, then the biggest balances."
              : "Showing demo friends. Start the backend and run seed_demo for live data."}
          </p>
        </div>
        <div className="head-actions">
          <Link to="/activity" className="button button-ghost">
            Activity
          </Link>
          <Link to="/balances" className="button">
            Balances &amp; settle up
          </Link>
        </div>
      </div>

      {data.friends.length === 0 ? (
        <div className="activity-card">
          <div className="activity-empty">
            <p className="activity-title">No people yet.</p>
            <p className="muted">
              Create a group and add member names, and everyone will show up
              here with their balances.
            </p>
            <Link to="/groups" className="button button-ghost">
              Go to groups
            </Link>
          </div>
        </div>
      ) : (
        <>
          <p className="muted activity-count">
            {data.friends.length}{" "}
            {data.friends.length === 1 ? "person" : "people"} across{" "}
            {data.groupCount} {data.groupCount === 1 ? "group" : "groups"}.
            The same name in different groups counts as the same friend.
          </p>
          <div className="friends-grid">
            {data.friends.map((friend) => (
              <FriendCard key={friend.name} friend={friend} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
