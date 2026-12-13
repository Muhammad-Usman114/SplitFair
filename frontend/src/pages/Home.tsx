import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { formatMoney, loadDashboard, type DashboardData } from "../api";
import GroupCard from "../components/GroupCard";

const features = [
  {
    title: "Any currency, one clear total",
    text: "Paid in dollars on a trip? Add the expense in USD and SplitFair shows the converted amount in your group currency, with the original noted.",
  },
  {
    title: "Balances that add up",
    text: "Every expense is split between the members who share it, so the group always knows who is owed and who owes, down to the rupee.",
  },
  {
    title: "Settle up without the awkward maths",
    text: "Record a payment back and both balances update straight away. No spreadsheets, no guessing, no forgotten shares.",
  },
];

const steps = [
  "Make a group for the trip, the flat or the office lunch.",
  "Add each expense with who paid and in which currency.",
  "Check the balances and settle up when you are ready.",
];

export default function Home() {
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    loadDashboard().then(setData);
  }, []);

  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow">Group expenses, sorted fairly</p>
          <h1>Split the bill. Keep the friendship.</h1>
          <p className="hero-sub">
            SplitFair tracks who paid for what in your group, converts any
            currency into your group currency, and works out exactly who owes
            whom.
          </p>
          <div className="hero-actions">
            <Link to="/dashboard" className="button">
              See the dashboard
            </Link>
            <a href="#how-it-works" className="button button-ghost">
              How it works
            </a>
          </div>
          <p className="hero-note">
            Demo example: chairlift tickets paid as{" "}
            <strong>{formatMoney("40.00", "USD")}</strong> show in the Murree
            Trip group as <strong>{formatMoney("11120.00")}</strong>.
          </p>
        </div>
        <div className="hero-panel" aria-label="Example group balances">
          <h2>Murree Trip</h2>
          <p className="muted">Usman, Ahmed, Bilal, Sara - base currency PKR</p>
          <ul className="balance-list">
            <li>
              <span>Usman</span>
              <span className="owed">is owed {formatMoney(12095)}</span>
            </li>
            <li>
              <span>Ahmed</span>
              <span className="owe">owes {formatMoney(2805)}</span>
            </li>
            <li>
              <span>Bilal</span>
              <span className="owe">owes {formatMoney(2185)}</span>
            </li>
            <li>
              <span>Sara</span>
              <span className="owe">owes {formatMoney(7105)}</span>
            </li>
          </ul>
          <p className="panel-note">
            Hotel, petrol, dinner and chairlift tickets, all split four ways.
          </p>
        </div>
      </section>

      <section className="section">
        <h2>Why SplitFair</h2>
        <div className="feature-grid">
          {features.map((feature) => (
            <article key={feature.title} className="feature-card">
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="section" id="how-it-works">
        <h2>How it works</h2>
        <ol className="steps">
          {steps.map((step, index) => (
            <li key={step}>
              <span className="step-number">{index + 1}</span>
              <p>{step}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Demo groups</h2>
          <Link to="/dashboard" className="text-link">
            Open the dashboard
          </Link>
        </div>
        {data ? (
          <div className="group-grid">
            {data.groups.map((group) => (
              <GroupCard key={group.id} group={group} />
            ))}
          </div>
        ) : (
          <p className="muted">Loading groups...</p>
        )}
      </section>
    </>
  );
}
