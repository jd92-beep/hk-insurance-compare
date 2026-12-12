import { ArrowRight, Plane, Search } from "lucide-react";
import { Link } from "react-router";
import HarbourScene from "@/components/HarbourScene";
import { useSearch } from "@/providers/SearchProvider";

export default function Hero() {
  const { openSearch } = useSearch();
  return (
    <section aria-labelledby="hero-title" className="harbour-cover">
      <HarbourScene />
      <div className="harbour-intro">
        <h1 id="hero-title">香港保險，<span>一眼睇清<svg aria-hidden="true" viewBox="0 0 320 22" preserveAspectRatio="none">
          <path d="M1 15Q84 -4 231 3Q295 5 319 15Q275 11 256 14C189 9 107 14 14 21Z" fill="#ffc439" />
        </svg></span></h1>
        <p><span className="inline-block">比較保費、保障同不保事項，</span><span className="inline-block">逐項對照保單原文。</span></p>
        <button type="button" className="harbour-search" aria-haspopup="dialog" onClick={openSearch}>
          <Search size={23} aria-hidden="true" />
          <span>搜尋保險產品、公司或類別</span>
          <span className="harbour-go">搜尋 <ArrowRight size={18} aria-hidden="true" /></span>
        </button>
        <div className="harbour-shortcuts">
          <Link to="/travel/start"><Plane size={17} aria-hidden="true" />我就快去旅行</Link>
          <Link to="/category/medical">自願醫保</Link>
          <Link to="/categories">全部類別 <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      </div>
    </section>
  );
}
