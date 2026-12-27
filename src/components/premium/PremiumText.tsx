import type { Product } from "@/types/insurance";
import { illustrationParts, premiumLines } from "@/lib/premium-lines";

export default function PremiumText({ product, text, className }: { product: Product; text: string; className?: string }) {
  const rows = premiumLines(product, text);
  const render = (line: string) => illustrationParts(product, line).map((part, index) => part.href ? (
    <a key={index} className="font-bold text-jade underline underline-offset-2" href={part.href}
      target="_blank" rel="noopener noreferrer" title={part.title} aria-label={part.title}>
      {part.text}
    </a>
  ) : part.text);
  if (rows.length < 2) return <p className={className}>{render(text)}</p>;
  return (
    <ul className={className}>
      {rows.map((line, index) => (
        <li key={index} className="border-b border-line py-2 text-base leading-relaxed last:border-b-0">
          {render(line)}
        </li>
      ))}
    </ul>
  );
}
