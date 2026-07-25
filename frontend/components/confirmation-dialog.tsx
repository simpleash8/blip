"use client";

import { ReactNode, useEffect, useRef } from "react";

export default function ConfirmationDialog({
  open, title, description, confirmLabel, onConfirm, onCancel, busy = false, destructive = false, confirmDisabled = false, children
}: {
  open: boolean; title: string; description: string; confirmLabel: string;
  onConfirm: () => void; onCancel: () => void; busy?: boolean; destructive?: boolean; confirmDisabled?: boolean; children?: ReactNode;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open) cancelRef.current?.focus(); }, [open]);
  if (!open) return null;
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
      <div className="confirmation-dialog" role="dialog" aria-modal="true" aria-labelledby="confirmation-title" aria-describedby="confirmation-description" onKeyDown={(event) => { if (event.key === "Escape") onCancel(); }}>
        <div className="dialog-mark" aria-hidden="true">{destructive ? "!" : "?"}</div>
        <h2 id="confirmation-title">{title}</h2>
        <p id="confirmation-description">{description}</p>
        {children}
        <div className="action-row">
          <button ref={cancelRef} className="button button-secondary" type="button" disabled={busy} onClick={onCancel}>Cancel</button>
          <button className={`button ${destructive ? "button-destructive" : "button-primary"}`} type="button" disabled={busy || confirmDisabled} onClick={onConfirm}>{busy ? "Working…" : confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
