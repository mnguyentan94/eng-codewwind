import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Search, Star, Library, Trash2, LayoutGrid, Table2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { WordTypeBadge } from "@/components/WordTypeBadge";
import { SpeakerButton } from "@/components/SpeakerButton";
import { SourceBadge } from "@/components/SourceBadge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";

export const Route = createFileRoute("/deck")({
  component: () => (
    <AppShell>
      <DeckPage />
    </AppShell>
  ),
});

type Word = {
  id: string;
  word: string;
  ipa: string | null;
  word_type: string | null;
  meaning_vn: string | null;
  example_en: string | null;
  topic: string | null;
  source: string | null;
  priority: boolean;
  created_at: string;
};

const TYPES = ["all", "noun", "verb", "adjective", "adverb", "phrase"] as const;

function DeckPage() {
  const { user } = useAuth();
  const [words, setWords] = useState<Word[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<(typeof TYPES)[number]>("all");
  const [priorityOnly, setPriorityOnly] = useState(false);
  const [topicFilter, setTopicFilter] = useState<string>("all");

  const load = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("vocabulary_deck")
      .select("id, word, ipa, word_type, meaning_vn, example_en, topic, source, priority, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setWords((data as Word[]) || []);
  };

  useEffect(() => {
    load();
  }, [user]);

  const togglePriority = async (id: string, next: boolean) => {
    setWords((prev) => prev.map((w) => (w.id === id ? { ...w, priority: next } : w)));
    await supabase.from("vocabulary_deck").update({ priority: next }).eq("id", id);
  };

  const remove = async (id: string) => {
    if (!confirm("Xoá từ này khỏi deck?")) return;
    setWords((prev) => prev.filter((w) => w.id !== id));
    const { error } = await supabase.from("vocabulary_deck").delete().eq("id", id);
    if (error) toast.error("Không xoá được");
  };

  const allTopics = useMemo(() => {
    const set = new Set<string>();
    let hasUntagged = false;
    words.forEach((w) => {
      if (w.topic) set.add(w.topic);
      else hasUntagged = true;
    });
    const list = ["all", ...Array.from(set).sort()];
    if (hasUntagged) list.push("__none__");
    return list;
  }, [words]);

  const filtered = words.filter((w) => {
    if (priorityOnly && !w.priority) return false;
    if (filter !== "all" && (w.word_type || "").toLowerCase() !== filter) return false;
    if (topicFilter === "__none__" && w.topic) return false;
    if (topicFilter !== "all" && topicFilter !== "__none__" && w.topic !== topicFilter) return false;
    if (search && !w.word.includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      <div className="mb-6 flex items-center gap-2">
        <Library className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold text-foreground md:text-3xl">Deck của bạn</h1>
        <span className="ml-2 rounded-full bg-secondary px-2.5 py-0.5 text-sm font-semibold text-secondary-foreground">
          {words.length}
        </span>
      </div>

      <div className="mb-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm từ..."
            className="pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {TYPES.map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                filter === t
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-secondary-foreground hover:bg-secondary/70"
              }`}
            >
              {t === "all" ? "Tất cả" : t}
            </button>
          ))}
          <button
            onClick={() => setPriorityOnly((v) => !v)}
            className={`ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              priorityOnly
                ? "bg-accent text-accent-foreground"
                : "bg-secondary text-secondary-foreground"
            }`}
          >
            <Star className={`h-3 w-3 ${priorityOnly ? "fill-current" : ""}`} /> Ưu tiên
          </button>
        </div>

        {allTopics.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Chủ đề:
            </span>
            {allTopics.map((t) => (
              <button
                key={t}
                onClick={() => setTopicFilter(t)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  topicFilter === t
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-secondary-foreground hover:bg-secondary/70"
                }`}
              >
                {t === "all" ? "Tất cả" : t === "__none__" ? "Chưa phân loại" : t}
              </button>
            ))}
          </div>
        )}
      </div>

      <Tabs defaultValue="cards" className="w-full">
        <TabsList className="mb-3">
          <TabsTrigger value="cards" className="gap-1.5">
            <LayoutGrid className="h-3.5 w-3.5" /> Thẻ
          </TabsTrigger>
          <TabsTrigger value="table" className="gap-1.5">
            <Table2 className="h-3.5 w-3.5" /> Bảng đầy đủ
          </TabsTrigger>
        </TabsList>

        <TabsContent value="cards">
          <div className="space-y-2">
            {filtered.length === 0 && (
              <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                Không có từ nào khớp.
              </div>
            )}
            {filtered.map((w) => (
              <div
                key={w.id}
                className="flex items-center gap-3 rounded-xl bg-card p-3 shadow-[var(--shadow-card)]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-foreground">{w.word}</span>
                    {w.word_type && <WordTypeBadge type={w.word_type} />}
                    <span className="font-mono text-xs text-muted-foreground">{w.ipa}</span>
                    {w.source && <SourceBadge source={w.source} word={w.word} size="xs" />}
                    {w.topic && (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                        {w.topic}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-sm text-muted-foreground">{w.meaning_vn}</p>
                </div>
                <SpeakerButton text={w.word} size="sm" />
                <button
                  onClick={() => togglePriority(w.id, !w.priority)}
                  className={`rounded-full p-1.5 transition-colors ${
                    w.priority ? "text-accent" : "text-muted-foreground hover:text-accent"
                  }`}
                  aria-label="Ưu tiên"
                >
                  <Star className={`h-4 w-4 ${w.priority ? "fill-current" : ""}`} />
                </button>
                <button
                  onClick={() => remove(w.id)}
                  className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  aria-label="Xoá"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="table">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Không có từ nào khớp.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl bg-card shadow-[var(--shadow-card)]">
              <table className="w-full text-sm">
                <thead className="bg-secondary/60 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">Từ</th>
                    <th className="px-3 py-2 text-left font-semibold">Loại</th>
                    <th className="px-3 py-2 text-left font-semibold">IPA</th>
                    <th className="px-3 py-2 text-left font-semibold">Nghĩa</th>
                    <th className="px-3 py-2 text-left font-semibold">Ví dụ</th>
                    <th className="px-3 py-2 text-left font-semibold">Chủ đề</th>
                    <th className="px-3 py-2 text-left font-semibold">Nguồn</th>
                    <th className="px-3 py-2 text-left font-semibold">Nghe</th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((w) => (
                    <tr key={w.id} className="align-top hover:bg-secondary/30">
                      <td className="px-3 py-2 font-bold text-foreground">
                        <div className="flex items-center gap-1.5">
                          {w.priority && <Star className="h-3 w-3 fill-current text-accent" />}
                          {w.word}
                        </div>
                      </td>
                      <td className="px-3 py-2">{w.word_type && <WordTypeBadge type={w.word_type} />}</td>
                      <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{w.ipa}</td>
                      <td className="px-3 py-2 text-foreground">{w.meaning_vn}</td>
                      <td className="max-w-[18rem] px-3 py-2 text-xs text-muted-foreground">
                        {(w.example_en || "").replace(/\*\*/g, "")}
                      </td>
                      <td className="px-3 py-2 text-xs">
                        {w.topic ? (
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary">
                            {w.topic}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {w.source ? (
                          <SourceBadge source={w.source} word={w.word} size="xs" />
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <SpeakerButton text={w.word} size="sm" />
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => togglePriority(w.id, !w.priority)}
                            className={`rounded-full p-1.5 transition-colors ${
                              w.priority ? "text-accent" : "text-muted-foreground hover:text-accent"
                            }`}
                            aria-label="Ưu tiên"
                          >
                            <Star className={`h-4 w-4 ${w.priority ? "fill-current" : ""}`} />
                          </button>
                          <button
                            onClick={() => remove(w.id)}
                            className="rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                            aria-label="Xoá"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
