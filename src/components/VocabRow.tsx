import { useState } from "react";
import { Star, ChevronDown, ChevronUp, Lightbulb, ImageOff } from "lucide-react";
import { SpeakerButton } from "./SpeakerButton";
import { WordTypeBadge } from "./WordTypeBadge";
import { SourceBadge } from "./SourceBadge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type VocabRowData = {
  id?: string;
  word: string;
  ipa: string;
  word_type: string;
  meaning_vn: string;
  example_en: string;
  context_vn: string;
  related_words: string[];
  mnemonic_vi: string;
  image_prompt: string;
  image_url?: string;
  source?: string;
  topic?: string;
  priority?: boolean;
  loading?: boolean;
  error?: string;
};

function renderExample(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? (
      <strong key={i} className="font-bold text-primary">
        {p.slice(2, -2)}
      </strong>
    ) : (
      <span key={i}>{p}</span>
    ),
  );
}

export function VocabRow({
  data,
  onLookupRelated,
  index,
}: {
  data: VocabRowData;
  onLookupRelated?: (w: string) => void;
  index: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const [priority, setPriority] = useState(!!data.priority);
  const [imgFailed, setImgFailed] = useState(false);

  const togglePriority = async () => {
    if (!data.id) return;
    const next = !priority;
    setPriority(next);
    const { error } = await supabase
      .from("vocabulary_deck")
      .update({ priority: next })
      .eq("id", data.id);
    if (error) {
      setPriority(!next);
      toast.error("Không lưu được");
    }
  };

  if (data.loading) {
    return (
      <div
        className="animate-slide-up rounded-2xl bg-card p-4 shadow-[var(--shadow-card)]"
        style={{ animationDelay: `${index * 80}ms` }}
      >
        <div className="flex items-center gap-3">
          <div className="shimmer h-6 w-32 rounded" />
          <div className="shimmer h-5 w-12 rounded-full" />
        </div>
        <div className="shimmer mt-3 h-4 w-3/4 rounded" />
        <div className="shimmer mt-2 h-4 w-1/2 rounded" />
      </div>
    );
  }

  if (data.error) {
    return (
      <div className="animate-slide-up rounded-2xl border border-destructive/40 bg-destructive/5 p-4">
        <div className="font-semibold text-destructive">"{data.word}" — Không tra được</div>
        <div className="mt-1 text-sm text-muted-foreground">{data.error}</div>
      </div>
    );
  }

  const imageUrl =
    data.image_url ||
    (data.image_prompt
      ? `https://image.pollinations.ai/prompt/${encodeURIComponent(
          data.image_prompt + ", whimsical cartoon, flat illustration, no text",
        )}?width=400&height=300&nologo=true`
      : "");

  return (
    <div
      className="animate-slide-up overflow-hidden rounded-2xl bg-card shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-elegant)]"
      style={{ animationDelay: `${index * 80}ms` }}
    >
      <div className="p-4 md:p-5">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setExpanded((v) => !v)}
                className="text-xl font-bold text-foreground hover:text-primary md:text-2xl"
              >
                {data.word}
              </button>
              {data.word_type && <WordTypeBadge type={data.word_type} />}
              <button
                onClick={togglePriority}
                className={`ml-auto rounded-full p-1.5 transition-colors ${
                  priority ? "text-accent" : "text-muted-foreground hover:text-accent"
                }`}
                aria-label="Đánh dấu ưu tiên"
              >
                <Star className={`h-5 w-5 ${priority ? "fill-current" : ""}`} />
              </button>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <span className="font-mono text-sm text-muted-foreground">{data.ipa}</span>
              <SpeakerButton text={data.word} size="sm" />
              {data.source && <SourceBadge source={data.source} word={data.word} size="xs" />}
            </div>
            <p className="mt-2 text-base font-medium text-foreground">{data.meaning_vn}</p>
          </div>
        </div>

        <div className="mt-3 rounded-xl bg-secondary/50 p-3">
          <div className="flex items-start gap-2">
            <p className="flex-1 text-sm leading-relaxed text-foreground">{renderExample(data.example_en)}</p>
            <SpeakerButton text={data.example_en} size="sm" />
          </div>
        </div>

        <button
          onClick={() => setExpanded((v) => !v)}
          className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          {expanded ? "Thu gọn" : "Xem mnemonic & từ liên quan"}
        </button>

        {expanded && (
          <div className="mt-3 space-y-3">
            {data.context_vn && (
              <div className="rounded-xl bg-secondary/30 p-3">
                <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  💼 Ngữ cảnh dùng
                </div>
                <p className="text-sm text-foreground">{data.context_vn}</p>
              </div>
            )}

            {data.related_words?.length > 0 && (
              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  🔗 Từ liên quan
                </div>
                <div className="flex flex-wrap gap-2">
                  {data.related_words.map((w) => (
                    <button
                      key={w}
                      onClick={() => onLookupRelated?.(w)}
                      className="rounded-full border border-primary/30 bg-primary/5 px-3 py-1 text-sm text-primary transition-colors hover:bg-primary/15"
                    >
                      {w}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {data.mnemonic_vi && (
              <div className="overflow-hidden rounded-2xl bg-[image:var(--gradient-primary)] p-[2px]">
                <div className="rounded-2xl bg-card p-4">
                  <div className="mb-2 flex items-center gap-2 text-sm font-bold text-primary">
                    <Lightbulb className="h-4 w-4" /> Gợi nhớ — Mnemonic
                  </div>
                  <p className="mb-3 text-sm leading-relaxed text-foreground">{data.mnemonic_vi}</p>
                  {imageUrl && !imgFailed ? (
                    <img
                      src={imageUrl}
                      alt={`Mnemonic for ${data.word}`}
                      className="w-full rounded-xl border border-border object-cover"
                      style={{ aspectRatio: "4/3", maxHeight: 240 }}
                      loading="lazy"
                      onError={() => setImgFailed(true)}
                    />
                  ) : (
                    <div className="flex items-center gap-2 rounded-xl bg-secondary/40 p-4 text-sm text-muted-foreground">
                      <ImageOff className="h-4 w-4" /> Hình minh họa chưa tải được
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}