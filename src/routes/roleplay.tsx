import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, Sparkles, Check, RotateCw, Mic } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { roleplayChat, roleplayFeedback, type RoleplayFeedback } from "@/server/ai.functions";
import { getProviderKeyList } from "@/lib/userApiKey";
import { toast } from "sonner";
import { VoicePanel, isVoiceSupported } from "@/components/VoicePanel";

export const Route = createFileRoute("/roleplay")({
  component: () => (
    <AppShell>
      <RoleplayPage />
    </AppShell>
  ),
});

const SCENARIOS = [
  { id: "interview", title: "Phỏng vấn xin việc", emoji: "💼", desc: "Vai nhà tuyển dụng" },
  { id: "cafe", title: "Gọi đồ ở quán cà phê", emoji: "☕", desc: "Vai barista thân thiện" },
  { id: "negotiate", title: "Đàm phán hợp đồng", emoji: "🤝", desc: "Vai đối tác kinh doanh" },
  { id: "travel", title: "Hỏi đường khi du lịch", emoji: "🗺️", desc: "Vai người dân địa phương" },
  { id: "doctor", title: "Khám bác sĩ", emoji: "🏥", desc: "Vai bác sĩ tận tâm" },
  { id: "ielts", title: "IELTS Speaking Part 2", emoji: "🎓", desc: "Vai giám khảo IELTS" },
  { id: "custom", title: "Tùy chỉnh", emoji: "✨", desc: "Nhập chủ đề của bạn" },
] as const;

type Msg = { role: "user" | "assistant"; content: string };

function RoleplayPage() {
  const { user } = useAuth();
  const [scenarioId, setScenarioId] = useState<string | null>(null);
  const [customTopic, setCustomTopic] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [targetWords, setTargetWords] = useState<string[]>([]);
  const [finished, setFinished] = useState<RoleplayFeedback | null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const voiceSupported = isVoiceSupported();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("vocabulary_deck")
      .select("word")
      .eq("user_id", user.id)
      .order("priority", { ascending: false })
      .limit(15)
      .then(({ data }) => {
        setTargetWords(((data as { word: string }[]) || []).map((r) => r.word));
      });
  }, [user]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const scenario = SCENARIOS.find((s) => s.id === scenarioId);

  const startScenario = async (id: string) => {
    const sc = SCENARIOS.find((s) => s.id === id);
    if (!sc) return;
    
    // For custom topic, validate input first
    if (id === "custom" && !customTopic.trim()) {
      toast.error("Vui lòng nhập chủ đề");
      return;
    }
    
    setScenarioId(id);
    setMessages([]);
    setFinished(null);
    setBusy(true);
    
    const scenarioTitle = id === "custom" ? customTopic.trim() : sc.title;
    
    const res = await roleplayChat({
      data: {
        scenario: scenarioTitle,
        target_words: targetWords,
        history: [{ role: "user", content: "Hello, let's start." }],
        userApiKeys: getProviderKeyList(),
      },
    });
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setMessages([{ role: "assistant", content: res.reply }]);
  };

  const sendText = async (textRaw: string) => {
    const text = textRaw.trim();
    if (!text || !scenario || busy) return;
    const next: Msg[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setBusy(true);
    
    const scenarioTitle = scenarioId === "custom" ? customTopic.trim() : scenario.title;
    
    const res = await roleplayChat({
      data: { scenario: scenarioTitle, target_words: targetWords, history: next, userApiKeys: getProviderKeyList() },
    });
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setMessages([...next, { role: "assistant", content: res.reply }]);
  };

  const send = async () => {
    const text = input.trim();
    if (!text) return;
    setInput("");
    await sendText(text);
  };

  const finish = async () => {
    if (!scenario || !user || messages.length < 2) return;
    setBusy(true);
    
    const scenarioTitle = scenarioId === "custom" ? customTopic.trim() : scenario.title;
    
    const res = await roleplayFeedback({
      data: { scenario: scenarioTitle, target_words: targetWords, conversation: messages, userApiKeys: getProviderKeyList() },
    });
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setFinished(res.data);
    // Debug: log grammar_vn to see actual data structure
    console.log("grammar_vn:", res.data.grammar_vn);
    console.log("grammar_vn type:", typeof res.data.grammar_vn, Array.isArray(res.data.grammar_vn));
    const dbScenarioTitle = scenarioId === "custom" ? customTopic.trim() : scenario.title;
    await supabase.from("roleplay_sessions").insert({
      user_id: user.id,
      scenario: dbScenarioTitle,
      conversation: messages,
      words_used: res.data.words_used,
      ai_feedback: res.data.summary_vn,
    });
    // award XP
    const xp = Math.round(res.data.score / 10);
    const { data: prof } = await supabase
      .from("profiles")
      .select("xp")
      .eq("id", user.id)
      .maybeSingle();
    await supabase
      .from("profiles")
      .update({ xp: (prof?.xp ?? 0) + xp })
      .eq("id", user.id);
  };

  const reset = () => {
    setScenarioId(null);
    setCustomTopic("");
    setMessages([]);
    setFinished(null);
    setInput("");
  };

  // Scenario picker
  if (!scenarioId) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-6 md:py-10">
        <div className="mb-4 flex items-center gap-2">
          <MessageCircle className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold text-foreground md:text-3xl">Hội thoại với AI</h1>
        </div>
        <p className="mb-4 text-sm text-muted-foreground">
          Chọn một kịch bản. AI sẽ vào vai và trò chuyện cùng bạn — cố gắng dùng các từ trong deck nhé!
        </p>
        {targetWords.length === 0 && (
          <div className="mb-4 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
            Chưa có từ nào trong deck.{" "}
            <Link to="/add" className="font-semibold text-primary underline">
              Thêm từ
            </Link>{" "}
            để AI ưu tiên gợi ý.
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {SCENARIOS.map((s) => (
            <button
              key={s.id}
              onClick={() => startScenario(s.id)}
              className="flex items-start gap-3 rounded-2xl border-2 border-border bg-card p-4 text-left shadow-[var(--shadow-card)] transition-all hover:border-primary hover:shadow-[var(--shadow-elegant)]"
            >
              <div className="text-3xl">{s.emoji}</div>
              <div>
                <div className="font-semibold text-foreground">{s.title}</div>
                <div className="text-xs text-muted-foreground">{s.desc}</div>
              </div>
            </button>
          ))}
        </div>

        {/* Custom Topic Input */}
        <div className="mt-4 rounded-2xl border-2 border-dashed border-border bg-card p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground mb-2">
            <Sparkles className="h-4 w-4 text-primary" />
            Hoặc nhập chủ đề tùy chỉnh
          </div>
          <div className="flex gap-2">
            <Input
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && startScenario("custom")}
              placeholder="vd: Nói chuyện với đồng nghiệp về dự án mới..."
              className="flex-1"
            />
            <Button 
              onClick={() => startScenario("custom")} 
              disabled={!customTopic.trim() || busy}
              className="gap-2"
            >
              <Sparkles className="h-4 w-4" /> Bắt đầu
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            AI sẽ vào vai và tạo kịch bản dựa trên chủ đề bạn nhập
          </p>
        </div>
      </div>
    );
  }

  // Feedback
  if (finished) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-6 md:py-10">
        <div className="rounded-2xl bg-card p-6 shadow-[var(--shadow-elegant)]">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[image:var(--gradient-primary)] text-primary-foreground">
              <Sparkles className="h-7 w-7" />
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Điểm số</div>
              <div className="text-3xl font-extrabold text-foreground">{finished.score}/100</div>
            </div>
          </div>
          <p className="mt-4 text-sm text-foreground">{finished.summary_vn}</p>

          {finished.strengths_vn.length > 0 && (
            <div className="mt-4">
              <h3 className="mb-2 text-sm font-bold text-success">✓ Điểm mạnh</h3>
              <ul className="space-y-1 text-sm text-foreground">
                {finished.strengths_vn.map((s, i) => (
                  <li key={i}>• {s}</li>
                ))}
              </ul>
            </div>
          )}
          {finished.improvements_vn.length > 0 && (
            <div className="mt-4">
              <h3 className="mb-2 text-sm font-bold text-accent">↗ Cải thiện</h3>
              <ul className="space-y-1 text-sm text-foreground">
                {finished.improvements_vn.map((s, i) => (
                  <li key={i}>• {s}</li>
                ))}
              </ul>
            </div>
          )}
          {finished.grammar_vn && finished.grammar_vn.length > 0 && (
            <div className="mt-4 rounded-xl bg-destructive/5 p-4 border border-destructive/10">
              <h3 className="mb-2 text-sm font-bold text-destructive">📝 Nhận xét ngữ pháp</h3>
              <ul className="space-y-2 text-sm text-foreground">
                {finished.grammar_vn.map((g, i) => {
                  const text = typeof g === 'string' ? g : JSON.stringify(g);
                  return (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-destructive mt-0.5">•</span>
                      <span>{text}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {finished.words_used.length > 0 && (
            <div className="mt-4">
              <h3 className="mb-2 text-sm font-bold text-primary">Từ đã dùng</h3>
              <div className="flex flex-wrap gap-1.5">
                {finished.words_used.map((w) => (
                  <span
                    key={w}
                    className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary"
                  >
                    {w}
                  </span>
                ))}
              </div>
            </div>
          )}
          <Button onClick={reset} className="mt-6 w-full gap-2">
            <RotateCw className="h-4 w-4" /> Kịch bản mới
          </Button>
        </div>
      </div>
    );
  }

  // Chat
  const displayTitle = scenarioId === "custom" ? customTopic.trim() : scenario?.title;
  const displayEmoji = scenarioId === "custom" ? "✨" : scenario?.emoji;
  
  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-2xl flex-col px-4 py-4 md:h-[calc(100vh-3rem)] md:py-6">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{displayEmoji}</span>
          <div className="max-w-[200px] sm:max-w-[300px]">
            <div className="font-bold text-foreground truncate" title={displayTitle}>{displayTitle}</div>
            <div className="text-xs text-muted-foreground">{messages.length} tin nhắn</div>
          </div>
        </div>
        <Button onClick={reset} variant="ghost" size="sm">
          Đổi
        </Button>
      </div>

      {targetWords.length > 0 && (
        <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
          {targetWords.slice(0, 10).map((w) => {
            const used = messages.some(
              (m) => m.role === "user" && m.content.toLowerCase().includes(w.toLowerCase()),
            );
            return (
              <span
                key={w}
                className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                  used
                    ? "bg-success text-success-foreground"
                    : "bg-secondary text-secondary-foreground"
                }`}
              >
                {used && <Check className="mr-1 inline h-3 w-3" />}
                {w}
              </span>
            );
          })}
        </div>
      )}

      <div
        ref={scrollRef}
        className="flex-1 space-y-3 overflow-y-auto rounded-2xl bg-card p-4 shadow-[var(--shadow-card)]"
      >
        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[80%] animate-slide-up rounded-2xl px-4 py-2.5 text-sm ${
                m.role === "user"
                  ? "rounded-br-sm bg-primary text-primary-foreground"
                  : "rounded-bl-sm bg-secondary text-secondary-foreground"
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex justify-start">
            <div className="rounded-2xl rounded-bl-sm bg-secondary px-4 py-2.5">
              <div className="flex gap-1">
                <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground" />
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-3">
        {voiceOpen && (
          <VoicePanel
            onClose={() => setVoiceOpen(false)}
            onSend={(text) => { void sendText(text); }}
          />
        )}
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), send())}
            placeholder="Reply in English…"
            disabled={busy}
            className="flex-1"
          />
          {voiceSupported && (
            <Button
              onClick={() => setVoiceOpen((v) => !v)}
              variant={voiceOpen ? "default" : "outline"}
              size="icon"
              title="Voice input"
            >
              <Mic className="h-4 w-4" />
            </Button>
          )}
          <Button onClick={send} disabled={busy || !input.trim()} size="icon">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
      {messages.length >= 4 && (
        <Button onClick={finish} variant="outline" className="mt-2 w-full gap-2" disabled={busy}>
          <Sparkles className="h-4 w-4" /> Kết thúc & nhận đánh giá
        </Button>
      )}
    </div>
  );
}