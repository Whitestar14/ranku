import React from "react";
import { SectionLabel } from "./SectionLabel";

/** A titled group of settings rows on one material card. */
export const SettingsSection: React.FC<{
  title: string;
  children: React.ReactNode;
  className?: string;
  /** The rail is itself raised, so its cards take the elevated surface. */
  raised?: boolean;
}> = ({ title, children, className = "", raised = false }) => (
  <section className={`flex flex-col gap-2 ${className}`.trim()}>
    <SectionLabel as="h3" className="px-1">
      {title}
    </SectionLabel>
    <div
      className="material-card divide-y divide-hairline overflow-hidden rounded-card"
      style={
        raised
          ? { backgroundColor: "var(--color-surface-elevated)" }
          : undefined
      }
    >
      {children}
    </div>
  </section>
);
