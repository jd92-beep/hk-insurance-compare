/** Keep every qualifier in the source text. Separate complete VHIS examples
 * only; don't split a decimal, a policy exclusion or a list of sublimits. */
export default function PremiumText({ text, className }: { text: string; className?: string }) {
  const rows = text.split(/(?<=。)(?=[^。：]{1,90} [SF]\d{5}：)|(?<=；)(?=[^；]{0,120}30歲年繳標準保費)/u);
  if (rows.length < 2) return <p className={className}>{text}</p>;
  return (
    <ul className={className}>
      {rows.map((line, index) => (
        <li key={index} className="border-b border-line py-2 text-base leading-relaxed last:border-b-0">
          {line}
        </li>
      ))}
    </ul>
  );
}
