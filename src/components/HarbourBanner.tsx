import type { ReactNode } from "react";
import HarbourScene from "./HarbourScene";

type Scene = "categories" | "insurers" | "company" | "documents" | "guides" | "vhis"
  | "about" | "quality" | "travel" | "compare" | "favorites" | "category" | "product" | "missing";

interface Props {
  scene: Scene;
  category?: string;
  compact?: boolean;
  children: ReactNode;
}

export default function HarbourBanner({ scene, category, compact, children }: Props) {
  const theme = category || scene;
  const subject = theme === "travel" ? "flight"
    : ["guides", "about", "favorites", "life", "pet", "accident"].includes(theme) ? "cabin"
    : ["categories", "compare", "home", "vhis", "medical"].includes(theme) ? "junk" : "ferry";
  return (
    <section className={compact ? "harbour-banner is-compact" : "harbour-banner"} data-scene={scene} data-subject={subject}>
      <HarbourScene subject={subject} />
      <div className="site-container">
        <div className="harbour-heading">{children}</div>
      </div>
    </section>
  );
}
