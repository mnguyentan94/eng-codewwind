import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Sparkles, Wand2, Tag, Type } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { VocabRow, type VocabRowData } from "@/components/VocabRow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { lookupWord, generateWordsByTopic } from "@/server/ai.functions";
import { getProviderKeyList } from "@/lib/userApiKey";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";

export const Route = createFileRoute("/add")({
  component: () => (
    <AppShell>
      <AddPage />
    </AppShell>
  ),
});

function AddPage() {
  const { user } = useAuth();
  const [single, setSingle] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [topic, setTopic] = useState("");
  const [topicCount, setTopicCount] = useState(10);
  const [topicLevel, setTopicLevel] = useState<"beginner" | "intermediate" | "advanced">("intermediate");
  // Topic to attach when saving (for the "by topic" tab)
  const [activeTopic, setActiveTopic] = useState<string | null>(null);
  const [rows, setRows] = useState<VocabRowData[]>([]);
  const [busy, setBusy] = useState(false);

  const bulkWords = bulkText
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  const lookupOne = async (word: string, idx: number, attachTopic?: string | null) => {
    const w = word.trim().toLowerCase();
    if (!w) return;
    const keys = getProviderKeyList();
    console.log("[lookupOne] Keys being sent:", keys.map(k => ({ provider: k.provider, keyLen: k.key?.length, keyStart: k.key?.slice(0, 8) })));
    const res = await lookupWord({ data: { word: w, userApiKeys: keys } });
    if (!res.ok) {
      setRows((prev) => {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], loading: false, error: res.error };
        return copy;
      });
      return;
    }
    const d = res.data;
    // Save to DB
    let savedId: string | undefined;
    if (user) {
      const { data: saved, error } = await supabase
        .from("vocabulary_deck")
        .upsert(
          {
            user_id: user.id,
            word: d.word.toLowerCase(),
            ipa: d.ipa,
            word_type: d.word_type,
            meaning_vn: d.meaning_vn,
            example_en: d.example_en,
            context_vn: d.context_vn,
            related_words: d.related_words,
            mnemonic_vi: d.mnemonic_vi,
            image_prompt: d.image_prompt,
            source: d.source,
            ...(attachTopic ? { topic: attachTopic } : {}),
          },
          { onConflict: "user_id,word" },
        )
        .select("id, priority")
        .maybeSingle();
      if (!error && saved) {
        savedId = saved.id;
        // Add to review queue with initial SM-2 values
        const today = new Date().toISOString().slice(0, 10);
        await supabase
          .from("review_queue")
          .upsert(
            { 
              user_id: user.id, 
              vocab_id: saved.id,
              ease_factor: 2.5,
              interval_days: 0,
              repetitions: 0,
              next_review_date: today,
              last_rating: null,
            },
            { onConflict: "user_id,vocab_id", ignoreDuplicates: true },
          );
      }
    }
    setRows((prev) => {
      const copy = [...prev];
      copy[idx] = { ...d, id: savedId, topic: attachTopic ?? undefined, loading: false };
      return copy;
    });
  };

  const handleSingle = async () => {
    const w = single.trim();
    if (!w) return;
    setSingle("");
    setRows((prev) => [
      blankRow(w),
      ...prev,
    ]);
    setBusy(true);
    await lookupOne(w, 0);
    setBusy(false);
  };

  const handleBulk = async () => {
    const words = bulkWords.slice(0, 50);
    if (!words.length) return;
    setBulkText("");
    const placeholders: VocabRowData[] = words.map((w) => blankRow(w));
    setRows((prev) => [...placeholders, ...prev]);
    setBusy(true);
    for (let i = 0; i < words.length; i++) {
      // sequential
      // eslint-disable-next-line no-await-in-loop
      await lookupOne(words[i], i);
    }
    setBusy(false);
    toast.success(`Đã tra ${words.length} từ!`);
  };

  const handleTopic = async () => {
    const t = topic.trim();
    if (!t) return;
    setBusy(true);
    setActiveTopic(t);
    toast.info(`Đang tạo ${topicCount} từ về "${t}"...`);
    const keys = getProviderKeyList();
    console.log("[handleTopic] Keys being sent:", keys.map(k => ({ provider: k.provider, keyLen: k.key?.length, keyStart: k.key?.slice(0, 8) })));
    const gen = await generateWordsByTopic({
      data: { topic: t, count: topicCount, level: topicLevel, userApiKeys: keys },
    });
    if (!gen.ok) {
      toast.error(gen.error);
      setBusy(false);
      return;
    }
    const words = gen.words;
    const placeholders: VocabRowData[] = words.map((w) => ({ ...blankRow(w), topic: t }));
    setRows((prev) => [...placeholders, ...prev]);
    for (let i = 0; i < words.length; i++) {
      // sequential
      // eslint-disable-next-line no-await-in-loop
      await lookupOne(words[i], i, t);
    }
    setBusy(false);
    toast.success(`Đã thêm ${words.length} từ về "${t}"!`);
  };

  const handleLookupRelated = async (w: string) => {
    setSingle("");
    setRows((prev) => [
      blankRow(w),
      ...prev,
    ]);
    await lookupOne(w, 0, activeTopic);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 md:py-10">
      <div className="mb-6">
        <div className="mb-1 flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          <h1 className="text-2xl font-bold text-foreground md:text-3xl">Thêm từ vựng</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Nhập từ tiếng Anh hoặc tiếng Việt — AI dựa trên từ điển Cambridge / Oxford, kèm IPA, ví dụ, mnemonic
        </p>
      </div>

      <Tabs defaultValue="single" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="single" className="gap-1.5">
            <Type className="h-3.5 w-3.5" /> Một từ
          </TabsTrigger>
          <TabsTrigger value="bulk" className="gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> Hàng loạt
          </TabsTrigger>
          <TabsTrigger value="topic" className="gap-1.5">
            <Tag className="h-3.5 w-3.5" /> Theo chủ đề
          </TabsTrigger>
        </TabsList>

        <TabsContent value="single">
          <div className="rounded-2xl bg-card p-4 shadow-[var(--shadow-card)]">
            <div className="flex flex-col gap-3 sm:flex-row">
              <Input
                value={single}
                onChange={(e) => setSingle(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSingle()}
                placeholder="Nhập từ tiếng Anh hoặc tiếng Việt..."
                className="flex-1 text-base"
                disabled={busy}
              />
              <Button onClick={handleSingle} disabled={busy || !single.trim()} size="lg" className="gap-2">
                <Sparkles className="h-4 w-4" /> Tra từ AI
              </Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="bulk">
          <div className="rounded-2xl bg-card p-4 shadow-[var(--shadow-card)]">
            <label className="mb-2 block text-sm font-medium text-foreground">
              Nhập mỗi từ một dòng (tối đa 50 từ):
            </label>
            <Textarea
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={"negotiate\nproposal\ndeadline\n..."}
              rows={8}
              className="font-mono text-sm"
              disabled={busy}
            />
            <div className="mt-3 flex items-center justify-between">
              <span className={`text-sm ${bulkWords.length > 50 ? "text-destructive" : "text-muted-foreground"}`}>
                {bulkWords.length}/50 từ
              </span>
              <Button
                onClick={handleBulk}
                disabled={busy || !bulkWords.length || bulkWords.length > 50}
                className="gap-2"
              >
                <Sparkles className="h-4 w-4" /> Tra tất cả
              </Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="topic">
          <div className="rounded-2xl bg-card p-4 shadow-[var(--shadow-card)]">
            <label className="mb-1.5 block text-sm font-medium text-foreground">
              Chủ đề (vd: <em>Business Meetings</em>, <em>Travel</em>, <em>IELTS Environment</em>):
            </label>
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !busy && topic.trim() && handleTopic()}
              placeholder="Nhập chủ đề bạn muốn học..."
              disabled={busy}
            />

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Số từ: {topicCount}
                </label>
                <input
                  type="range"
                  min={3}
                  max={30}
                  step={1}
                  value={topicCount}
                  onChange={(e) => setTopicCount(Number(e.target.value))}
                  disabled={busy}
                  className="w-full accent-primary"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Trình độ
                </label>
                <div className="flex gap-1.5">
                  {(["beginner", "intermediate", "advanced"] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setTopicLevel(lvl)}
                      disabled={busy}
                      className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium capitalize transition-colors ${
                        topicLevel === lvl
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-secondary-foreground hover:bg-secondary/70"
                      }`}
                    >
                      {lvl === "beginner" ? "Cơ bản" : lvl === "intermediate" ? "Trung cấp" : "Nâng cao"}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <Button
              onClick={handleTopic}
              disabled={busy || !topic.trim()}
              size="lg"
              className="mt-4 w-full gap-2"
            >
              <Wand2 className="h-4 w-4" /> Tạo {topicCount} từ về chủ đề này
            </Button>
            <p className="mt-2 text-xs text-muted-foreground">
              AI sẽ chọn từ phù hợp trình độ, có trong từ điển Cambridge/Oxford, rồi tra chi tiết từng từ.
            </p>
          </div>
        </TabsContent>
      </Tabs>

      <div className="mt-6 space-y-3">
        {rows.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center">
            <Sparkles className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Chưa có từ nào. Nhập từ ở trên để bắt đầu!
            </p>
          </div>
        )}
        {rows.map((r, i) => (
          <VocabRow key={`${r.word}-${i}`} data={r} index={i} onLookupRelated={handleLookupRelated} />
        ))}
      </div>
    </div>
  );
}

function blankRow(word: string): VocabRowData {
  return {
    word,
    ipa: "",
    word_type: "",
    meaning_vn: "",
    example_en: "",
    context_vn: "",
    related_words: [],
    mnemonic_vi: "",
    image_prompt: "",
    loading: true,
  };
}