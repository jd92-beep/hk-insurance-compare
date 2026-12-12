import { scenes, src, type Scene } from "./use-postcards";
import { Pause, Play } from "lucide-react";
import type { useHarbourThemes } from "@/hooks/use-harbour-themes";
import "./postcards.css";

export function Postcard({ scene, current }: { scene: Scene; current: boolean }) {
  const port = scene.id === "harbour";
  const night = scene.id === "neon";
  return (
    <div className="postcard" data-current={current} data-place={scene.id}>
      <img className="harbour-sky postcard-sky" alt="" src={src(scene.sky)} fetchPriority={port ? "high" : "auto"} />
      {!night && <>
        <img className="postcard-cloud" alt="" src={src("cloud")} />
        <svg className="harbour-gulls" viewBox="0 0 180 84">
          <path d="M4 52Q21 48 32 60Q38 44 59 39Q40 47 34 67Q23 56 4 52ZM97 13Q114 8 127 20Q139 3 161 6Q141 9 128 27Q115 15 97 13ZM123 69Q133 66 139 73Q145 64 156 64Q145 68 140 78Q133 71 123 69Z" fill="currentColor" />
        </svg>
      </>}
      {port && <>
        <div className="harbour-glints" />
        <img className="harbour-ferry" alt="" src={src("ferry")} />
      </>}
      {scene.id === "lantau" && <div className="harbour-cable"><img alt="" src={src("cabin")} /></div>}
      <img className={port ? "postcard-main harbour-junk" : "postcard-main"} alt="" src={src(scene.main)} />
      {night && <div className="postcard-rain" />}
      {port && <div className="harbour-perch"><img alt="" src={src("gull")} /></div>}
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
    <div className="postcard-tools" role="group" aria-label="香港風景主題">
      {!reduced && <button type="button" data-theme-toggle="" aria-label={paused ? "播放風景輪播" : "暫停風景輪播"} onClick={togglePause}>
        {paused ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
      </button>}
      <span className="postcard-name">{scenes[active].label}</span>
      {scenes.map(({ id, label }, i) => (
        <button key={id} type="button" data-theme-choice={id} aria-pressed={i === active} aria-label={"切換至" + label}
          title={label} onClick={() => select(i)}><span /></button>
      ))}
    </div>
  );
}
