import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Flame, Star, BookOpen, Repeat, CheckCircle2, Sparkles, Library, PenLine, MessageCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  component: () => (
    <AppShell>
      <Dashboard />
    </AppShell>
  ),
});

type Stats = {
  total: number;
  dueToday: number;
  upcoming: { date: string; label: string; count: number }[];
};

function todayLabel() {
  const d = new Date();
  const h = d.getHours();
  if (h < 12) return "Chào buổi sáng";
  if (h < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}

function Dashboard() {
  const { user, profile } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { count: total } = await supabase
        .from("vocabulary_deck")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id);

      const today = new Date().toISOString().slice(0, 10);
      const { count: dueToday } = await supabase
        .from("review_queue")
        .select("*", { count: "exact", head: true })
        .eq("user_id", user.id)
        .lte("next_review_date", today);

      // 7 day upcoming
      const dates: string[] = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date();
        d.setDate(d.getDate() + i);
        dates.push(d.toISOString().slice(0, 10));
      }
      const { data: queue } = await supabase
        .from("review_queue")
        .select("next_review_date")
        .eq("user_id", user.id)
        .lte("next_review_date", dates[6]);
      const counts: Record<string, number> = {};
      (queue || []).forEach((r) => {
        const k = r.next_review_date < today ? today : r.next_review_date;
        counts[k] = (counts[k] || 0) + 1;
      });
      const labels = ["Hôm nay", "Ngày mai", "T2", "T3", "T4", "T5", "T6"];
      const upcoming = dates.map((d, i) => ({
        date: d,
        label: i < 2 ? labels[i] : new Date(d).toLocaleDateString("vi-VN", { weekday: "short" }),
        count: counts[d] || 0,
      }));

      setStats({ total: total || 0, dueToday: dueToday || 0, upcoming });
    })();
  }, [user]);

  const maxBar = Math.max(1, ...(stats?.upcoming.map((u) => u.count) || [1]));

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 md:py-10">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground md:text-3xl">
          {todayLabel()}, {profile?.name || "bạn"} 👋
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {profile?.learning_path === "business" ? "Tiếng Anh Công Sở" : "Luyện IELTS / TOEIC"}
        </p>
      </div>

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="flex items-center gap-2 rounded-2xl bg-card px-4 py-2 shadow-[var(--shadow-card)]">
          <Flame className="h-5 w-5 text-accent" />
          <span className="text-sm font-semibold text-foreground">Streak: {profile?.streak ?? 0} ngày</span>
        </div>
        <div className="flex items-center gap-2 rounded-2xl bg-card px-4 py-2 shadow-[var(--shadow-card)]">
          <Star className="h-5 w-5 text-accent" />
          <span className="text-sm font-semibold text-foreground">XP: {profile?.xp ?? 0}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <StatCard icon={<BookOpen className="h-5 w-5" />} label="Tổng từ" value={stats?.total ?? "—"} />
        <StatCard
          icon={<Repeat className="h-5 w-5" />}
          label="Ôn hôm nay"
          value={stats?.dueToday ?? "—"}
          accent
        />
        <StatCard
          icon={<CheckCircle2 className="h-5 w-5" />}
          label="Hoàn thành"
          value={"—"}
        />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Link to="/review">
          <Button size="lg" className="w-full gap-2">
            <Repeat className="h-4 w-4" /> Ôn {stats?.dueToday ?? 0} từ ngay
          </Button>
        </Link>
        <Link to="/add">
          <Button size="lg" variant="outline" className="w-full gap-2">
            <Sparkles className="h-4 w-4" /> Thêm từ mới
          </Button>
        </Link>
      </div>

      <div className="mt-6 rounded-2xl bg-card p-5 shadow-[var(--shadow-card)]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-foreground">📅 Lịch ôn tập 7 ngày tới</h2>
        </div>
        <div className="space-y-2.5">
          {(stats?.upcoming || []).map((u) => (
            <div key={u.date} className="flex items-center gap-3">
              <span className="w-20 shrink-0 text-xs font-medium text-muted-foreground">{u.label}</span>
              <div className="relative h-6 flex-1 overflow-hidden rounded-full bg-secondary">
                {u.count > 0 && (
                  <div
                    className="h-full rounded-full bg-[image:var(--gradient-primary)] transition-all"
                    style={{ width: `${(u.count / maxBar) * 100}%` }}
                  />
                )}
              </div>
              <span className="w-12 shrink-0 text-right text-sm font-semibold text-foreground">{u.count} từ</span>
            </div>
          ))}
        </div>
      </div>

      <Link
        to="/deck"
        className="mt-4 flex items-center justify-between rounded-2xl bg-card p-4 shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-elegant)]"
      >
        <div className="flex items-center gap-3">
          <Library className="h-5 w-5 text-primary" />
          <span className="text-sm font-semibold text-foreground">Xem toàn bộ deck của bạn</span>
        </div>
        <span className="text-xs text-muted-foreground">→</span>
      </Link>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Link
          to="/gapfill"
          className="flex items-center gap-3 rounded-2xl bg-card p-4 shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-elegant)]"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <PenLine className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-foreground">Bài tập điền từ</div>
            <div className="text-xs text-muted-foreground">AI sinh đoạn văn từ deck của bạn</div>
          </div>
        </Link>
        <Link
          to="/roleplay"
          className="flex items-center gap-3 rounded-2xl bg-card p-4 shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-elegant)]"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-foreground">Hội thoại với AI</div>
            <div className="text-xs text-muted-foreground">Đóng vai theo kịch bản thực tế</div>
          </div>
        </Link>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  accent?: boolean;
}) {
  return (
    <div className={`rounded-2xl bg-card p-4 shadow-[var(--shadow-card)] ${accent ? "ring-2 ring-accent/40" : ""}`}>
      <div className="flex items-center gap-2 text-muted-foreground">
        {icon}
        <span className="text-xs font-medium">{label}</span>
      </div>
      <div className="mt-1.5 text-2xl font-bold text-foreground">{value}</div>
    </div>
  );
}
