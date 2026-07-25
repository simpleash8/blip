import Link from "next/link";
import { getFrameworks } from "@/lib/api";
import { EmptyState, PageHeader, StatusBadge } from "@/components/ui";

export default async function FrameworkLibraryPage() {
  const frameworks = await getFrameworks();
  return (
    <>
      <PageHeader eyebrow="Which methodology should guide this decision?" title="Framework Library" subtitle="Reusable research standards define what a disciplined decision-maker must investigate before committing capital." />
      {!frameworks.length ? (
        <EmptyState title="No frameworks are available." explanation="Active decision methodologies will appear here when they are ready for use." />
      ) : (
        <div className="framework-library-grid">
          {frameworks.map((framework) => (
            <article className="card framework-library-card" key={framework.id}>
              <div className="section-head">
                <StatusBadge value={framework.status} kind="framework" />
                <span className="subtle">v{framework.version}</span>
              </div>
              <h2>{framework.name}</h2>
              <p>{framework.description}</p>
              <div className="framework-facts">
                <span><strong>{framework.domain_count}</strong> domains</span>
                <span><strong>{framework.assertion_count}</strong> assertions</span>
                <span>{framework.decision_type}</span>
                <span>{framework.concept_type}</span>
              </div>
              <Link className="button button-blue" href={`/frameworks/${framework.id}`}>
                View Framework
              </Link>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
