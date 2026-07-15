import {
  ArrowRight,
  BrainCircuit,
  BriefcaseBusiness,
  Headphones,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { Button, InlineError } from "@/components/ui";

export function AuthPage() {
  const { user, login, register } = useAuth();
  const location = useLocation();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    const requested = (location.state as { from?: string } | null)?.from;
    return <Navigate to={user.onboardingComplete ? (requested ?? "/") : "/onboarding"} replace />;
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (mode === "login") await login({ email, password });
      else await register({ displayName, email, password });
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "The request could not be completed.");
    } finally {
      setSubmitting(false);
    }
  };

  const useDemo = () => {
    setMode("login");
    setEmail("demo@englishos.local");
    setPassword("Demo123!");
    setError("");
  };

  return (
    <main className="auth-layout">
      <section className="auth-story">
        <div className="auth-brand">
          <div className="brand-mark">E</div>
          <div>
            <strong>EnglishOS</strong>
            <span>Live in English</span>
          </div>
        </div>
        <div className="auth-copy">
          <p className="eyebrow">Not another course</p>
          <h1>Turn English into your daily operating system.</h1>
          <p>
            Train from A1 to C2 through listening, speaking, work, writing and real-life
            routines—with progress saved in your own backend.
          </p>
        </div>
        <div className="auth-feature-grid">
          <div>
            <BrainCircuit />
            <strong>Adaptive review</strong>
            <span>Spaced repetition that remembers what is due.</span>
          </div>
          <div>
            <Headphones />
            <strong>Active listening</strong>
            <span>Speech, dictation and comprehension in one loop.</span>
          </div>
          <div>
            <BriefcaseBusiness />
            <strong>English at work</strong>
            <span>Emails, meetings, updates and presentations.</span>
          </div>
          <div>
            <ShieldCheck />
            <strong>Your progress</strong>
            <span>SQLite persistence, sessions and exportable data.</span>
          </div>
        </div>
        <div className="auth-quote">
          <Sparkles size={17} />
          <span>“Stop studying English as a subject. Start using it as infrastructure.”</span>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div className="segmented" role="tablist" aria-label="Authentication mode">
            <button
              role="tab"
              aria-selected={mode === "login"}
              className={mode === "login" ? "active" : ""}
              onClick={() => {
                setMode("login");
                setError("");
              }}
            >
              Sign in
            </button>
            <button
              role="tab"
              aria-selected={mode === "register"}
              className={mode === "register" ? "active" : ""}
              onClick={() => {
                setMode("register");
                setError("");
              }}
            >
              Create account
            </button>
          </div>
          <div className="auth-heading">
            <p className="eyebrow">
              {mode === "login" ? "Continue your system" : "Build your system"}
            </p>
            <h2>{mode === "login" ? "Welcome back." : "Start living in English."}</h2>
            <p>
              {mode === "login"
                ? "Your path, review queue and work drafts are ready."
                : "Create a private profile and configure your immersion plan."}
            </p>
          </div>

          <form className="form-stack" onSubmit={(event) => void submit(event)}>
            {mode === "register" ? (
              <label className="field">
                <span>Name</span>
                <input
                  autoComplete="name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="How should EnglishOS call you?"
                  required
                  minLength={2}
                />
              </label>
            ) : null}
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={
                  mode === "register"
                    ? "8+ characters, upper/lowercase and number"
                    : "Your password"
                }
                required
                minLength={8}
              />
            </label>
            {error ? <InlineError message={error} /> : null}
            <Button type="submit" loading={submitting} className="button-full">
              {mode === "login" ? "Enter EnglishOS" : "Create my EnglishOS"}{" "}
              <ArrowRight size={16} />
            </Button>
          </form>

          <div className="demo-access">
            <span>Explore the complete seeded workspace</span>
            <button type="button" onClick={useDemo}>
              Use demo account
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
