import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiError, getFramework } from "@/lib/api";

export default async function FrameworkDetailPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const frameworkId = Number(id);
  if (!Number.isInteger(frameworkId) || frameworkId <= 0) notFound();
  try {
    const framework = await getFramework(frameworkId);
    return (
      <>
        <Link className="subtle" href="/frameworks">← Framework Library</Link>
        <div className="decision-head">
          <div>
            <div className="eyebrow">Decision methodology · v{framework.version}</div>
            <h1>{framework.name}</h1>
            <p>{framework.description}</p>
          </div>
          <span className="badge">{framework.status}</span>
        </div>
        <section className="card framework-template-card">
          <div className="eyebrow">Thesis template</div>
          <p className="thesis-statement">{framework.thesis_template}</p>
          <p className="subtle">A starting proposition to edit and test, not a factual conclusion.</p>
        </section>
        <div className="framework-detail-meta">
          <span><strong>Decision type:</strong> {framework.decision_type}</span>
          <span><strong>Concept type:</strong> {framework.concept_type}</span>
        </div>
        <div className="framework-domain-list">
          {framework.domains.map((domain) => (
            <section className="card framework-domain-card" key={domain.id}>
              <div className="section-head">
                <div>
                  <div className="eyebrow">{domain.code}</div>
                  <h2>{domain.name}</h2>
                  <p className="subtle">{domain.description}</p>
                </div>
                <span className="badge">{domain.assertions.length} assertions</span>
              </div>
              <div className="framework-definition-list">
                {domain.assertions.map((assertion) => (
                  <article key={assertion.id}>
                    <strong>{assertion.statement_template}</strong>
                    <p className="subtle">{assertion.rationale}</p>
                    <div className="assertion-meta">
                      <span className="badge">{assertion.required ? "Required" : "Optional"}</span>
                      <span>{assertion.default_importance} importance</span>
                      <span>{assertion.default_burden_of_proof} burden</span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      </>
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return <section className="card workspace-error"><h1>Framework unavailable</h1><p>{error instanceof Error ? error.message : "Please try again."}</p></section>;
  }
}
