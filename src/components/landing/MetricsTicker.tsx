const ITEMS = [
  ["Answers in under 1 second", "no hold music"],
  ["24/7 coverage", "nights, weekends, holidays"],
  ["Books straight to your calendar", "no double entry"],
  ["Texts every caller back", "within seconds"],
  ["Hands off to a person", "when it matters"],
];

/** A slow marquee of promises. Pauses on hover and stops entirely for people who prefer reduced motion. */
export function MetricsTicker() {
  const row = [...ITEMS, ...ITEMS];
  return (
    <div className="group relative overflow-hidden border-y border-border/60 bg-zinc-950/60 py-4" aria-label="What M.E. does">
      <ul className="flex w-max animate-[ticker_40s_linear_infinite] gap-12 pr-12 group-hover:[animation-play-state:paused] motion-reduce:animate-none">
        {row.map(([a, b], i) => (
          <li key={i} className="flex items-baseline gap-2 whitespace-nowrap text-sm" aria-hidden={i >= ITEMS.length}>
            <span className="font-medium text-foreground">{a}</span>
            <span className="text-muted-foreground">{b}</span>
            <span className="ml-10 text-zinc-700" aria-hidden>/</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
