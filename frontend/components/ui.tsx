import Link from "next/link";
import { ReactNode } from "react";
import { Assertion } from "@/lib/api";

export function humanize(value: string) {
  return value.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function PageHeader({
  eyebrow, title, subtitle, backHref, backLabel = "Back", status, primaryAction, secondaryAction
}: {
  eyebrow?: string; title: string; subtitle?: ReactNode; backHref?: string; backLabel?: string;
  status?: ReactNode; primaryAction?: ReactNode; secondaryAction?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="page-header-copy">
        {backHref && <Link className="back-link" href={backHref}>← {backLabel}</Link>}
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {subtitle && <div className="page-subtitle">{subtitle}</div>}
      </div>
      {(status || primaryAction || secondaryAction) && (
        <div className="page-header-actions">{status}{secondaryAction}{primaryAction}</div>
      )}
    </header>
  );
}

export function SectionHeader({
  label, title, description, action
}: { label?: string; title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="section-header">
      <div>{label && <div className="eyebrow">{label}</div>}<h2>{title}</h2>{description && <div className="section-description">{description}</div>}</div>
      {action && <div className="section-action">{action}</div>}
    </div>
  );
}

type Semantic = "neutral" | "primary" | "positive" | "warning" | "contradiction" | "suggestion" | "framework";

export function ProgressBar({
  value, label, completed, total, semantic = "primary", compact = false
}: {
  value: number | null; label: string; completed?: number; total?: number;
  semantic?: Semantic; compact?: boolean;
}) {
  const clamped = value === null ? 0 : Math.min(100, Math.max(0, value));
  const accessible = value === null
    ? `${label}: no data available`
    : `${label}: ${value} percent${completed !== undefined && total !== undefined ? `, ${completed} of ${total} complete` : ""}`;
  return (
    <div className={`progress-component semantic-${semantic} ${compact ? "compact" : ""}`}>
      <div className="progress-label"><span>{label}</span><strong>{value === null ? "No data" : `${value}%`}</strong></div>
      <div className="progress-track" role="progressbar" aria-label={accessible} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value === null ? undefined : clamped}>
        <span style={{ width: `${clamped}%` }} />
      </div>
      {completed !== undefined && total !== undefined && <div className="progress-count">{completed} of {total} complete</div>}
    </div>
  );
}

export function MetricCard({
  label, value, description, progress, explanation, semantic = "neutral", count
}: {
  label: string; value: ReactNode | null; description: string; progress?: number | null;
  explanation?: string; semantic?: Semantic; count?: string;
}) {
  return (
    <article className={`metric-card semantic-${semantic}`}>
      <div className="metric-card-head"><span>{label}</span>{count && <small>{count}</small>}</div>
      <div className={`metric-card-value ${value === null ? "empty" : ""}`}>{value ?? "No data"}</div>
      <p>{description}</p>
      {progress !== undefined && <ProgressBar value={progress} label={label} semantic={semantic} compact />}
      {explanation && <details className="metric-explanation"><summary>How this is calculated</summary><p>{explanation}</p></details>}
    </article>
  );
}

export function StatusBadge({
  value, kind = "status"
}: {
  value: string; kind?: "status" | "origin" | "importance" | "burden" | "applicability" | "position" | "quality" | "framework";
}) {
  return <span className={`status-badge badge-${kind} value-${value.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>{humanize(value)}</span>;
}

export function EmptyState({
  title, explanation, primaryAction, secondaryAction, compact = false
}: {
  title: string; explanation: string; primaryAction?: ReactNode; secondaryAction?: ReactNode; compact?: boolean;
}) {
  return (
    <div className={`empty-state ${compact ? "compact" : ""}`}>
      <div className="empty-marker" aria-hidden="true">○</div>
      <strong>{title}</strong><p>{explanation}</p>
      {(primaryAction || secondaryAction) && <div className="empty-actions">{primaryAction}{secondaryAction}</div>}
    </div>
  );
}

export function InlineAlert({
  type = "information", title, children
}: { type?: "information" | "warning" | "error" | "success"; title?: string; children: ReactNode }) {
  return <div className={`inline-alert alert-${type}`} role={type === "error" ? "alert" : "status"}><span aria-hidden="true">{type === "success" ? "✓" : type === "error" ? "!" : "i"}</span><div>{title && <strong>{title}</strong>}<div>{children}</div></div></div>;
}

export function LoadingState({ label = "Loading BLIP…" }: { label?: string }) {
  return <div className="loading-state" role="status" aria-live="polite"><span className="skeleton-line wide" /><span className="skeleton-line" /><div className="skeleton-grid"><span /><span /><span /></div><span className="sr-only">{label}</span></div>;
}

export function ErrorState({
  title, message, backHref, backLabel = "Go back"
}: { title: string; message: string; backHref?: string; backLabel?: string }) {
  return <section className="card error-state" role="alert"><span className="error-mark">!</span><div><h1>{title}</h1><p>{message}</p>{backHref && <Link className="button button-secondary" href={backHref}>{backLabel}</Link>}</div></section>;
}

export function ActionRow({ children }: { children: ReactNode }) {
  return <div className="action-row">{children}</div>;
}

export function researchHealth(assertion: Assertion) {
  if (assertion.applicability === "NOT_APPLICABLE") return "Not Applicable";
  if (assertion.applicability === "ARCHIVED") return "Archived";
  if (assertion.status === "DISPUTED") return "Contradicted";
  if (assertion.status === "SUPPORTED" || assertion.status === "RESOLVED") return "Supported";
  if (!assertion.evidence.length) return "Needs Evidence";
  return "Evidence Collected";
}

export function AssertionCard({
  assertion, href, selected = false, compact = false, onSelect
}: {
  assertion: Assertion; href?: string; selected?: boolean; compact?: boolean; onSelect?: () => void;
}) {
  const supports = assertion.evidence.filter((item) => item.position === "SUPPORTS").length;
  const contradicts = assertion.evidence.filter((item) => item.position === "CONTRADICTS").length;
  const content = (
    <>
      <div className="assertion-card-top">
        <StatusBadge value={assertion.status} />
        <span className={`health-label health-${researchHealth(assertion).toLowerCase().replace(/ /g, "-")}`}>{researchHealth(assertion)}</span>
      </div>
      <strong className="assertion-statement">{assertion.statement}</strong>
      <div className="assertion-badges">
        <StatusBadge value={assertion.origin} kind="origin" />
        <StatusBadge value={assertion.importance} kind="importance" />
        <StatusBadge value={assertion.burden_of_proof} kind="burden" />
        {assertion.origin === "FRAMEWORK" && <StatusBadge value={assertion.applicability} kind="applicability" />}
      </div>
      {!compact && <div className="assertion-context"><span>{assertion.framework_domain ?? humanize(assertion.category)}</span><span>{assertion.confidence}% confidence</span><span>{assertion.evidence.length} evidence</span><span>{supports} supporting</span><span>{contradicts} contradicting</span></div>}
    </>
  );
  const className = `assertion-card-system ${compact ? "compact" : ""} ${selected ? "selected" : ""}`;
  if (href) return <Link className={className} href={href}>{content}</Link>;
  return <button type="button" className={className} aria-pressed={selected} onClick={onSelect}>{content}</button>;
}

export function DomainProgressCard({
  name, value, completed, total, attention, href
}: { name: string; value: number | null; completed: number; total: number; attention?: string; href?: string }) {
  return (
    <article className="domain-progress-card">
      <ProgressBar value={value} label={name} completed={completed} total={total} semantic="framework" compact />
      {attention && <p><strong>Needs attention:</strong> {attention}</p>}
      {href && <Link className="text-button" href={href}>Review Domain</Link>}
    </article>
  );
}
