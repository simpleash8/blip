"use client";

import { ErrorState } from "@/components/ui";

export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div>
      <ErrorState title="This page could not be loaded." message={error.message || "Please try again."} backHref="/" backLabel="Return to dashboard" />
      <button className="button button-primary error-retry" onClick={reset}>Retry</button>
    </div>
  );
}
