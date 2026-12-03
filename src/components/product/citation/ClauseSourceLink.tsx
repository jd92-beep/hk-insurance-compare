import { FileText } from "lucide-react";
import { Link } from "react-router";
import type { ClauseSource } from "./clause-source";

export default function ClauseSourceLink({ source, claim }: { source: ClauseSource; claim: string }) {
  const label = source.exact ? "核對本項原文" : "查找來源（待核實）";

  return (
    <Link
      to={source.href}
      aria-label={`${label}：${claim}`}
      className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-lg px-2 text-small font-medium text-jade hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-jade"
    >
      <FileText size={15} aria-hidden="true" className="shrink-0" />
      {label}
    </Link>
  );
}
