import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Check,
  Database,
  Download,
  KeyRound,
  Moon,
  Save,
  ShieldCheck,
  Sun,
  UserRoundCog,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { LearningGoal, Level, ThemePreference, UserProfile } from "@shared/types";
import { apiRequest, ApiError, downloadBackup, jsonBody } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { Button, Card, InlineError, PageHeader, Pill } from "@/components/ui";
import { LEVEL_META, LEVEL_ORDER } from "@/data/curriculum";
import { localDateString } from "@/utils/date";

export function SettingsPage() {
  const { user, setUser } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [level, setLevel] = useState<Level>(user?.currentLevel ?? "A1");
  const [goal, setGoal] = useState<LearningGoal>(user?.learningGoal ?? "immersion");
  const [dailyMinutes, setDailyMinutes] = useState(user?.dailyMinutes ?? 25);
  const [dailyXpGoal, setDailyXpGoal] = useState(user?.dailyXpGoal ?? 50);
  const [englishOnly, setEnglishOnly] = useState(user?.englishOnly ?? false);
  const [theme, setTheme] = useState<ThemePreference>(user?.theme ?? "system");
  const [profileMessage, setProfileMessage] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName);
    setLevel(user.currentLevel);
    setGoal(user.learningGoal);
    setDailyMinutes(user.dailyMinutes);
    setDailyXpGoal(user.dailyXpGoal);
    setEnglishOnly(user.englishOnly);
    setTheme(user.theme);
  }, [user]);

  const health = useQuery({
    queryKey: ["health"],
    queryFn: () => apiRequest<{ status: string; service: string; time: string }>("/health"),
    refetchInterval: 60_000,
  });
  const updateProfile = useMutation({
    mutationFn: () =>
      apiRequest<{ user: UserProfile }>("/profile", {
        method: "PUT",
        body: jsonBody({
          displayName,
          currentLevel: level,
          learningGoal: goal,
          dailyMinutes,
          dailyXpGoal,
          englishOnly,
          theme,
        }),
      }),
    onSuccess: ({ user: next }) => {
      setUser(next);
      setProfileMessage("Profile saved.");
      window.setTimeout(() => setProfileMessage(""), 1_500);
    },
  });
  const changePassword = useMutation({
    mutationFn: () =>
      apiRequest<void>("/auth/password", {
        method: "POST",
        body: jsonBody({ currentPassword, newPassword }),
      }),
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setPasswordError("");
      setPasswordMessage("Password updated. Other sessions were closed.");
    },
    onError: (cause) =>
      setPasswordError(
        cause instanceof ApiError ? cause.message : "Password could not be changed.",
      ),
  });

  if (!user) return null;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Control the system"
        title="Settings"
        description="Tune the learning constraints, interface and data ownership without losing your history."
        actions={
          <Pill tone={health.data?.status === "ok" ? "success" : "warning"}>
            <Database size={13} /> API {health.data?.status ?? "checking"}
          </Pill>
        }
      />

      <div className="settings-grid">
        <section className="settings-main">
          <Card>
            <div className="section-heading">
              <div>
                <p className="eyebrow">Learning profile</p>
                <h2>Personal operating parameters</h2>
              </div>
              <UserRoundCog size={19} />
            </div>
            <div className="form-grid">
              <label className="field field-full">
                <span>Display name</span>
                <input
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                />
              </label>
              <label className="field">
                <span>Current CEFR level</span>
                <select value={level} onChange={(event) => setLevel(event.target.value as Level)}>
                  {LEVEL_ORDER.map((item) => (
                    <option value={item} key={item}>
                      {item} · {LEVEL_META[item].name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Primary objective</span>
                <select
                  value={goal}
                  onChange={(event) => setGoal(event.target.value as LearningGoal)}
                >
                  <option value="career">Career acceleration</option>
                  <option value="conversation">Natural conversation</option>
                  <option value="travel">Travel independence</option>
                  <option value="certification">Formal proficiency</option>
                  <option value="immersion">English everywhere</option>
                </select>
              </label>
              <label className="field">
                <span>Daily focus minutes</span>
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={dailyMinutes}
                  onChange={(event) => setDailyMinutes(Number(event.target.value))}
                />
              </label>
              <label className="field">
                <span>Daily XP target</span>
                <input
                  type="number"
                  min={10}
                  max={500}
                  value={dailyXpGoal}
                  onChange={(event) => setDailyXpGoal(Number(event.target.value))}
                />
              </label>
            </div>
            <div className="setting-toggle">
              <div>
                <strong>English-only interface</strong>
                <p>
                  Remove Portuguese support from study cards and create productive retrieval
                  friction.
                </p>
              </div>
              <button
                className={`switch ${englishOnly ? "active" : ""}`}
                role="switch"
                aria-checked={englishOnly}
                onClick={() => setEnglishOnly((value) => !value)}
              >
                <span />
              </button>
            </div>
            <div className="theme-picker">
              <span>Interface theme</span>
              <div>
                {(["system", "light", "dark"] as ThemePreference[]).map((item) => (
                  <button
                    key={item}
                    className={theme === item ? "active" : ""}
                    onClick={() => setTheme(item)}
                  >
                    {item === "light" ? (
                      <Sun size={15} />
                    ) : item === "dark" ? (
                      <Moon size={15} />
                    ) : (
                      <ShieldCheck size={15} />
                    )}
                    {item}
                  </button>
                ))}
              </div>
            </div>
            <div className="settings-save">
              <span>
                {profileMessage ? (
                  <>
                    <Check size={14} /> {profileMessage}
                  </>
                ) : null}
              </span>
              <Button loading={updateProfile.isPending} onClick={() => updateProfile.mutate()}>
                <Save size={15} /> Save profile
              </Button>
            </div>
          </Card>

          <Card>
            <div className="section-heading">
              <div>
                <p className="eyebrow">Account security</p>
                <h2>Change password</h2>
              </div>
              <KeyRound size={19} />
            </div>
            <div className="form-grid">
              <label className="field">
                <span>Current password</span>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
              </label>
              <label className="field">
                <span>New password</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  placeholder="Upper/lowercase and number"
                />
              </label>
            </div>
            {passwordError ? <InlineError message={passwordError} /> : null}
            {passwordMessage ? (
              <div className="success-message">
                <Check size={15} /> {passwordMessage}
              </div>
            ) : null}
            <div className="settings-save">
              <span>Changing the password closes every other active session.</span>
              <Button
                variant="secondary"
                loading={changePassword.isPending}
                disabled={!currentPassword || newPassword.length < 8}
                onClick={() => changePassword.mutate()}
              >
                Update password
              </Button>
            </div>
          </Card>
        </section>

        <aside className="settings-side">
          <Card>
            <div className="section-heading">
              <div>
                <p className="eyebrow">Data ownership</p>
                <h2>Export everything</h2>
              </div>
              <Download size={18} />
            </div>
            <p className="settings-description">
              Download a JSON backup containing your profile, progress, activity ledger, vocabulary
              schedule, journal, tasks and work drafts.
            </p>
            <button
              className="button button-secondary button-full"
              onClick={() => void downloadBackup(localDateString())}
            >
              <Download size={15} /> Download backup
            </button>
          </Card>
          <Card className="system-card">
            <p className="eyebrow">System architecture</p>
            <div>
              <span>Frontend</span>
              <strong>React + TypeScript + Vite</strong>
            </div>
            <div>
              <span>Backend</span>
              <strong>Node.js + Express</strong>
            </div>
            <div>
              <span>Persistence</span>
              <strong>SQLite, WAL mode</strong>
            </div>
            <div>
              <span>Authentication</span>
              <strong>HttpOnly session cookie</strong>
            </div>
            <div>
              <span>Last API check</span>
              <strong>
                {health.data ? new Date(health.data.time).toLocaleTimeString("en") : "Checking…"}
              </strong>
            </div>
          </Card>
          <Card className="security-note">
            <ShieldCheck size={20} />
            <div>
              <strong>Private by design</strong>
              <p>
                Passwords use Node.js scrypt. Raw session tokens are never stored in the database.
              </p>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
