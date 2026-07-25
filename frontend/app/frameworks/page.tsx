import Link from "next/link";
import { getFrameworks } from "@/lib/api";

export default async function FrameworkLibraryPage() {
  const frameworks = await getFrameworks();
  return (
    <>
      <div className="topbar">
        <div>
          <div className="eyebrow">Reusable decision methodologies</div>
          <h1>Framework Library</h1>
          <p className="subtle">Choose the minimum research standard for a disciplined capital decision.</p>
        </div>
      </div>
      {!frameworks.length ? (
        <section className="card workspace-error">
          <h2>No frameworks are available.</h2>
          <p className="subtle">Active decision methodologies will appear here.</p>
        </section>
      ) : (
        <div className="framework-library-grid">
          {frameworks.map((framework) => (
            <article className="card framework-library-card" key={framework.id}>
              <div className="section-head">
                <span className="badge">{framework.status}</span>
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
