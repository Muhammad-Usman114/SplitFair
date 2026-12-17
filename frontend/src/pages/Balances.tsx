import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import {
  convertAmount,
  createSettlement,
  CURRENCIES,
  formatMoney,
  loadGroups,
  settleUpSuggestions,
  type SettleUpSuggestion,
} from "../api";
import type { Group } from "../types";

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function balanceText(balance: number, currency: string): string {
  if (Math.abs(balance) < 0.005) return "Settled up";
  return balance > 0
    ? `is owed ${formatMoney(balance, currency)}`
    : `owes ${formatMoney(Math.abs(balance), currency)}`;
}

export default function Balances() {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [fromApi, setFromApi] = useState(true);
  const [groupId, setGroupId] = useState<number | null>(null);
  const [fromMember, setFromMember] = useState<number | null>(null);
  const [toMember, setToMember] = useState<number | null>(null);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("PKR");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  async function refresh() {
    const data = await loadGroups();
    setGroups(data.groups);
    setFromApi(data.fromApi);
    return data.groups;
  }

  useEffect(() => {
    refresh().then((loaded) => setGroupId((current) => current ?? loaded[0]?.id ?? null));
  }, []);

  const group = useMemo(
    () => groups?.find((item) => item.id === groupId) ?? null,
    [groups, groupId],
  );

  // When the form group changes, reset member picks and currency to that
  // group's members and base currency.
  useEffect(() => {
    if (!group) return;
    setFromMember(group.members[0]?.id ?? null);
    setToMember(group.members[1]?.id ?? group.members[0]?.id ?? null);
    setCurrency(group.base_currency);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group?.id]);

  const amountValue = Number(amount);
  const converted =
    group && amountValue > 0
      ? convertAmount(amountValue, currency, group.base_currency)
      : 0;

  function prefill(groupItem: Group, suggestion: SettleUpSuggestion) {
    setError("");
    setNotice("");
    setGroupId(groupItem.id);
    // Set after the group-change reset above has run.
    window.setTimeout(() => {
      setFromMember(suggestion.fromMember);
      setToMember(suggestion.toMember);
      setAmount(suggestion.amount.toFixed(2));
      setCurrency(groupItem.base_currency);
    }, 0);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!group) return setError("Choose a group first.");
    if (fromMember === null || toMember === null)
      return setError("Choose both members.");
    if (fromMember === toMember)
      return setError("The two members must be different people.");
    if (!amountValue || amountValue <= 0)
      return setError("Enter an amount bigger than zero.");

    setSaving(true);
    try {
      const settlement = await createSettlement({
        group: group.id,
        from_member: fromMember,
        to_member: toMember,
        amount: amountValue.toFixed(2),
        currency,
        note: note.trim(),
      });
      const base = settlement.base_currency ?? group.base_currency;
      setNotice(
        `Settlement saved in ${group.name}: ${settlement.from_member_name} paid ` +
          `${settlement.to_member_name} ${formatMoney(settlement.converted_amount, base)}` +
          (settlement.currency !== base
            ? ` (paid as ${formatMoney(settlement.amount, settlement.currency)})`
            : "") +
          ". Balances below are updated.",
      );
      setAmount("");
      setNote("");
      await refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. The settlement was not saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (groups === null) {
    return (
      <section className="section">
        <h1>Balances &amp; settle up</h1>
        <p className="muted">Loading balances...</p>
      </section>
    );
  }

  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h1>Balances &amp; settle up</h1>
          <p className="muted">
            {fromApi
              ? "Live data from the Django API. Amber means you owe, green means you are owed."
              : "Showing demo data. Start the backend and run seed_demo, otherwise a settlement cannot be saved."}
          </p>
        </div>
        <Link to="/add-expense" className="button">
          Add expense
        </Link>
      </div>

      {notice && <p className="notice notice-success detail-notice">{notice}</p>}

      {groups.map((groupItem) => {
        const suggestions = settleUpSuggestions(groupItem);
        return (
          <div key={groupItem.id}>
            <h2 className="form-heading">
              <Link to={`/groups/${groupItem.id}`} className="text-link">
                {groupItem.name}
              </Link>{" "}
              <span className="currency-chip">{groupItem.base_currency}</span>
            </h2>
            <div className="activity-card">
              <ul className="activity-list">
                {groupItem.balances.map((balance) => {
                  const value = Number(balance.balance);
                  return (
                    <li key={balance.member}>
                      <div className="balance-member">
                        <span className="avatar">{initials(balance.member_name)}</span>
                        <p className="activity-title">{balance.member_name}</p>
                      </div>
                      <p className={value > 0.005 ? "owed" : value < -0.005 ? "owe" : "muted"}>
                        {balanceText(value, groupItem.base_currency)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>

            <h3 className="settle-heading">Who pays whom</h3>
            {suggestions.length === 0 ? (
              <p className="muted">Everyone is settled up in this group.</p>
            ) : (
              <div className="activity-card">
                <ul className="activity-list">
                  {suggestions.map((suggestion, index) => {
                    const youPay = suggestion.fromName === "Usman";
                    const youReceive = suggestion.toName === "Usman";
                    return (
                      <li key={`${suggestion.fromMember}-${suggestion.toMember}-${index}`}>
                        <div>
                          <p className="activity-title">
                            {suggestion.fromName} pays {suggestion.toName}
                          </p>
                          <p className="muted">
                            {youPay
                              ? "You owe this"
                              : youReceive
                                ? "You are owed this"
                                : "Settle-up payment"}
                          </p>
                        </div>
                        <div className="activity-amount settle-actions">
                          <p className={youPay ? "owe" : youReceive ? "owed" : ""}>
                            {formatMoney(suggestion.amount, groupItem.base_currency)}
                          </p>
                          <button
                            type="button"
                            className="button button-ghost button-small"
                            onClick={() => prefill(groupItem, suggestion)}
                          >
                            Record this
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        );
      })}

      <h2 className="form-heading">Record a settlement</h2>
      {!group ? (
        <p className="muted">
          No group found. Create a group first, then record a settlement.
        </p>
      ) : (
        <form className="form-card" onSubmit={handleSubmit} ref={formRef}>
          <label>
            Group
            <select
              value={group.id}
              onChange={(event) => setGroupId(Number(event.target.value))}
            >
              {groups.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>

          <div className="form-row">
            <label>
              From (who paid back)
              <select
                value={fromMember ?? ""}
                onChange={(event) => setFromMember(Number(event.target.value))}
              >
                {group.members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.display_name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              To (who received)
              <select
                value={toMember ?? ""}
                onChange={(event) => setToMember(Number(event.target.value))}
              >
                {group.members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.display_name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {fromMember !== null && fromMember === toMember && (
            <p className="notice notice-error">
              The two members must be different people.
            </p>
          )}

          <div className="form-row">
            <label>
              Amount
              <input
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="e.g. 2000"
              />
            </label>
            <label>
              Currency
              <select
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
              >
                {CURRENCIES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {amountValue > 0 && currency !== group.base_currency && (
            <p className="notice notice-success">
              {formatMoney(amountValue, currency)} is about{" "}
              {formatMoney(converted, group.base_currency)} at the fixed demo
              rate. Balances will use the converted amount.
            </p>
          )}

          <label>
            Note <span className="muted">(optional)</span>
            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="e.g. Part of hotel share"
              maxLength={255}
            />
          </label>

          {error && <p className="notice notice-error">{error}</p>}

          <button type="submit" className="button" disabled={saving}>
            {saving ? "Saving..." : "Save settlement"}
          </button>
        </form>
      )}
    </section>
  );
}
