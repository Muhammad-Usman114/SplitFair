import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { createGroup, CURRENCIES, loadGroups, type GroupsData } from "../api";
import GroupCard from "../components/GroupCard";

export default function Groups() {
  const [data, setData] = useState<GroupsData | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [baseCurrency, setBaseCurrency] = useState("PKR");
  const [memberNames, setMemberNames] = useState("Usman, ");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    loadGroups().then(setData);
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const members = memberNames
      .split(",")
      .map((member) => member.trim())
      .filter(Boolean);
    if (!name.trim()) {
      setError("Give the group a name first.");
      return;
    }
    if (members.length === 0) {
      setError("Add at least one member name, separated by commas.");
      return;
    }

    setSaving(true);
    try {
      const group = await createGroup({
        name: name.trim(),
        description: description.trim(),
        base_currency: baseCurrency,
        member_names: members,
      });
      setData((current) =>
        current
          ? { groups: [group, ...current.groups], fromApi: true }
          : { groups: [group], fromApi: true },
      );
      setSuccess(
        `Group "${group.name}" created with ${group.member_count} members. ` +
          "Open it from the list below.",
      );
      setName("");
      setDescription("");
      setBaseCurrency("PKR");
      setMemberNames("Usman, ");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. The group was not saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (!data) {
    return (
      <section className="section">
        <h1>Groups</h1>
        <p className="muted">Loading your groups...</p>
      </section>
    );
  }

  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h1>Groups</h1>
          <p className="muted">
            {data.fromApi
              ? "Live data from the Django API. Click a group to see its balances and expenses."
              : "Showing demo data. Start the backend and run seed_demo for live data, and to save new groups."}
          </p>
        </div>
        <Link to="/dashboard" className="button button-ghost button-small">
          Back to dashboard
        </Link>
      </div>

      <div className="group-grid">
        {data.groups.map((group) => (
          <GroupCard key={group.id} group={group} />
        ))}
      </div>

      <h2 className="form-heading">Create a new group</h2>
      <form className="form-card" onSubmit={handleSubmit}>
        <label>
          Group name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Hunza Trip"
            maxLength={120}
          />
        </label>
        <label>
          Description <span className="muted">(optional)</span>
          <input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="e.g. Northern areas with friends"
            maxLength={255}
          />
        </label>
        <label>
          Base currency
          <select
            value={baseCurrency}
            onChange={(event) => setBaseCurrency(event.target.value)}
          >
            {CURRENCIES.map((currency) => (
              <option key={currency.code} value={currency.code}>
                {currency.label}
              </option>
            ))}
          </select>
          <span className="field-hint">
            Balances are shown in this currency. Expenses can still be added
            in any currency.
          </span>
        </label>
        <label>
          Members
          <input
            value={memberNames}
            onChange={(event) => setMemberNames(event.target.value)}
            placeholder="Usman, Ahmed, Bilal"
          />
          <span className="field-hint">
            Names separated by commas. Include yourself.
          </span>
        </label>

        {error && (
          <p className="notice notice-error" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="notice notice-success" role="status">
            {success}
          </p>
        )}

        <button type="submit" className="button" disabled={saving}>
          {saving ? "Creating..." : "Create group"}
        </button>
      </form>
    </section>
  );
}
