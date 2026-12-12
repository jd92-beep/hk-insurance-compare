import { useEffect, useState } from "react";

export const scenes = [
  { id: "harbour", label: "維港帆影", sky: "victoria", main: "junk", near: "bauhinia", extras: ["ferry", "cloud", "gull"] },
  { id: "street", label: "灣仔街坊", sky: "wan-chai", main: "tram", near: "flowers", extras: ["cloud"] },
  { id: "neon", label: "旺角霓虹", sky: "mong-kok", main: "taxi", near: "umbrella", extras: [] },
  { id: "lantau", label: "天壇大佛", sky: "islands", main: "tian-tan", near: "bauhinia", extras: ["cloud", "cabin"] },
] as const;

export type Scene = typeof scenes[number];
export const src = (art: string) => "/harbour/" + art + ".webp";

// Preload a single scene ahead. Keep the outgoing artwork and text palette together
// until the incoming planes are decoded. Missing planes fall back to the painted sky.
function prepare(scene: Scene, ahead = false) {
  return Promise.allSettled([scene.sky, scene.main, scene.near, ...scene.extras].map(art => {
    const image = new Image();
    image.fetchPriority = ahead ? "low" : "auto";
    image.src = src(art);
    return image.decode();
  }));
}

export function usePostcards(index: number, playing: boolean) {
  const [layers, setLayers] = useState([0]);
  const active = layers[0];
  useEffect(() => {
    if (index === active) return;
    let stale = false;
    void prepare(scenes[index]).then(() => {
      if (!stale) setLayers([index, active]);
    });
    return () => { stale = true; };
  }, [index, active]);

  useEffect(() => {
    if (!playing || index !== active) return;
    const timer = window.setTimeout(() => void prepare(scenes[(active + 1) % scenes.length], true), 1500);
    return () => window.clearTimeout(timer);
  }, [playing, index, active]);

  return layers;
}
