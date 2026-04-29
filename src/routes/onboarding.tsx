import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Briefcase, GraduationCap, Sparkles } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/onboarding")({
  component: Onboarding,
});

function Onboarding() {
  const { user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<"business" | "exam" | null>(null);
  const [saving, setSaving] = useState(false);

  const handleConfirm = async () => {
    if (!selected || !user) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ learning_path: selected })
      .eq("id", user.id);
    if (error) {
      toast.error("Không thể lưu lộ trình: " + error.message);
      setSaving(false);
      return;
    }
    // Seed demo words
    await supabase.rpc("seed_demo_words", { _user_id: user.id });
    await refreshProfile();
    toast.success("Chào mừng đến với EngPath! Đã thêm 8 từ demo cho bạn 🎉");
    navigate({ to: "/" });
  };

  if (!user || !profile) return null;

  return (
    <div className="min-h-screen bg-background px-4 py-12">
      <div className="mx-auto max-w-3xl">
        <div className="mb-10 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[image:var(--gradient-primary)] text-primary-foreground shadow-[var(--shadow-elegant)]">
            <Sparkles className="h-8 w-8" />
          </div>
          <h1 className="text-3xl font-bold text-foreground md:text-4xl">
            Chào mừng, {profile.name || "bạn"}! 👋
          </h1>
          <p className="mt-3 text-base text-muted-foreground">
            Chọn lộ trình học của bạn — chúng tôi sẽ điều chỉnh nội dung phù hợp
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <PathCard
            selected={selected === "business"}
            onSelect={() => setSelected("business")}
            icon={<Briefcase className="h-7 w-7" />}
            title="Tiếng Anh Công Sở"
            desc="Từ vựng kinh doanh, email, họp, đàm phán"
            badges={["Email chuyên nghiệp", "Họp & Báo cáo", "10–15 từ/buổi"]}
            tone="business"
          />
          <PathCard
            selected={selected === "exam"}
            onSelect={() => setSelected("exam")}
            icon={<GraduationCap className="h-7 w-7" />}
            title="Luyện IELTS / TOEIC"
            desc="Từ học thuật, mẫu thi, word families"
            badges={["Academic vocab", "Gap-fill drill", "20–30 từ/buổi"]}
            tone="exam"
          />
        </div>

        <div className="mt-8 flex justify-center">
          <Button
            size="lg"
            disabled={!selected || saving}
            onClick={handleConfirm}
            className="min-w-[200px]"
          >
            {saving ? "Đang chuẩn bị..." : "Bắt đầu học"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function PathCard({
  selected,
  onSelect,
  icon,
  title,
  desc,
  badges,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: React.ReactNode;
  title: string;
  desc: string;
  badges: string[];
  tone: "business" | "exam";
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`group flex flex-col items-start gap-4 rounded-2xl border-2 bg-card p-6 text-left transition-all hover:shadow-[var(--shadow-elegant)] ${
        selected
          ? "border-primary shadow-[var(--shadow-elegant)] ring-4 ring-primary/20"
          : "border-border hover:border-primary/40"
      }`}
    >
      <div
        className={`flex h-14 w-14 items-center justify-center rounded-xl transition-colors ${
          selected ? "bg-primary text-primary-foreground" : "bg-secondary text-primary"
        }`}
      >
        {icon}
      </div>
      <div>
        <h3 className="text-xl font-bold text-foreground">{title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {badges.map((b) => (
          <span key={b} className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground">
            {b}
          </span>
        ))}
      </div>
    </button>
  );
}