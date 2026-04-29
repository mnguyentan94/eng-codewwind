import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { LogOut, Briefcase, GraduationCap, User as UserIcon } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/profile")({
  component: () => (
    <AppShell>
      <ProfilePage />
    </AppShell>
  ),
});

function ProfilePage() {
  const { user, profile, signOut, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [switching, setSwitching] = useState(false);

  const switchPath = async (next: "business" | "exam") => {
    if (!user || profile?.learning_path === next) return;
    setSwitching(true);
    const { error } = await supabase.from("profiles").update({ learning_path: next }).eq("id", user.id);
    setSwitching(false);
    if (error) {
      toast.error("Không đổi được lộ trình");
    } else {
      await refreshProfile();
      toast.success("Đã đổi lộ trình!");
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/auth", search: { mode: "login" } });
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:py-10">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[image:var(--gradient-primary)] text-primary-foreground">
          <UserIcon className="h-7 w-7" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">{profile?.name || "Bạn"}</h1>
          <p className="text-sm text-muted-foreground">{user?.email}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-card p-5 shadow-[var(--shadow-card)]">
        <h2 className="mb-3 text-sm font-bold text-foreground">Lộ trình học</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <PathOption
            active={profile?.learning_path === "business"}
            onClick={() => switchPath("business")}
            disabled={switching}
            icon={<Briefcase className="h-5 w-5" />}
            title="Công sở"
            desc="Email, họp, đàm phán"
          />
          <PathOption
            active={profile?.learning_path === "exam"}
            onClick={() => switchPath("exam")}
            disabled={switching}
            icon={<GraduationCap className="h-5 w-5" />}
            title="IELTS / TOEIC"
            desc="Học thuật, mẫu thi"
          />
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <StatBox label="🔥 Streak" value={`${profile?.streak ?? 0} ngày`} />
        <StatBox label="⭐ XP" value={`${profile?.xp ?? 0}`} />
        <StatBox label="📅 Tham gia" value={user?.created_at ? new Date(user.created_at).toLocaleDateString("vi-VN") : "—"} />
      </div>

      <Button onClick={handleSignOut} variant="outline" className="mt-6 w-full gap-2">
        <LogOut className="h-4 w-4" /> Đăng xuất
      </Button>
    </div>
  );
}

function PathOption({
  active,
  onClick,
  disabled,
  icon,
  title,
  desc,
}: {
  active: boolean;
  onClick: () => void;
  disabled: boolean;
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex items-start gap-3 rounded-xl border-2 p-3 text-left transition-all ${
        active ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"
      }`}
    >
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${active ? "bg-primary text-primary-foreground" : "bg-secondary text-primary"}`}>
        {icon}
      </div>
      <div>
        <div className="text-sm font-semibold text-foreground">{title}</div>
        <div className="text-xs text-muted-foreground">{desc}</div>
      </div>
    </button>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-card p-4 shadow-[var(--shadow-card)]">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-bold text-foreground">{value}</div>
    </div>
  );
}