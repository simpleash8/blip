import Link from "next/link";

const items = [
  ["overview", "Overview", ""],
  ["framework", "Framework", "/framework"],
  ["market", "Market", "/market"],
  ["areas", "Areas", null],
  ["sites", "Sites", null],
  ["financial", "Financial", null],
  ["assertions", "Assertions", "/assertions"],
  ["decision", "Decision", null]
] as const;

export default function DecisionNavigation({ decisionId, current }: { decisionId: number; current: string }) {
  return (
    <nav className="decision-navigation" aria-label="Decision sections">
      {items.map(([key, label, suffix]) => suffix === null ? (
        <span key={key} className="decision-nav-item disabled" aria-disabled="true" title="Not yet available">{label}<small>Not yet available</small></span>
      ) : (
        <Link key={key} className={`decision-nav-item ${current === key ? "active" : ""}`} aria-current={current === key ? "page" : undefined} href={`/decisions/${decisionId}${suffix}`}>{label}</Link>
      ))}
    </nav>
  );
}
