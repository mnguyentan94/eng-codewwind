const map: Record<string, { label: string; cls: string }> = {
  noun: { label: "noun", cls: "bg-[color:var(--type-noun)]/15 text-[color:var(--type-noun)]" },
  verb: { label: "verb", cls: "bg-[color:var(--type-verb)]/15 text-[color:var(--type-verb)]" },
  adjective: { label: "adj", cls: "bg-[color:var(--type-adj)]/15 text-[color:var(--type-adj)]" },
  adj: { label: "adj", cls: "bg-[color:var(--type-adj)]/15 text-[color:var(--type-adj)]" },
  adverb: { label: "adv", cls: "bg-[color:var(--type-adv)]/15 text-[color:var(--type-adv)]" },
  adv: { label: "adv", cls: "bg-[color:var(--type-adv)]/15 text-[color:var(--type-adv)]" },
  phrase: { label: "phrase", cls: "bg-[color:var(--type-phrase)]/15 text-[color:var(--type-phrase)]" },
};

export function WordTypeBadge({ type }: { type: string }) {
  const k = type?.toLowerCase().trim() || "";
  const m = map[k] || { label: k || "—", cls: "bg-secondary text-secondary-foreground" };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${m.cls}`}>
      {m.label}
    </span>
  );
}