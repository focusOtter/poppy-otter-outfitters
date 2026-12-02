import type { ReactNode } from "react";

export function Status({ tone, children }: { tone: "success" | "neutral" | "error"; children: ReactNode }) {
  return <span className={`status status-${tone}`}>{children}</span>;
}
