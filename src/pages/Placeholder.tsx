import { Link } from "react-router";
import HarbourBanner from "@/components/HarbourBanner";

export default function Placeholder({ title, description }: { title: string; description: string }) {
  return (
    <HarbourBanner scene="missing">
      <h1>{title}：{description}</h1>
      <Link to="/" className="btn-primary mt-6">返回首頁</Link>
    </HarbourBanner>
  );
}
