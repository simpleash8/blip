import { notFound } from "next/navigation";
import { ApiError, getFramework } from "@/lib/api";
import { ErrorState, PageHeader, SectionHeader, StatusBadge } from "@/components/ui";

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
        <PageHeader eyebrow={`Framework definition · v${framework.version}`} title={framework.name} subtitle={framework.description} backHref="/frameworks" backLabel="Framework Library" status={<StatusBadge value={framework.status} kind="framework" />} />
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
              <SectionHeader label={domain.code} title={domain.name} description={domain.description} action={<StatusBadge value={`${domain.assertions.length} assertions`} kind="framework" />} />
              <div className="framework-definition-list">
                {domain.assertions.map((assertion) => (
                  <article key={assertion.id}>
                    <strong>{assertion.statement_template}</strong>
                    <p className="subtle">{assertion.rationale}</p>
                    <p className="framework-definition-note">This assertion will be instantiated as a matter to investigate when the framework is applied.</p>
                    <div className="assertion-meta">
                      <StatusBadge value={assertion.required ? "Required" : "Optional"} kind="framework" />
                      <StatusBadge value={assertion.default_importance} kind="importance" />
                      <StatusBadge value={assertion.default_burden_of_proof} kind="burden" />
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
    return <ErrorState title="Framework unavailable" message={error instanceof Error ? error.message : "Please try again."} backHref="/frameworks" backLabel="Return to Framework Library" />;
  }
}
