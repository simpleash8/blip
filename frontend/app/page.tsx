import Link from "next/link";
import { getDecisions } from "@/lib/api";

export default async function Dashboard() {
  const decisions = await getDecisions();
  const active = decisions.filter((item) => item.status === "ACTIVE");
  const averageConfidence = active.length
    ? Math.round(active.reduce((sum, item) => sum + item.confidence, 0) / active.length)
    : 0;
  const averageReadiness = active.length
    ? Math.round(active.reduce((sum, item) => sum + item.readiness, 0) / active.length)
    : 0;

  return (
    <>
      <div className="topbar">
        <div>
          <div className="eyebrow">Investment intelligence</div>
          <h1>Good morning, Ashley.</h1>
          <div className="subtle">
            Here is where your active investment decisions stand.
          </div>
        </div>
        <Link className="button" href="/decisions/new">New decision</Link>
      </div>

      <section className="metrics">
        <div className="card">
          <div className="metric-label">Active decisions</div>
          <div className="metric-value">{active.length}</div>
        </div>
        <div className="card">
          <div className="metric-label">Average confidence</div>
          <div className="metric-value">{averageConfidence}%</div>
        </div>
        <div className="card">
          <div className="metric-label">Decision readiness</div>
          <div className="metric-value">{averageReadiness}%</div>
        </div>
        <div className="card">
          <div className="metric-label">Ready for review</div>
          <div className="metric-value">
            {active.filter((item) => item.readiness >= 70).length}
          </div>
        </div>
      </section>

      <section>
        <div className="section-head">
          <div>
            <div className="eyebrow">Portfolio</div>
            <h2>Active decisions</h2>
          </div>
        </div>

        <div className="decision-grid">
          {active.map((decision) => (
            <Link key={decision.id} href={`/decisions/${decision.id}`}>
              <article className="card decision-card">
                <span className="badge">{decision.stage}</span>
                <div className="decision-name">{decision.title}</div>
                <div className="decision-question-card">{decision.question}</div>
                <div className="score-row">
                  <div className="score-box">
                    <div className="score-number">{decision.confidence}%</div>
                    <div className="score-title">Confidence</div>
                  </div>
                  <div className="score-box">
                    <div className="score-number">{decision.readiness}%</div>
                    <div className="score-title">Readiness</div>
                  </div>
                </div>
              </article>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
