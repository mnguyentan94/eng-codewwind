import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { PenLine, Sparkles, RotateCw, Check, X, BookOpen, Tag } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { generateGapfill, type GapfillResult } from "@/server/ai.functions";
import { getProviderKeyList } from "@/lib/userApiKey";
import { toast } from "sonner";

export const Route = createFileRoute("/gapfill")({
  component: () => (
    <AppShell>
      <GapfillPage />
    </AppShell>
  ),
});

type Word = {
  id: string;
  word: string;
  topic: string | null;
};

function GapfillPage() {
  const { user } = useAuth();
  const [deck, setDeck] = useState<Word[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<string>("all");
  const [busy, setBusy] = useState(false);
  const [exercise, setExercise] = useState<GapfillResult | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [result, setResult] = useState<{ correct: number; total: number; details: boolean[] } | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("vocabulary_deck")
      .select("id, word, topic")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => setDeck((data as Word[]) || []));
  }, [user]);

  const allTopics = useMemo(() => {
    const set = new Set<string>();
    let hasUntagged = false;
    deck.forEach((w) => {
      if (w.topic) set.add(w.topic);
      else hasUntagged = true;
    });
    const list = Array.from(set).sort();
    if (hasUntagged) list.unshift("(chưa có chủ đề)");
    return list;
  }, [deck]);

  const getFilteredWords = () => {
    if (selectedTopic === "all") return deck;
    if (selectedTopic === "(chưa có chủ đề)") return deck.filter(w => !w.topic);
    return deck.filter(w => w.topic === selectedTopic);
  };

  const start = async () => {
    if (!user) return;
    const filtered = getFilteredWords();
    if (filtered.length < 3) {
      toast.error(selectedTopic === "all" 
        ? "Cần ít nhất 3 từ trong deck" 
        : `Chủ đề "${selectedTopic}" cần ít nhất 3 từ`
      );
      return;
    }
    setBusy(true);
    setResult(null);
    setExercise(null);
    // pick 5-7 random words from filtered list
    const count = Math.min(filtered.length, 5 + Math.floor(Math.random() * 3));
    const shuffled = [...filtered].sort(() => Math.random() - 0.5).slice(0, count);
    const words = shuffled.map((w) => w.word);

    const keys = getProviderKeyList();
    console.log("[Gapfill] Keys being sent:", keys.map(k => ({ provider: k.provider, keyLen: k.key?.length, keyStart: k.key?.slice(0, 8) })));
    const res = await generateGapfill({ data: { words, userApiKeys: keys } });
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setExercise(res.data);
    setAnswers(new Array(res.data.answers.length).fill(""));
  };

  const submit = async () => {
    if (!exercise || !user) return;
    const details = exercise.answers.map(
      (a, i) => (answers[i] || "").trim().toLowerCase() === a.toLowerCase(),
    );
    const correct = details.filter(Boolean).length;
    const score = Math.round((correct / exercise.answers.length) * 100);
    setResult({ correct, total: exercise.answers.length, details });

    await supabase.from("gapfill_sessions").insert({
      user_id: user.id,
      score,
      words_used: exercise.answers,
    });

    // award XP
    const xp = correct * 3;
    if (xp > 0) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("xp")
        .eq("id", user.id)
        .maybeSingle();
      await supabase
        .from("profiles")
        .update({ xp: (prof?.xp ?? 0) + xp })
        .eq("id", user.id);
    }
  };

  // Render paragraph with input fields
  const renderParagraph = () => {
    if (!exercise) return null;
    const parts = exercise.paragraph.split(/(\{\d+\})/g);
    return (
      <p className="text-base leading-loose text-foreground">
        {parts.map((part, i) => {
          const m = part.match(/^\{(\d+)\}$/);
          if (m) {
            const idx = parseInt(m[1], 10) - 1;
            const isRight = result?.details[idx];
            return (
              <input
                key={i}
                value={answers[idx] || ""}
                onChange={(e) => {
                  const next = [...answers];
                  next[idx] = e.target.value;
                  setAnswers(next);
                }}
                disabled={!!result}
                placeholder={exercise.hints_vn[idx] || `?`}
                className={`mx-1 inline-block min-w-[110px] rounded-md border-b-2 bg-transparent px-2 py-0.5 text-center font-semibold focus:outline-none ${
                  result
                    ? isRight
                      ? "border-success text-success"
                      : "border-destructive text-destructive"
                    : "border-primary text-primary"
                }`}
              />
            );
          }
          return <span key={i}>{part}</span>;
        })}
      </p>
    );
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:py-10">
      <div className="mb-4 flex items-center gap-2">
        <PenLine className="h-6 w-6 text-primary" />
        <h1 className="text-2xl font-bold text-foreground md:text-3xl">Điền từ</h1>
      </div>

      {!exercise && !busy && (
        <div className="rounded-2xl bg-card p-6 shadow-[var(--shadow-card)]">
          <p className="text-sm text-muted-foreground">
            AI sẽ tạo một đoạn văn ngắn dùng các từ trong deck của bạn. Hãy điền đúng từ vào chỗ trống.
          </p>
          
          {/* Topic Selector */}
          {allTopics.length > 0 && (
            <div className="mt-4 rounded-xl border border-border bg-secondary/30 p-4">
              <div className="flex items-center gap-2 mb-2 text-sm font-medium text-foreground">
                <Tag className="h-4 w-4 text-primary" />
                Chọn chủ đề
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setSelectedTopic("all")}
                  className={`rounded-full px-3 py-1.5 text-sm transition-colors ${
                    selectedTopic === "all"
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                  }`}
                >
                  Tất cả ({deck.length})
                </button>
                {allTopics.map((topic) => {
                  const count = topic === "(chưa có chủ đề)" 
                    ? deck.filter(w => !w.topic).length 
                    : deck.filter(w => w.topic === topic).length;
                  return (
                    <button
                      key={topic}
                      onClick={() => setSelectedTopic(topic)}
                      className={`rounded-full px-3 py-1.5 text-sm transition-colors ${
                        selectedTopic === topic
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                      }`}
                    >
                      {topic} ({count})
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="text-sm text-muted-foreground">
              {selectedTopic === "all" ? (
                <>Deck hiện có <strong className="text-foreground">{deck.length}</strong> từ</>
              ) : (
                <>Chủ đề "<strong className="text-foreground">{selectedTopic}</strong>" có {getFilteredWords().length} từ</>
              )}
            </span>
            <Button 
              onClick={start} 
              disabled={getFilteredWords().length < 3} 
              className="gap-2"
            >
              <Sparkles className="h-4 w-4" /> Tạo bài tập
            </Button>
            {getFilteredWords().length < 3 && (
              <Button asChild variant="outline">
                <Link to="/add">Thêm từ</Link>
              </Button>
            )}
          </div>
        </div>
      )}

      {busy && (
        <div className="rounded-2xl bg-card p-8 text-center shadow-[var(--shadow-card)]">
          <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">AI đang viết bài tập…</p>
        </div>
      )}

      {exercise && (
        <div className="space-y-4">
          {selectedTopic !== "all" && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <BookOpen className="h-4 w-4" />
              Chủ đề: <span className="font-medium text-foreground">{selectedTopic}</span>
            </div>
          )}
          <div className="rounded-2xl bg-card p-6 shadow-[var(--shadow-card)]">
            {renderParagraph()}
          </div>

          {!result ? (
            <div className="flex gap-2">
              <Button onClick={submit} className="flex-1 gap-2" disabled={answers.some((a) => !a.trim())}>
                <Check className="h-4 w-4" /> Nộp bài
              </Button>
              <Button onClick={start} variant="outline" className="gap-2">
                <RotateCw className="h-4 w-4" /> Bài khác
              </Button>
            </div>
          ) : (
            <div className="rounded-2xl bg-card p-5 shadow-[var(--shadow-card)]">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-full ${
                    result.correct === result.total
                      ? "bg-success text-success-foreground"
                      : "bg-accent text-accent-foreground"
                  }`}
                >
                  {result.correct === result.total ? <Check className="h-6 w-6" /> : <X className="h-6 w-6" />}
                </div>
                <div>
                  <div className="text-lg font-bold text-foreground">
                    {result.correct}/{result.total} đúng
                  </div>
                  <div className="text-xs text-muted-foreground">+{result.correct * 3} XP</div>
                </div>
              </div>
              <div className="mt-4 space-y-1 text-sm">
                {exercise.answers.map((a, i) => (
                  <div key={i} className="flex items-center gap-2">
                    {result.details[i] ? (
                      <Check className="h-4 w-4 text-success" />
                    ) : (
                      <X className="h-4 w-4 text-destructive" />
                    )}
                    <span className="text-muted-foreground">Chỗ {i + 1}:</span>
                    <span className="font-mono font-semibold text-foreground">{a}</span>
                    {!result.details[i] && answers[i] && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        (bạn nhập: <span className="font-mono">{answers[i]}</span>)
                      </span>
                    )}
                  </div>
                ))}
              </div>
              <Button onClick={start} className="mt-4 w-full gap-2">
                <RotateCw className="h-4 w-4" /> Bài tiếp theo
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}