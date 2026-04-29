import { ExternalLink } from "lucide-react";

type Source = "Cambridge" | "Oxford";

function urlFor(source: Source, word: string): string {
  const w = encodeURIComponent(word.trim().toLowerCase());
  if (source === "Oxford") {
    return `https://www.oxfordlearnersdictionaries.com/definition/english/${w}`;
  }
  return `https://dictionary.cambridge.org/dictionary/english/${w}`;
}

export function SourceBadge({
  source,
  word,
  size = "sm",
}: {
  source: Source | string | null | undefined;
  word: string;
  size?: "xs" | "sm";
}) {
  const normalized: Source = String(source || "").toLowerCase().includes("oxford") ? "Oxford" : "Cambridge";
  const color =
    normalized === "Oxford"
      ? "bg-[oklch(0.95_0.05_30)] text-[oklch(0.35_0.15_30)] dark:bg-[oklch(0.3_0.08_30)] dark:text-[oklch(0.85_0.08_30)]"
      : "bg-[oklch(0.94_0.06_260)] text-[oklch(0.35_0.18_260)] dark:bg-[oklch(0.3_0.08_260)] dark:text-[oklch(0.85_0.08_260)]";
  const padding = size === "xs" ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-xs";

  return (
    <a
      href={urlFor(normalized, word)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      title={`Xem '${word}' trên ${normalized} Dictionary`}
      className={`inline-flex items-center gap-1 rounded-full font-semibold ${padding} ${color} transition-opacity hover:opacity-80`}
    >
      <span>{normalized}</span>
      <ExternalLink className={size === "xs" ? "h-2.5 w-2.5" : "h-3 w-3"} />
    </a>
  );
}