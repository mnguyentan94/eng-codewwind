import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { Home, Sparkles, Repeat, User, PenLine, MessageCircle, Moon, Sun, Settings } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useEffect, useState, type ReactNode } from "react";

type Tab = {
  to: "/" | "/add" | "/review" | "/profile" | "/gapfill" | "/roleplay" | "/settings";
  label: string;
  icon: typeof Home;
  primary?: boolean;
};

const tabs: Tab[] = [
  { to: "/", label: "Trang chủ", icon: Home },
  { to: "/add", label: "Thêm Từ", icon: Sparkles, primary: true },
  { to: "/review", label: "Ôn Tập", icon: Repeat },
  { to: "/profile", label: "Hồ Sơ", icon: User },
];

const desktopTabs: Tab[] = [
  { to: "/", label: "Trang chủ", icon: Home },
  { to: "/add", label: "Thêm Từ", icon: Sparkles, primary: true },
  { to: "/review", label: "Ôn Tập", icon: Repeat },
  { to: "/gapfill", label: "Điền Từ", icon: PenLine },
  { to: "/roleplay", label: "Hội Thoại", icon: MessageCircle },
  { to: "/profile", label: "Hồ Sơ", icon: User },
  { to: "/settings", label: "Cài Đặt", icon: Settings },
];

function useDarkMode() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const saved = localStorage.getItem("engpath-theme");
    const prefers = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = saved ? saved === "dark" : prefers;
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);
  const toggle = () => {
    setDark((d) => {
      const next = !d;
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem("engpath-theme", next ? "dark" : "light");
      return next;
    });
  };
  return { dark, toggle };
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, profile, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { dark, toggle } = useDarkMode();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/auth", search: { mode: "login" } });
    } else if (profile && !profile.learning_path && location.pathname !== "/onboarding") {
      navigate({ to: "/onboarding" });
    }
  }, [user, profile, loading, navigate, location.pathname]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (profile && !profile.learning_path) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-background pb-24 md:pb-0 md:pl-64">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-border bg-card p-6 md:flex">
        <div className="mb-8 flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[image:var(--gradient-primary)] text-primary-foreground shadow-[var(--shadow-elegant)]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="text-lg font-bold text-foreground">EngPath</div>
            <div className="text-xs text-muted-foreground">Học từ vựng AI</div>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {desktopTabs.map((t) => {
            const Icon = t.icon;
            const active = location.pathname === t.to;
            return (
              <Link
                key={t.to}
                to={t.to}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                <Icon className="h-5 w-5" />
                {t.label}
              </Link>
            );
          })}
        </nav>
        <button
          onClick={toggle}
          className="mt-2 flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          aria-label="Toggle theme"
        >
          {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          {dark ? "Chế độ sáng" : "Chế độ tối"}
        </button>
      </aside>

      <main>
        {/* Mobile top bar with theme toggle */}
        <div className="flex items-center justify-end px-4 pt-3 md:hidden">
          <button
            onClick={toggle}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-secondary-foreground"
            aria-label="Toggle theme"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
        {children}
      </main>

      {/* Mobile bottom tab bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card md:hidden">
        <div className="flex items-end justify-around px-2 pb-[env(safe-area-inset-bottom)] pt-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = location.pathname === t.to;
            if (t.primary) {
              return (
                <Link
                  key={t.to}
                  to={t.to}
                  className="-mt-6 flex h-14 w-14 flex-col items-center justify-center rounded-full bg-[image:var(--gradient-primary)] text-primary-foreground shadow-[var(--shadow-elegant)]"
                  aria-label={t.label}
                >
                  <Icon className="h-6 w-6" />
                </Link>
              );
            }
            return (
              <Link
                key={t.to}
                to={t.to}
                className={`flex min-h-[44px] min-w-[44px] flex-1 flex-col items-center gap-1 rounded-lg px-2 py-2 text-[11px] font-medium transition-colors ${
                  active ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <Icon className="h-5 w-5" />
                {t.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}