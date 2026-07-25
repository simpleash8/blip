"use client";

import { FormEvent, useState } from "react";
import {
  Assertion,
  AssertionCategory,
  BurdenOfProof,
  Importance,
  acceptAssertion,
  rejectAssertion,
  updateAssertion
} from "@/lib/api";
import ConfirmationDialog from "@/components/confirmation-dialog";
import { EmptyState, InlineAlert, StatusBadge } from "@/components/ui";

const categories: AssertionCategory[] = ["MARKET", "AREA", "SITE", "FINANCIAL", "RISK", "GENERAL"];
const importances: Importance[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const burdens: BurdenOfProof[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

function label(value: string) {
  return value.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function AssertionInbox({
  initialSuggestions
}: {
  initialSuggestions: Assertion[];
}) {
  const [suggestions, setSuggestions] = useState(initialSuggestions);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState<number | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [success, setSuccess] = useState("");

  async function run(id: number, action: () => Promise<void>) {
    setSavingId(id);
    setError("");
    setSuccess("");
    try {
      await action();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The suggestion could not be updated.");
    } finally {
      setSavingId(null);
    }
  }

  function saveEdit(event: FormEvent<HTMLFormElement>, assertion: Assertion) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    run(assertion.id, async () => {
      const updated = await updateAssertion(assertion.id, {
        statement: String(form.get("statement") ?? ""),
        reason: String(form.get("reason") ?? "") || null,
        category: form.get("category") as AssertionCategory,
        importance: form.get("importance") as Importance,
        burden_of_proof: form.get("burden_of_proof") as BurdenOfProof
      });
      setSuggestions((current) => current.map((item) => item.id === updated.id ? updated : item));
      setEditingId(null);
      setSuccess("Suggestion changes saved.");
    });
  }

  function accept(id: number) {
    run(id, async () => {
      await acceptAssertion(id);
      setSuggestions((current) => current.filter((item) => item.id !== id));
      setSuccess("Suggestion accepted and moved into active Assertions.");
    });
  }

  function reject(id: number) {
    run(id, async () => {
      await rejectAssertion(id);
      setSuggestions((current) => current.filter((item) => item.id !== id));
      setRejectingId(null);
      setSuccess("Suggestion rejected. The record was preserved outside the inbox.");
    });
  }

  return (
    <section className="inbox-shell">
      {error && <div className="form-error" role="alert">{error}</div>}
      {success && <InlineAlert type="success">{success}</InlineAlert>}
      {!suggestions.length ? (
        <EmptyState title="No new BLIP suggestions are waiting for review." explanation="Accepted suggestions appear in active Assertions; rejected suggestions remain preserved outside the inbox." />
      ) : (
        <div className="inbox-list">
          {suggestions.map((assertion) => (
            <article className="card suggestion-card" key={assertion.id}>
              <div className="suggestion-head">
                <div className="assertion-meta">
                  <StatusBadge value="BLIP" kind="origin" />
                  <StatusBadge value="PROPOSED" />
                  <span>{label(assertion.category)}</span>
                  <span>{label(assertion.importance)} importance</span>
                  <span>{label(assertion.burden_of_proof)} burden of proof</span>
                </div>
              </div>

              {editingId === assertion.id ? (
                <form className="evidence-form inbox-edit-form" onSubmit={(event) => saveEdit(event, assertion)}>
                  <label className="field full">
                    <span>Assertion statement</span>
                    <textarea name="statement" defaultValue={assertion.statement} required />
                  </label>
                  <label className="field full">
                    <span>Why BLIP suggested this</span>
                    <textarea name="reason" defaultValue={assertion.reason ?? ""} />
                  </label>
                  <label className="field"><span>Category</span><select name="category" defaultValue={assertion.category}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
                  <label className="field"><span>Importance</span><select name="importance" defaultValue={assertion.importance}>{importances.map((item) => <option key={item}>{item}</option>)}</select></label>
                  <label className="field"><span>Burden of proof</span><select name="burden_of_proof" defaultValue={assertion.burden_of_proof}>{burdens.map((item) => <option key={item}>{item}</option>)}</select></label>
                  <div className="field form-actions">
                    <button className="button" disabled={savingId === assertion.id}>Save changes</button>
                    <button className="text-button" type="button" onClick={() => setEditingId(null)}>Cancel</button>
                  </div>
                </form>
              ) : (
                <>
                  <h2>{assertion.statement}</h2>
                  <p className="suggestion-reason">{assertion.reason}</p>
                  <div className="suggestion-actions">
                    <button className="button button-blue" disabled={savingId === assertion.id} onClick={() => accept(assertion.id)}>Accept</button>
                    <button className="button secondary-button" disabled={savingId === assertion.id} onClick={() => setEditingId(assertion.id)}>Edit</button>
                    <button className="text-button danger-text" disabled={savingId === assertion.id} onClick={() => setRejectingId(assertion.id)}>Reject</button>
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      )}
      <ConfirmationDialog
        open={rejectingId !== null}
        title="Reject this BLIP suggestion?"
        description="The suggestion will leave the inbox but remain preserved as a rejected assertion. It will not affect active research."
        confirmLabel="Reject Suggestion"
        destructive
        busy={savingId === rejectingId}
        onCancel={() => setRejectingId(null)}
        onConfirm={() => { if (rejectingId !== null) reject(rejectingId); }}
      />
    </section>
  );
}
