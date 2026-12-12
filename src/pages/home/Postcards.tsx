import { scenes, src, type Scene } from "./use-postcards";
import { Pause, Play } from "lucide-react";
import type { useHarbourThemes } from "@/hooks/use-harbour-themes";
import "./postcards.css";

export function Postcard({ scene, current }: { scene: Scene; current: boolean }) {
  return (
    <div className="postcard" data-current={current} data-place={scene.id}>
      <img className="postcard-sky" alt="" src={src(scene.sky)} fetchPriority={scene.id === "harbour" ? "high" : "auto"} />
      {scene.id === "harbour" && <img className="postcard-birds" alt="" src={src("seabirds")} />}
      {scene.id === "street" && (
        <svg className="postcard-pop" viewBox="0 0 110 80" fill="#fff" stroke="#071750" strokeWidth="2.7">
          <path d="M30 7Q34 30 57 34Q34 39 30 63Q25 39 3 34Q25 30 30 7Z" />
          <path d="M83 38Q86 53 102 56Q86 59 83 74Q80 59 65 56Q80 53 83 38Z" />
        </svg>
      )}
      {scene.id === "neon" && <div className="court-glow" />}
      {scene.id === "lantau" && <div className="mountain-mist" />}
      {scene.id === "sai-kung" && <div className="harbour-glints" />}
      {scene.id === "neon" && <div className="court-shadow" />}
      <img className="postcard-main" alt="" src={src(scene.main)} />
      <img className="postcard-near" alt="" src={src(scene.near)} />
    </div>
  );
}

export function ThemeControls({ controls, reduced, active }: {
  controls: ReturnType<typeof useHarbourThemes>;
  reduced: boolean;
  active: number;
}) {
  const { select, paused, togglePause } = controls;
  return (
    <div className="postcard-tools" role="group" aria-label="香港健康生活主題">
      {!reduced && <button type="button" data-theme-toggle="" aria-label={paused ? "播放主題輪播" : "暫停主題輪播"} onClick={togglePause}>
        {paused ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
      </button>}
      <span className="postcard-name">{scenes[active].label}</span>
      {scenes.map(({ id, label, detail }, i) => (
        <button key={id} type="button" data-theme-choice={id} aria-pressed={i === active} aria-label={"切換至" + label + "：" + detail}
          title={label + "：" + detail} onClick={() => select(i)}
          onKeyDown={event => {
            if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
            event.preventDefault();
            const next = (i + (event.key === "ArrowRight" ? 1 : -1) + scenes.length) % scenes.length;
            event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("[data-theme-choice]")[next]?.focus({ preventScroll: true });
            select(next);
          }}>
          <span aria-hidden="true" data-index={i + 1} style={{ backgroundPositionX: (100 * i / (scenes.length - 1)) + "%" }} />
        </button>
      ))}
    </div>
  );
}
