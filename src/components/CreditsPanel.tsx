// Whole-app licence audit (Dec 26, stage 3): the Credits (श्रेय) screen.
import React, { useEffect } from "react";
import { APP_CREDITS } from "../data/credits";

export interface CreditsPanelProps {
  open: boolean;
  onClose: () => void;
}

export function CreditsPanel({ open, onClose }: CreditsPanelProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="credits-backdrop" role="presentation" onClick={onClose}>
      <section
        className="credits-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="credits-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="credits-head">
          <h2 id="credits-title">Credits (श्रेय)</h2>
          <button type="button" className="credits-close" onClick={onClose} aria-label="Close credits">
            ×
          </button>
        </header>
        <p className="credits-intro">
          Echoes in Ink is made by PP Developers · Paras Pranav. It builds on the work below, each used under
          its own licence (लाइसेंस). The full list is in the NOTICE file of the source code.
        </p>
        <ul className="credits-list">
          {APP_CREDITS.map((c) => (
            <li key={c.what}>
              <strong>{c.what}</strong> · {c.who} ·{" "}
              {c.url ? (
                <a href={c.url} target="_blank" rel="noopener noreferrer">
                  {c.licence}
                </a>
              ) : (
                c.licence
              )}
              <span className="credits-use">{c.use}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
