import { useEffect, useState } from "react";

export const scenes = [
  { id: "harbour", label: "維港晨跑", sky: "promenade", main: "runners", near: "orchids", detail: "兩個朋友喺維港海旁一齊跑步" },
  { id: "street", label: "灣仔揀鮮果", sky: "market", main: "shopper", near: "basket", detail: "街坊喺灣仔街市揀蘋果同新鮮蔬菜" },
  { id: "neon", label: "旺角夜籃", sky: "court", main: "player", near: "hoop", detail: "球員喺旺角霓虹燈下躍起上籃" },
  { id: "lantau", label: "昂坪太極", sky: "ngong-ping", main: "taichi", near: "bamboo", detail: "銀髮女士喺天壇大佛前練太極" },
  { id: "sai-kung", label: "西貢划艇", sky: "sai-kung", main: "kayaker", near: "headland", detail: "穿上救生衣嘅女子沿西貢岩岸划獨木舟" },
] as const;

export type Scene = typeof scenes[number];
export const src = (art: string) => "/harbour/" + art + ".webp";

// Preload a single scene ahead. Keep the outgoing artwork and text palette together
// until the incoming planes are decoded. Missing planes fall back to the painted sky.
function prepare(scene: Scene, ahead = false) {
  return Promise.allSettled([scene.sky, scene.main, scene.near].map(art => {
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
