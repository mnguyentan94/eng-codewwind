import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type Search = { mode?: "login" | "signup" };

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    mode: s.mode === "signup" ? "signup" : "login",
  }),
  component: AuthPage,
});

function AuthPage() {
  const { mode } = Route.useSearch();
  const navigate = useNavigate();
  const { user, signIn, signUp, loading } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) navigate({ to: "/" });
  }, [user, loading, navigate]);

  const isSignup = mode === "signup";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const fn = isSignup ? signUp(email, password, name) : signIn(email, password);
    const { error } = await fn;
    setSubmitting(false);
    if (error) {
      toast.error(error);
    } else {
      toast.success(isSignup ? "Đăng ký thành công!" : "Chào mừng quay lại!");
      navigate({ to: "/" });
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[image:var(--gradient-hero)] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl bg-card p-8 shadow-[var(--shadow-elegant)]">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[image:var(--gradient-primary)] text-primary-foreground">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">EngPath</h1>
            <p className="text-sm text-muted-foreground">Học từ vựng AI cho người Việt</p>
          </div>
        </div>

        <h2 className="mb-1 text-xl font-bold text-foreground">
          {isSignup ? "Tạo tài khoản mới" : "Đăng nhập"}
        </h2>
        <p className="mb-6 text-sm text-muted-foreground">
          {isSignup ? "Bắt đầu hành trình học từ vựng của bạn" : "Tiếp tục học cùng EngPath"}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignup && (
            <div>
              <Label htmlFor="name">Tên hiển thị</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nguyễn Văn A"
                required
                className="mt-1.5"
              />
            </div>
          )}
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ban@email.com"
              required
              className="mt-1.5"
            />
          </div>
          <div>
            <Label htmlFor="password">Mật khẩu</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tối thiểu 6 ký tự"
              minLength={6}
              required
              className="mt-1.5"
            />
          </div>
          <Button type="submit" disabled={submitting} className="w-full" size="lg">
            {submitting ? "Đang xử lý..." : isSignup ? "Đăng ký" : "Đăng nhập"}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {isSignup ? "Đã có tài khoản? " : "Chưa có tài khoản? "}
          <button
            type="button"
            onClick={() => navigate({ to: "/auth", search: { mode: isSignup ? "login" : "signup" } })}
            className="font-semibold text-primary hover:underline"
          >
            {isSignup ? "Đăng nhập" : "Đăng ký miễn phí"}
          </button>
        </p>
      </div>
    </div>
  );
}