import type { ReactNode } from "react";

export default function PdfToolbar({ actions, children }: { actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b bg-paper px-3 py-1 text-sm sm:px-4">
      {actions && <div className="flex flex-wrap items-center gap-1">{actions}</div>}
      {children && <div className="flex flex-wrap items-center gap-1">{children}</div>}
    </div>
  );
}
