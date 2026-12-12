import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ArrowRight } from "lucide-react";
import Breadcrumbs from "@/components/Breadcrumbs";
import HarbourBanner from "@/components/HarbourBanner";
import { emptyPriorities, readPriorities, regionLabels, travelTopics, tripLabels, writePriorities, type Priorities, type TopicId } from "@/lib/travel-priorities";

const selectStyle = "min-h-11 rounded-xl border border-line-strong bg-paper px-3";
const checkboxStyle = "size-5 shrink-0 accent-[var(--jade)]";

export default function TravelStart() {
  const [urlParams, setParams] = useSearchParams();
  const [params, setDraft] = useState(() => new URLSearchParams(urlParams));
  const navigate = useNavigate();
  const priorities = readPriorities(params);
  const tripParam = params.get("trip");
  const regionParam = params.get("region");
  const trip = tripParam === "single" || tripParam === "annual" ? tripParam : "all";
  const region = regionParam === "asia" || regionParam === "gba" || regionParam === "worldwide" ? regionParam : "all";
  const price = params.get("sort") === "price-asc";

  // Replace the draft entry as choices change so Back restores the completed form.
  function updateDraft(next: URLSearchParams) {
    setDraft(next);
    setParams(next, { replace: true, preventScrollReset: true });
  }

  function setChoice(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value && value !== "all") next.set(key, value);
    else next.delete(key);
    updateDraft(next);
  }

  function setPriorities(choices: Priorities) {
    updateDraft(writePriorities(new URLSearchParams(params), choices));
  }

  function toggleTopic(id: TopicId) {
    if (priorities.selected.includes(id)) {
      setPriorities({
        selected: priorities.selected.filter(topic => topic !== id),
        required: priorities.required.filter(topic => topic !== id),
      });
    } else {
      setPriorities({ ...priorities, selected: [...priorities.selected, id] });
    }
  }

  function toggleRequirement(id: TopicId) {
    setPriorities({
      ...priorities,
      required: priorities.required.includes(id)
        ? priorities.required.filter(topic => topic !== id)
        : [...priorities.required, id],
    });
  }

  function showResults(choices: Priorities) {
    const next = writePriorities(new URLSearchParams(), choices);
    if (trip !== "all") next.set("trip", trip);
    if (region !== "all") next.set("region", region);
    if (price) next.set("sort", "price-asc");
    navigate({ pathname: "/category/travel", search: next.toString() });
  }

  const count = priorities.selected.length;
  return (
    <>
      <HarbourBanner scene="travel" compact>
        <Breadcrumbs items={[{ label: "首頁", to: "/" }, { label: "揀旅遊保險" }]} />
        <h1>幫我揀旅遊保險</h1>
        <p>揀出你關心嘅項目，再對照各款旅保嘅保障上限同索償條件。</p>
      </HarbourBanner>
      <form className="site-container space-y-6 pb-24 pt-7 md:pt-9" onSubmit={event => {
        event.preventDefault();
        showResults(priorities);
      }}>
        <fieldset aria-describedby="travel-priority-hint">
          <legend className="text-xl font-bold text-ink">今次旅行，你最擔心咩事？</legend>
          <p id="travel-priority-hint" className="mb-5 mt-1 text-sm text-ink-soft">可多選。必需嘅項目可以標記「一定要有」。</p>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {travelTopics.map(topic => {
              const selected = priorities.selected.includes(topic.id);
              return (
                <div key={topic.id} className={`flex flex-wrap items-center gap-x-2 rounded-xl border px-4 py-1 transition-colors ${selected ? "border-jade bg-jade-wash" : "border-line-strong bg-paper hover:border-jade"}`}>
                  <label className="flex min-h-12 flex-auto cursor-pointer items-center gap-3 font-bold">
                    <input type="checkbox" checked={selected} onChange={() => toggleTopic(topic.id)} className={checkboxStyle} />
                    {topic.concern}
                  </label>
                  {selected && (
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-jade">
                      <input type="checkbox" aria-label={`${topic.label}一定要有`} checked={priorities.required.includes(topic.id)}
                        onChange={() => toggleRequirement(topic.id)} className="size-4 accent-[var(--jade)]" />
                      一定要有
                    </label>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
        <details className="border-y border-line py-1">
          <summary className="min-h-11 cursor-pointer py-3 font-bold text-jade">旅程類型、地區及保費排序（選填）</summary>
          <div className="grid max-w-3xl gap-4 pb-2 sm:grid-cols-2">
            <label className="grid gap-2 font-bold">
              旅程類型
              <select className={selectStyle} value={trip} onChange={event => setChoice("trip", event.target.value)}>
                {Object.entries(tripLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="grid gap-2 font-bold">
              保障地區
              <select className={selectStyle} value={region} onChange={event => setChoice("region", event.target.value)}>
                {Object.entries(regionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>
          <label className="flex min-h-11 cursor-pointer items-center gap-2">
            <input type="checkbox" checked={price} onChange={event => setChoice("sort", event.target.checked ? "price-asc" : "")} className={checkboxStyle} />
            先睇較低參考保費
          </label>
        </details>
        <div className="flex flex-wrap items-center gap-4">
          <button className="btn-primary" type="submit">
            {count ? `比較呢 ${count} 項保障` : "未清楚，先睇基本保障"}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          {count > 0 && (
            <button type="button" className="min-h-11 font-semibold text-jade underline-offset-4 hover:underline" onClick={() => showResults(emptyPriorities)}>
              未清楚，先睇基本保障
            </button>
          )}
        </div>
      </form>
    </>
  );
}
