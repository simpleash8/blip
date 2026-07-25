import Link from "next/link";

export default function DecisionNotFound() {
  return (
    <section className="card workspace-error">
      <div className="eyebrow">Decision not found</div>
      <h1>This decision workspace does not exist.</h1>
      <p className="subtle">
        The decision may have been removed, or the link may be incorrect.
      </p>
      <Link className="button" href="/">Return to dashboard</Link>
    </section>
  );
}
