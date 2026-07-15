import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  Compass,
  GraduationCap,
  MessagesSquare,
  Plane,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { LearningGoal, Level } from "@shared/types";
import { apiRequest, ApiError, jsonBody } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { Button, InlineError, ProgressBar } from "@/components/ui";
import { LEVEL_META, LEVEL_ORDER } from "@/data/curriculum";

const goals: Array<{
  id: LearningGoal;
  title: string;
  description: string;
  icon: typeof BriefcaseBusiness;
}> = [
  {
    id: "career",
    title: "Career acceleration",
    description: "Meetings, writing, interviews and leadership.",
    icon: BriefcaseBusiness,
  },
  {
    id: "conversation",
    title: "Natural conversation",
    description: "Think faster, speak longer and connect.",
    icon: MessagesSquare,
  },
  {
    id: "travel",
    title: "Travel independence",
    description: "Navigate real situations without panic.",
    icon: Plane,
  },
  {
    id: "certification",
    title: "Formal proficiency",
    description: "Build controlled, measurable CEFR performance.",
    icon: GraduationCap,
  },
  {
    id: "immersion",
    title: "English everywhere",
    description: "Make English part of work, habits and identity.",
    icon: Compass,
  },
];

export function OnboardingPage() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [goal, setGoal] = useState<LearningGoal>(user?.learningGoal ?? "immersion");
  const [level, setLevel] = useState<Level>(user?.currentLevel ?? "A1");
  const [dailyMinutes, setDailyMinutes] = useState(user?.dailyMinutes ?? 25);
  const [englishOnly, setEnglishOnly] = useState(user?.englishOnly ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!user) return null;

  const finish = async () => {
    setSaving(true);
    setError("");
    try {
      const data = await apiRequest<{ user: typeof user }>("/profile", {
        method: "PUT",
        body: jsonBody({
          learningGoal: goal,
          currentLevel: level,
          dailyMinutes,
          dailyXpGoal: Math.max(30, dailyMinutes * 2),
          englishOnly,
          onboardingComplete: true,
        }),
      });
      setUser(data.user);
      navigate("/", { replace: true });
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : "Your learning profile could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="onboarding-layout">
      <header className="onboarding-header">
        <div className="auth-brand">
          <div className="brand-mark">E</div>
          <div>
            <strong>EnglishOS</strong>
            <span>System setup</span>
          </div>
        </div>
        <div className="onboarding-progress">
          <span>Step {step} of 3</span>
          <ProgressBar value={(step / 3) * 100} />
        </div>
      </header>

      <section className="onboarding-card">
        {step === 1 ? (
          <>
            <div className="onboarding-title">
              <p className="eyebrow">Your north star</p>
              <h1>What must English unlock for you?</h1>
              <p>
                This changes the situations, vocabulary and daily missions EnglishOS prioritizes.
              </p>
            </div>
            <div className="choice-grid goal-grid">
              {goals.map(({ id, title, description, icon: Icon }) => (
                <button
                  key={id}
                  className={`choice-card ${goal === id ? "selected" : ""}`}
                  onClick={() => setGoal(id)}
                >
                  <span className="choice-icon">
                    <Icon size={21} />
                  </span>
                  <strong>{title}</strong>
                  <span>{description}</span>
                  {goal === id ? <Check className="choice-check" size={17} /> : null}
                </button>
              ))}
            </div>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <div className="onboarding-title">
              <p className="eyebrow">Starting point</p>
              <h1>Choose the level that feels sustainable.</h1>
              <p>
                You can switch later. Start where you understand most examples but still need effort
                to respond.
              </p>
            </div>
            <div className="level-choice-list">
              {LEVEL_ORDER.map((item) => {
                const meta = LEVEL_META[item];
                return (
                  <button
                    key={item}
                    className={`level-choice ${level === item ? "selected" : ""}`}
                    onClick={() => setLevel(item)}
                  >
                    <span
                      className="level-code"
                      style={{ background: meta.soft, color: meta.color }}
                    >
                      {item}
                    </span>
                    <span>
                      <strong>{meta.name}</strong>
                      <small>{meta.promise}</small>
                    </span>
                    {level === item ? <Check size={18} /> : null}
                  </button>
                );
              })}
            </div>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <div className="onboarding-title">
              <p className="eyebrow">Daily architecture</p>
              <h1>Design a system you can actually repeat.</h1>
              <p>Consistency compounds. EnglishOS will scale each day around this commitment.</p>
            </div>
            <div className="commitment-card">
              <div className="minutes-display">
                <span>Daily focus</span>
                <strong>{dailyMinutes} min</strong>
                <small>≈ {Math.max(30, dailyMinutes * 2)} XP target</small>
              </div>
              <input
                className="range"
                type="range"
                min={10}
                max={90}
                step={5}
                value={dailyMinutes}
                onChange={(event) => setDailyMinutes(Number(event.target.value))}
                aria-label="Daily study minutes"
              />
              <div className="range-labels">
                <span>10 min</span>
                <span>45 min</span>
                <span>90 min</span>
              </div>
            </div>
            <button
              className={`english-only-choice ${englishOnly ? "active" : ""}`}
              onClick={() => setEnglishOnly((value) => !value)}
            >
              <div>
                <Sparkles size={21} />
                <span>
                  <strong>English-only interface</strong>
                  <small>Hide Portuguese support by default and create productive friction.</small>
                </span>
              </div>
              <span className="switch" aria-checked={englishOnly} role="switch">
                <span />
              </span>
            </button>
            {error ? <InlineError message={error} /> : null}
          </>
        ) : null}

        <footer className="onboarding-actions">
          <Button
            variant="ghost"
            onClick={() => setStep((value) => Math.max(1, value - 1))}
            disabled={step === 1}
          >
            Back
          </Button>
          {step < 3 ? (
            <Button onClick={() => setStep((value) => Math.min(3, value + 1))}>
              Continue <ArrowRight size={16} />
            </Button>
          ) : (
            <Button loading={saving} onClick={() => void finish()}>
              Activate my system <ArrowRight size={16} />
            </Button>
          )}
        </footer>
      </section>
    </main>
  );
}
