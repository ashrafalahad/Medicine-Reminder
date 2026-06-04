import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useAuth } from "@/lib/auth";
import { Pill, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "motion/react";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [mode, setMode] = useState<"onboard" | "signin" | "signup">("onboard");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!authLoading && user) navigate({ to: "/today" });
  }, [user, authLoading, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "onboard") return;
    setBusy(true);
    try {
      const fn = mode === "signin" ? supabase.auth.signInWithPassword : supabase.auth.signUp;
      const { error } = await fn.call(supabase.auth, { email, password });
      if (error) throw error;
      toast.success(mode === "signin" ? "Welcome back!" : "Account created!");
      navigate({ to: "/today" });
    } catch (err: any) {
      toast.error(err.message ?? "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    const res = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (res.error) {
      toast.error(res.error.message ?? "Google sign-in failed");
      setBusy(false);
      return;
    }
    if (!res.redirected) navigate({ to: "/today" });
  }

  return (
    <div
      className="min-h-screen flex flex-col px-6 py-10 relative overflow-hidden"
      style={{ background: "var(--gradient-hero)" }}
    >
      <div className="flex-1 flex flex-col justify-center max-w-md w-full mx-auto relative z-10">
        {/* Header Logo */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, type: "spring" }}
          className="flex items-center gap-2 mb-8 justify-center"
        >
          <div
            className="size-11 rounded-2xl flex items-center justify-center"
            style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-soft)" }}
          >
            <Pill className="size-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight font-display">MediMind</h1>
            <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">
              Never miss a dose
            </p>
          </div>
        </motion.div>

        <AnimatePresence mode="wait">
          {mode === "onboard" ? (
            <motion.div
              key="onboard"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col items-center flex-1 justify-center"
            >
              <motion.div
                initial={{ y: 20 }}
                animate={{ y: [0, -10, 0] }}
                transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
                className="w-48 h-48 mb-8 relative flex items-center justify-center"
              >
                <div className="absolute inset-0 bg-primary/20 blur-[50px] rounded-full" />
                <div
                  className="w-32 h-32 relative z-10 rounded-full flex items-center justify-center border-4 border-background/50 shadow-2xl overflow-hidden backdrop-blur-xl"
                  style={{ background: "var(--gradient-primary)" }}
                >
                  <div className="absolute inset-x-0 top-0 h-1/2 bg-white/20" />
                  <Pill
                    className="w-16 h-16 text-white drop-shadow-md rotate-12"
                    strokeWidth={2.5}
                  />
                </div>

                {/* Floating elements to make it lively */}
                <motion.div
                  animate={{ y: [0, -5, 0], opacity: [0.5, 1, 0.5] }}
                  transition={{ repeat: Infinity, duration: 2, delay: 0.5 }}
                  className="absolute top-4 right-6 size-4 bg-yellow-400 rounded-full blur-[2px]"
                />
                <motion.div
                  animate={{ y: [0, 8, 0], opacity: [0.4, 0.8, 0.4] }}
                  transition={{ repeat: Infinity, duration: 3, delay: 1 }}
                  className="absolute bottom-6 left-6 size-6 bg-coral/80 rounded-full blur-[2px]"
                />
              </motion.div>

              <h2 className="text-3xl font-bold font-display text-center leading-tight mb-3">
                Your smart <br /> <span className="text-primary">health companion</span>
              </h2>
              <p className="text-center text-muted-foreground mb-10 max-w-xs">
                Track medications, receive reminders, and secure your health journey all in one
                beautiful place.
              </p>

              <div className="w-full space-y-3 mt-auto">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setMode("signup")}
                  className="w-full h-14 rounded-2xl text-primary-foreground font-bold text-sm transition flex items-center justify-center"
                  style={{ background: "var(--gradient-primary)", boxShadow: "var(--shadow-soft)" }}
                >
                  Get Started
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setMode("signin")}
                  className="w-full h-14 rounded-2xl bg-card border border-border text-foreground font-bold text-sm transition flex items-center justify-center hover:bg-muted/50"
                  style={{ boxShadow: "var(--shadow-soft)" }}
                >
                  I already have an account
                </motion.button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="auth"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.3 }}
              className="w-full"
            >
              <div
                className="rounded-3xl bg-card/80 backdrop-blur-xl p-6 border border-border"
                style={{ boxShadow: "var(--shadow-lift)" }}
              >
                <h2 className="text-xl font-bold font-display mb-1 text-center">
                  {mode === "signin" ? "Welcome back" : "Create your account"}
                </h2>
                <p className="text-sm text-muted-foreground mb-6 text-center">
                  {mode === "signin"
                    ? "Sign in to manage your reminders"
                    : "Start tracking your medication today"}
                </p>

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={google}
                  disabled={busy}
                  className="w-full h-12 rounded-xl border border-border bg-background hover:bg-muted transition flex items-center justify-center gap-2 text-sm font-semibold disabled:opacity-50"
                >
                  <GoogleIcon /> Continue with Google
                </motion.button>

                <div className="flex items-center gap-3 my-6">
                  <div className="h-px bg-border flex-1" />
                  <span className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">
                    or sign in with email
                  </span>
                  <div className="h-px bg-border flex-1" />
                </div>

                <form onSubmit={submit} className="space-y-3">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email address"
                    className="w-full h-12 px-4 rounded-xl bg-background border border-input focus:outline-none focus:ring-2 focus:ring-ring text-sm transition-shadow"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (min 6 characters)"
                    className="w-full h-12 px-4 rounded-xl bg-background border border-input focus:outline-none focus:ring-2 focus:ring-ring text-sm transition-shadow"
                  />
                  <div className="pt-2">
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      type="submit"
                      disabled={busy}
                      className="w-full h-12 rounded-xl text-primary-foreground font-bold text-sm transition disabled:opacity-50 flex items-center justify-center"
                      style={{
                        background: "var(--gradient-primary)",
                        boxShadow: "var(--shadow-soft)",
                      }}
                    >
                      {busy ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : mode === "signin" ? (
                        "Sign in"
                      ) : (
                        "Create account"
                      )}
                    </motion.button>
                  </div>
                </form>

                <p className="text-center text-sm text-muted-foreground mt-6 font-medium">
                  {mode === "signin" ? "New here?" : "Already have an account?"}{" "}
                  <button
                    onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
                    className="text-primary font-bold hover:underline"
                  >
                    {mode === "signin" ? "Create one" : "Sign in"}
                  </button>
                </p>
              </div>

              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                onClick={() => setMode("onboard")}
                className="mt-6 mx-auto w-fit block text-sm font-semibold text-muted-foreground hover:text-foreground transition-colors"
              >
                ← Back
              </motion.button>

              <p className="text-xs text-muted-foreground text-center mt-6 leading-relaxed opacity-60">
                By continuing you agree this app provides general information only — not medical
                advice.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.4 29.3 35.5 24 35.5c-6.4 0-11.5-5.1-11.5-11.5S17.6 12.5 24 12.5c2.9 0 5.6 1.1 7.6 2.9l5.7-5.7C33.6 6.2 29.1 4.5 24 4.5 13.2 4.5 4.5 13.2 4.5 24S13.2 43.5 24 43.5c10.4 0 19.5-7.6 19.5-19.5 0-1.2-.1-2.3-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.6 16 18.9 12.5 24 12.5c2.9 0 5.6 1.1 7.6 2.9l5.7-5.7C33.6 6.2 29.1 4.5 24 4.5 16.3 4.5 9.7 8.9 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 43.5c5 0 9.5-1.6 12.9-4.4l-6-5.1c-1.9 1.3-4.3 2-6.9 2-5.3 0-9.7-3.1-11.3-7.5l-6.5 5C9.6 39.1 16.3 43.5 24 43.5z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.7 2.1-2 3.9-3.6 5.2l6 5.1c-.4.4 6.6-4.8 6.6-14.3 0-1.2-.1-2.3-.7-3.5z"
      />
    </svg>
  );
}
