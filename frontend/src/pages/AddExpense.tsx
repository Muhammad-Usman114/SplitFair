import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import {
  CATEGORIES,
  convertAmount,
  createExpense,
  CURRENCIES,
  formatMoney,
  loadGroupDetail,
  loadGroups,
} from "../api";
import type { Group } from "../types";

function today(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export default function AddExpense() {
  const { id } = useParams();
  const navigate = useNavigate();
  const fixedGroupId = id ? Number(id) : null;

  const [groups, setGroups] = useState<Group[] | null>(null);
  const [fromApi, setFromApi] = useState(true);
  const [groupId, setGroupId] = useState<number | null>(fixedGroupId);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("PKR");
  const [paidBy, setPaidBy] = useState<number | null>(null);
  const [category, setCategory] = useState("food");
  const [date, setDate] = useState(today());
  const [note, setNote] = useState("");
  const [splitIds, setSplitIds] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (fixedGroupId !== null) {
        if (!Number.isInteger(fixedGroupId) || fixedGroupId <= 0) {
          if (!cancelled) setGroups([]);
          return;
        }
        const detail = await loadGroupDetail(fixedGroupId);
        if (cancelled) return;
        if (!detail) {
          setGroups([]);
          return;
        }
        setGroups([detail.group]);
        setFromApi(detail.fromApi);
        setGroupId(detail.group.id);
        return;
      }
      const data = await loadGroups();
      if (cancelled) return;
      setGroups(data.groups);
      setFromApi(data.fromApi);
      setGroupId(data.groups[0]?.id ?? null);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [fixedGroupId]);

  const group = useMemo(
    () => groups?.find((item) => item.id === groupId) ?? null,
    [groups, groupId],
  );

  // When the group changes, reset the fields that depend on its members
  // and base currency: payer, expense currency and split selection.
  useEffect(() => {
    if (!group) return;
    const preferred =
      group.members.find((member) => member.display_name === "Usman") ??
      group.members[0];
    setPaidBy(preferred?.id ?? null);
    setCurrency(group.base_currency);
    setSplitIds(group.members.map((member) => member.id));
    // Only reset when a different group is chosen, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group?.id]);

  const amountValue = Number(amount);
  const converted =
    group && amountValue > 0
      ? convertAmount(amountValue, currency, group.base_currency)
      : 0;
  const share = splitIds.length > 0 ? converted / splitIds.length : 0;

  function toggleSplit(memberId: number) {
    setSplitIds((current) =>
      current.includes(memberId)
        ? current.filter((item) => item !== memberId)
        : [...current, memberId],
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");

    if (!group) {
      setError("Choose a group first.");
      return;
    }
    if (!title.trim()) {
      setError("Give the expense a title first.");
      return;
    }
    if (!amountValue || amountValue <= 0) {
      setError("Enter an amount bigger than zero.");
      return;
    }
    if (paidBy === null) {
      setError("Choose who paid.");
      return;
    }
    if (!date) {
      setError("Choose the date of the expense.");
      return;
    }
    if (splitIds.length === 0) {
      setError("Select at least one member who shares this expense.");
      return;
    }

    setSaving(true);
    try {
      const expense = await createExpense({
        group: group.id,
        paid_by: paidBy,
        title: title.trim(),
        category,
        amount: amountValue.toFixed(2),
        currency,
        date,
        note: note.trim(),
        split_member_ids: splitIds,
      });
      navigate(`/groups/${group.id}`, {
        state: {
          notice:
            `Expense "${expense.title}" saved in ${group.name}: ` +
            `${formatMoney(expense.converted_amount, expense.base_currency)} ` +
            `split between ${splitIds.length} ` +
            `${splitIds.length === 1 ? "member" : "members"}.`,
        },
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. The expense was not saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (groups === null) {
    return (
      <section className="section">
        <h1>Add expense</h1>
        <p className="muted">Loading groups...</p>
      </section>
    );
  }

  if (!group) {
    return (
      <section className="section">
        <h1>Add expense</h1>
        <p className="muted">
          No group found. Create a group first, then add an expense to it.
        </p>
        <Link to="/groups" className="button">
          See all groups
        </Link>
      </section>
    );
  }

  return (
    <section className="section">
      <p>
        <Link to={`/groups/${group.id}`} className="text-link">
          ← {group.name}
        </Link>
      </p>
      <div className="section-head">
        <div>
          <h1>Add expense</h1>
          <p className="muted">
            {fromApi
              ? `Adding to ${group.name}. Balances are kept in ${group.base_currency}.`
              : "Showing demo data. Start the backend and run seed_demo, otherwise the expense cannot be saved."}
          </p>
        </div>
        <span className="currency-chip">
          Base currency {group.base_currency}
        </span>
      </div>

      <form className="form-card" onSubmit={handleSubmit}>
        {fixedGroupId === null && (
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
        )}

        <label>
          Title
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Dinner at Mall Road"
            maxLength={160}
          />
        </label>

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
              placeholder="e.g. 6200"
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

        <div className="form-row">
          <label>
            Paid by
            <select
              value={paidBy ?? ""}
              onChange={(event) => setPaidBy(Number(event.target.value))}
            >
              {group.members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.display_name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Category
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              {CATEGORIES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="form-row">
          <label>
            Date
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </label>
          <label>
            Note <span className="muted">(optional)</span>
            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="e.g. Split only between the three of us"
              maxLength={255}
            />
          </label>
        </div>

        <fieldset className="split-box">
          <legend>Split between</legend>
          <p className="field-hint">
            Tick everyone who shares this expense. Each selected member gets
            an equal share
            {amountValue > 0
              ? ` of ${formatMoney(share, group.base_currency)}`
              : ""}
            .
          </p>
          <div className="split-actions">
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={() =>
                setSplitIds(group.members.map((member) => member.id))
              }
            >
              Select all
            </button>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={() => setSplitIds([])}
            >
              Clear
            </button>
          </div>
          <ul className="split-list">
            {group.members.map((member) => {
              const selected = splitIds.includes(member.id);
              return (
                <li key={member.id}>
                  <label className="split-member">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleSplit(member.id)}
                    />
                    <span>{member.display_name}</span>
                  </label>
                  <span className={selected ? "owed" : "muted"}>
                    {selected && amountValue > 0
                      ? formatMoney(share, group.base_currency)
                      : selected
                        ? "shares equally"
                        : "not sharing"}
                  </span>
                </li>
              );
            })}
          </ul>
          {splitIds.length === 0 && (
            <p className="notice notice-error">
              Select at least one member who shares this expense.
            </p>
          )}
        </fieldset>

        {error && <p className="notice notice-error">{error}</p>}

        <button type="submit" className="button" disabled={saving}>
          {saving ? "Saving..." : "Save expense"}
        </button>
      </form>
    </section>
  );
}
