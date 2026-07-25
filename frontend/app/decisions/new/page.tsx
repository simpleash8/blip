"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createDecision } from "@/lib/api";

export default function NewDecisionPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);

    const form = new FormData(event.currentTarget);

    try {
      const decision = await createDecision({
        title: String(form.get("title") ?? ""),
        code: String(form.get("code") ?? ""),
        question: String(form.get("question") ?? ""),
        concept: String(form.get("concept") ?? ""),
        target_market: String(form.get("target_market") ?? "")
      });
      router.push(`/decisions/${decision.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create decision.");
      setSaving(false);
    }
  }

  return (
    <>
      <Link className="subtle" href="/">← Dashboard</Link>
      <div className="eyebrow" style={{ marginTop: 22 }}>Opportunity intake</div>
      <h1>Create a decision</h1>
      <div className="subtle">
        Start with the decision question. Refine the supporting detail later.
      </div>

      <form className="card form-card" onSubmit={submit}>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="title">Decision title</label>
            <input
              id="title"
              name="title"
              required
              placeholder="Boy'N'Cow Bangkok Market Entry"
            />
          </div>

          <div className="field">
            <label htmlFor="code">Decision code</label>
            <input id="code" name="code" required placeholder="BNC-BKK-001" />
          </div>

          <div className="field">
            <label htmlFor="concept">Concept</label>
            <input id="concept" name="concept" placeholder="Boy'N'Cow" />
          </div>

          <div className="field full">
            <label htmlFor="target_market">Target market</label>
            <input
              id="target_market"
              name="target_market"
              placeholder="Bangkok, Thailand"
            />
          </div>

          <div className="field full">
            <label htmlFor="question">Decision question</label>
            <textarea
              id="question"
              name="question"
              required
              placeholder="Should Boy'N'Cow enter Bangkok, and which area offers the strongest commercial fit?"
            />
          </div>
        </div>

        {error && <div className="error">{error}</div>}

        <div style={{ marginTop: 20 }}>
          <button className="button" disabled={saving}>
            {saving ? "Creating…" : "Create decision"}
          </button>
        </div>
      </form>
    </>
  );
}
