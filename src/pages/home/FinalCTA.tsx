import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import HarbourScene from "@/components/HarbourScene";

export default function FinalCTA() {
  return (
    <section className="harbour-finale">
      <HarbourScene finale />
      <div className="relative flex flex-col items-center gap-6 text-center">
        <h2 className="display-2">揀好心水計劃？</h2>
        <Link to="/compare" className="btn-primary">並排比較保障 <ArrowRight size={18} aria-hidden="true" /></Link>
      </div>
    </section>
  );
}
