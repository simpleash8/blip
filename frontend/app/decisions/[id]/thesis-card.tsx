"use client";

import { FormEvent, useState } from "react";
import { Thesis, saveThesis } from "@/lib/api";

export default function ThesisCard({
  decisionId,
  initialThesis
}: {
  decisionId: number;
  initialThesis: Thesis | null;
}) {
  const [thesis, setThesis] = useState(initialThesis);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      const updated = await saveThesis(decisionId, {
        statement: String(form.get("statement") ?? ""),
        objective: String(form.get("objective") ?? "") || null
      });
      setThesis(updated);
      setEditing(false);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The thesis could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="card thesis-card">
      <div className="section-head">
        <div className="eyebrow">Decision Thesis</div>
        {!editing && (
          <button className="text-button" type="button" onClick={() => setEditing(true)}>
            {thesis ? "Edit Thesis" : "Add Thesis"}
          </button>
        )}
      </div>
      {editing ? (
        <form className="thesis-form" onSubmit={submit}>
          <label className="field">
            <span>Thesis statement</span>
            <textarea name="statement" required defaultValue={thesis?.statement ?? ""} placeholder="Define what this decision is trying to prove." />
          </label>
          <label className="field">
            <span>Objective (optional)</span>
            <input name="objective" defaultValue={thesis?.objective ?? ""} placeholder="What outcome should this thesis guide?" />
          </label>
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="form-actions">
            <button className="button button-blue" disabled={saving}>{saving ? "Saving…" : "Save Thesis"}</button>
            {thesis && <button className="text-button" type="button" onClick={() => setEditing(false)}>Cancel</button>}
          </div>
        </form>
      ) : thesis ? (
        <>
          <p className="thesis-statement">{thesis.statement}</p>
          {thesis.objective && <p className="thesis-objective"><strong>Objective:</strong> {thesis.objective}</p>}
        </>
      ) : (
        <div className="evidence-empty">
          <strong>No decision thesis has been recorded yet.</strong>
          <span>Add a thesis to define what this decision is trying to prove.</span>
        </div>
      )}
    </section>
  );
}
