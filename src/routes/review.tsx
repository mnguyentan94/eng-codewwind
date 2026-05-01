import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Repeat, Sparkles, RotateCw, Check, Languages, Eye } from "lucide-react";
import { Input } from "@/components/ui/input";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { SpeakerButton } from "@/components/SpeakerButton";
import { WordTypeBadge } from "@/components/WordTypeBadge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/review")({
  component: () => (
    <AppShell>
      <ReviewPage />
    </AppShell>
  ),
});

type Card = {
  queue_id: string;
  vocab_id: string;
  word: string;
  ipa: string | null;
  word_type: string | null;
  meaning_vn: string | null;
  example_en: string | null;
  mnemonic_vi: string | null;
  ease_factor: number;
  interval_days: number;
  repetitions: number;
};

// SM-2: rating 0=Quên, 1=Khó, 2=Tốt, 3=Dễ
function sm2(card: Card, rating: number) {
  let { ease_factor: ef, interval_days: interval, repetitions: reps } = card;

  if (rating < 2) {
    // Quên hoặc Khó: reset về 1 ngày
    reps = 0;
    interval = 1;
  } else {
    reps += 1;
    if (reps === 1) {
      // Lần đầu đúng: 1 ngày (Tốt) hoặc 3 ngày (Dễ)
      interval = rating === 3 ? 3 : 1;
    } else if (reps === 2) {
      // Lần 2: 3 ngày (Tốt) hoặc 7 ngày (Dễ)
      interval = rating === 3 ? 7 : 3;
    } else {
      // Từ lần 3: nhân với ease_factor
      interval = Math.round(interval * ef);
    }
  }
  // q in SM-2 ∈ {0..5}; map our 0..3 -> {2,3,4,5}
  const q = [2, 3, 4, 5][rating];
  ef = Math.max(1.3, ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));

  const next = new Date();
  next.setDate(next.getDate() + interval);
  return {
    ease_factor: ef,
    interval_days: interval,
    repetitions: reps,
    next_review_date: next.toISOString().slice(0, 10),
    last_rating: rating,
  };
}

function ReviewPage() {
  const { user, refreshProfile } = useAuth();
  const [cards, setCards] = useState<Card[]>([]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reverseMode, setReverseMode] = useState(false);
  const [userGuess, setUserGuess] = useState("");
  const [guessResult, setGuessResult] = useState<"correct" | "wrong" | null>(null);
  const [loading, setLoading] = useState(true);
  const [doneCount, setDoneCount] = useState(0);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const today = new Date().toISOString().slice(0, 10);

    // Lấy từ đã ôn tập (repetitions > 0) trước
    const { data: reviewedData, error: error1 } = await supabase
      .from("review_queue")
      .select(
        `id, vocab_id, ease_factor, interval_days, repetitions,
         vocabulary_deck:vocab_id ( word, ipa, word_type, meaning_vn, example_en, mnemonic_vi )`,
      )
      .eq("user_id", user.id)
      .lte("next_review_date", today)
      .gt("repetitions", 0)
      .order("next_review_date", { ascending: true })
      .limit(30);

    if (error1) {
      toast.error("Không tải được hàng đợi");
      setLoading(false);
      return;
    }

    // Lấy từ mới (repetitions = 0), tối đa 10 từ/ngày
    const newCardsLimit = Math.max(0, 20 - (reviewedData?.length || 0));
    const { data: newData, error: error2 } = await supabase
      .from("review_queue")
      .select(
        `id, vocab_id, ease_factor, interval_days, repetitions,
         vocabulary_deck:vocab_id ( word, ipa, word_type, meaning_vn, example_en, mnemonic_vi )`,
      )
      .eq("user_id", user.id)
      .lte("next_review_date", today)
      .eq("repetitions", 0)
      .order("next_review_date", { ascending: true })
      .limit(newCardsLimit);

    if (error2) {
      toast.error("Không tải được hàng đợi");
      setLoading(false);
      return;
    }

    const data = [...(reviewedData || []), ...(newData || [])];

    type Row = {
      id: string;
      vocab_id: string;
      ease_factor: number;
      interval_days: number;
      repetitions: number;
      vocabulary_deck: {
        word: string;
        ipa: string | null;
        word_type: string | null;
        meaning_vn: string | null;
        example_en: string | null;
        mnemonic_vi: string | null;
      } | null;
    };

    const mapped: Card[] = ((data as unknown as Row[]) || [])
      .filter((r) => r.vocabulary_deck)
      .map((r) => ({
        queue_id: r.id,
        vocab_id: r.vocab_id,
        ease_factor: r.ease_factor,
        interval_days: r.interval_days,
        repetitions: r.repetitions,
        word: r.vocabulary_deck!.word,
        ipa: r.vocabulary_deck!.ipa,
        word_type: r.vocabulary_deck!.word_type,
        meaning_vn: r.vocabulary_deck!.meaning_vn,
        example_en: r.vocabulary_deck!.example_en,
        mnemonic_vi: r.vocabulary_deck!.mnemonic_vi,
      }));

    setCards(mapped);
    setIdx(0);
    setFlipped(false);
    setReverseMode(Math.random() < 0.4); // 40% reverse mode
    setUserGuess("");
    setGuessResult(null);
    setDoneCount(0);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const current = cards[idx];

  // Kiểm tra đáp án khi flip trong reverse mode
  useEffect(() => {
    if (flipped && reverseMode && userGuess.trim() && current) {
      const normalizedGuess = userGuess.trim().toLowerCase();
      const correctAnswer = current.word.toLowerCase();
      // Allow minor variations (with/without spaces, hyphens)
      const isCorrect = normalizedGuess === correctAnswer || 
                       normalizedGuess.replace(/[-\s]/g, '') === correctAnswer.replace(/[-\s]/g, '');
      setGuessResult(isCorrect ? "correct" : "wrong");
    }
  }, [flipped, reverseMode, userGuess, current]);

  const xpFor = (rating: number) => [0, 5, 10, 15][rating] ?? 0;

  const rate = async (rating: number) => {
    if (!current || !user) return;
    const update = sm2(current, rating);
    await supabase
      .from("review_queue")
      .update({
        ease_factor: update.ease_factor,
        interval_days: update.interval_days,
        repetitions: update.repetitions,
        next_review_date: update.next_review_date,
        last_rating: update.last_rating,
      })
      .eq("id", current.queue_id);

    // award XP + last_active
    const xp = xpFor(rating);
    if (xp > 0) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("xp, streak, last_active")
        .eq("id", user.id)
        .maybeSingle();
      const today = new Date().toISOString().slice(0, 10);
      const last = prof?.last_active;
      let nextStreak = prof?.streak ?? 0;
      if (last !== today) {
        const y = new Date();
        y.setDate(y.getDate() - 1);
        const yStr = y.toISOString().slice(0, 10);
        nextStreak = last === yStr ? nextStreak + 1 : 1;
      }
      await supabase
        .from("profiles")
        .update({ xp: (prof?.xp ?? 0) + xp, streak: nextStreak, last_active: today })
        .eq("id", user.id);
      refreshProfile();
    }

    setDoneCount((c) => c + 1);
    setFlipped(false);
    setReverseMode(Math.random() < 0.4);
    setUserGuess("");
    setGuessResult(null);
    setIdx((i) => i + 1);
  };

  const total = cards.length;
  const newCardsCount = useMemo(() => cards.filter(c => c.repetitions === 0).length, [cards]);
  const reviewCardsCount = useMemo(() => cards.filter(c => c.repetitions > 0).length, [cards]);
  const progress = useMemo(
    () => (total > 0 ? Math.round((doneCount / total) * 100) : 0),
    [doneCount, total],
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
      </div>
    );
  }

  if (total === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <Header />
        <div className="rounded-2xl bg-card p-8 text-center shadow-[var(--shadow-card)]">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[image:var(--gradient-primary)] text-primary-foreground">
            <Sparkles className="h-8 w-8" />
          </div>
          <h2 className="text-lg font-bold text-foreground">Hôm nay chưa có thẻ nào!</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Quay lại sau hoặc thêm từ mới vào deck để học.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button asChild>
              <Link to="/add">Thêm từ mới</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/deck">Xem deck</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!current) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <Header />
        <div className="rounded-2xl bg-card p-8 text-center shadow-[var(--shadow-card)]">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-success text-success-foreground">
            <Check className="h-8 w-8" />
          </div>
          <h2 className="text-lg font-bold text-foreground">Hoàn thành {doneCount} thẻ! 🎉</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {newCardsCount > 0 ? 
              `Bạn đã học ${newCardsCount} từ mới hôm nay. ` : 
              ""}
            {reviewCardsCount > 0 ? 
              `Ôn tập ${reviewCardsCount} từ đã học. ` : 
              ""}
            Tuyệt vời, hẹn gặp lại ngày mai!
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Button onClick={load} variant="outline" className="gap-2">
              <RotateCw className="h-4 w-4" /> Tải lại
            </Button>
            <Button asChild>
              <Link to="/">Về trang chủ</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:py-10">
      <Header />

      {/* progress */}
      <div className="mb-4 space-y-2">
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full bg-[image:var(--gradient-primary)] transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="font-medium">
            {doneCount}/{total}
          </span>
        </div>
        <div className="flex gap-3 text-xs">
          {newCardsCount > 0 && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">
              {newCardsCount} từ mới
            </span>
          )}
          {reviewCardsCount > 0 && (
            <span className="rounded-full bg-secondary px-2 py-0.5 text-secondary-foreground">
              {reviewCardsCount} ôn tập
            </span>
          )}
        </div>
      </div>

      {/* flashcard */}
      <div
        onClick={() => !reverseMode && setFlipped((f) => !f)}
        className="group relative min-h-[340px] cursor-pointer rounded-3xl bg-card p-6 shadow-[var(--shadow-elegant)] transition-transform active:scale-[0.99]"
        role="button"
        tabIndex={0}
        onKeyDown={(e) => !reverseMode && (e.key === " " || e.key === "Enter") && setFlipped((f) => !f)}
      >
        {/* Reverse Mode: Hiển thị nghĩa Việt, yêu cầu nhập từ Anh */}
        {reverseMode && !flipped ? (
          <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center">
            <div className="mb-3 flex items-center gap-2">
              <Languages className="h-4 w-4 text-primary" />
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">Chế độ ngược</span>
            </div>
            <p className="text-sm text-muted-foreground mb-2">Nghĩa tiếng Việt:</p>
            <h2 className="text-2xl font-bold text-foreground mb-6">{current.meaning_vn}</h2>
            
            <div className="w-full max-w-xs space-y-3">
              <Input
                value={userGuess}
                onChange={(e) => setUserGuess(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && userGuess.trim() && setFlipped(true)}
                placeholder="Nhập từ tiếng Anh..."
                className="text-center text-lg"
                autoFocus
              />
              <Button 
                onClick={(e) => { e.stopPropagation(); setFlipped(true); }}
                disabled={!userGuess.trim()}
                className="w-full gap-2"
              >
                <Eye className="h-4 w-4" /> Xem đáp án
              </Button>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Nhập từ tiếng Anh rồi bấm "Xem đáp án"
            </p>
          </div>
        ) : !flipped ? (
          <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center">
            <div className="mb-3 flex items-center gap-2">
              {current.word_type && <WordTypeBadge type={current.word_type} />}
              {current.repetitions === 0 ? (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">Từ mới</span>
              ) : (
                <span className="rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">Ôn tập lần {current.repetitions}</span>
              )}
            </div>
            <h2 className="text-4xl font-extrabold text-foreground md:text-5xl">{current.word}</h2>
            {current.ipa && (
              <div className="mt-2 font-mono text-sm text-muted-foreground">{current.ipa}</div>
            )}
            <div className="mt-4">
              <SpeakerButton text={current.word} />
            </div>
            <p className="mt-6 text-xs text-muted-foreground">
              Nhấn để xem nghĩa →
            </p>
          </div>
        ) : (
          <div className="animate-slide-up space-y-4">
            {/* Hiển thị kết quả đoán trong reverse mode */}
            {reverseMode && guessResult && (
              <div className={`rounded-xl p-3 text-center ${guessResult === "correct" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
                <div className="font-bold">
                  {guessResult === "correct" ? "✓ Chính xác!" : "✗ Chưa đúng"}
                </div>
                {guessResult === "wrong" && (
                  <div className="text-sm mt-1">Bạn nhập: "{userGuess}"</div>
                )}
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold text-foreground">{current.word}</span>
              {current.word_type && <WordTypeBadge type={current.word_type} />}
              <SpeakerButton text={current.word} size="sm" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-wide text-muted-foreground">Nghĩa</div>
              <div className="text-base font-semibold text-foreground">{current.meaning_vn}</div>
            </div>
            {current.example_en && (
              <div>
                <div className="text-xs uppercase tracking-wide text-muted-foreground">Ví dụ</div>
                <p
                  className="text-sm text-foreground"
                  dangerouslySetInnerHTML={{
                    __html: current.example_en.replace(
                      /\*\*(.+?)\*\*/g,
                      '<strong class="text-primary">$1</strong>',
                    ),
                  }}
                />
              </div>
            )}
            {current.mnemonic_vi && (
              <div className="rounded-xl bg-accent/10 p-3 text-sm text-foreground">
                💡 {current.mnemonic_vi}
              </div>
            )}
          </div>
        )}
      </div>

      {/* rating buttons */}
      {flipped && (
        <div className="mt-4 grid grid-cols-4 gap-2 animate-slide-up">
          <RateBtn label="Quên" sub="1d" color="destructive" onClick={() => rate(0)} />
          <RateBtn label="Khó" sub="1d" color="accent" onClick={() => rate(1)} />
          <RateBtn 
            label="Tốt" 
            sub={current.repetitions === 1 ? "3d" : current.repetitions >= 2 ? `${Math.round(current.interval_days * current.ease_factor)}d` : "1d"} 
            color="primary" 
            onClick={() => rate(2)} 
          />
          <RateBtn 
            label="Dễ" 
            sub={current.repetitions === 0 ? "3d" : current.repetitions === 1 ? "7d" : `${Math.round(current.interval_days * current.ease_factor * 1.3)}d`} 
            color="success" 
            onClick={() => rate(3)} 
          />
        </div>
      )}
      {!flipped && (
        <button
          onClick={() => setFlipped(true)}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 font-semibold text-primary-foreground shadow-[var(--shadow-elegant)]"
        >
          Xem đáp án
        </button>
      )}
    </div>
  );
}

function Header() {
  return (
    <div className="mb-4 flex items-center gap-2">
      <Repeat className="h-6 w-6 text-primary" />
      <h1 className="text-2xl font-bold text-foreground md:text-3xl">Ôn tập</h1>
    </div>
  );
}

function RateBtn({
  label,
  sub,
  color,
  onClick,
}: {
  label: string;
  sub: string;
  color: "destructive" | "accent" | "primary" | "success";
  onClick: () => void;
}) {
  const map: Record<string, string> = {
    destructive: "bg-destructive text-destructive-foreground",
    accent: "bg-accent text-accent-foreground",
    primary: "bg-primary text-primary-foreground",
    success: "bg-success text-success-foreground",
  };
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-center rounded-xl py-3 font-semibold shadow-[var(--shadow-card)] transition-transform active:scale-95 ${map[color]}`}
    >
      <span className="text-sm">{label}</span>
      <span className="text-[10px] opacity-80">{sub}</span>
    </button>
  );
}
