import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpenCheck,
  BrainCircuit,
  BriefcaseBusiness,
  Check,
  Circle,
  Clock3,
  Flame,
  Plus,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import type { DailyTask, DashboardData, Skill } from "@shared/types";
import { apiRequest, jsonBody } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { Card, EmptyState, PageHeader, Pill, ProgressBar, Skeleton } from "@/components/ui";
import { CURRICULUM, LEVEL_META, levelProgressPercent } from "@/data/curriculum";
import { IMMERSION_PROMPTS } from "@/data/practiceContent";
import { formatRelativeDate, localDateString } from "@/utils/date";

const skillLabels: Record<Skill, string> = {
  vocabulary: "Vocabulary",
  grammar: "Grammar",
  listening: "Listening",
  speaking: "Speaking",
  pronunciation: "Pronunciation",
  writing: "Writing",
  work: "Work English",
};

const contextIcons = { life: Sparkles, work: BriefcaseBusiness, study: BookOpenCheck };

export function DashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const today = localDateString();
  const [taskTitle, setTaskTitle] = useState("");
  const [taskContext, setTaskContext] = useState<DailyTask["context"]>("life");

  const dashboard = useQuery({
    queryKey: ["dashboard", today],
    queryFn: () => apiRequest<DashboardData>(`/dashboard?date=${today}`),
  });
  const tasks = useQuery({
    queryKey: ["tasks", today],
    queryFn: () => apiRequest<{ tasks: DailyTask[] }>(`/tasks?date=${today}`),
  });

  const createTask = useMutation({
    mutationFn: (input: { title: string; context: DailyTask["context"] }) =>
      apiRequest<{ task: DailyTask }>("/tasks", {
        method: "POST",
        body: jsonBody({ ...input, scheduledFor: today }),
      }),
    onSuccess: () => {
      setTaskTitle("");
      void queryClient.invalidateQueries({ queryKey: ["tasks", today] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard", today] });
    },
  });
  const toggleTask = useMutation({
    mutationFn: (task: DailyTask) =>
      apiRequest<{ task: DailyTask }>(`/tasks/${task.id}`, {
        method: "PATCH",
        body: jsonBody({ completed: !task.completed }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["tasks", today] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard", today] });
    },
  });

  const currentUnit = useMemo(() => {
    const units = CURRICULUM.filter((unit) => unit.level === user?.currentLevel);
    return (
      units[dashboard.data ? dashboard.data.progress.completedActivities % units.length : 0] ??
      units[0]
    );
  }, [dashboard.data, user?.currentLevel]);
  const immersionPrompt = IMMERSION_PROMPTS[new Date().getDay() % IMMERSION_PROMPTS.length];

  const addTask = (event: FormEvent) => {
    event.preventDefault();
    if (!taskTitle.trim()) return;
    createTask.mutate({ title: taskTitle.trim(), context: taskContext });
  };

  if (dashboard.isLoading || !dashboard.data) {
    return (
      <div className="page">
        <Skeleton height={180} />
        <div className="grid-4">
          <Skeleton />
          <Skeleton />
          <Skeleton />
          <Skeleton />
        </div>
        <div className="dashboard-grid">
          <Skeleton height={420} />
          <Skeleton height={420} />
        </div>
      </div>
    );
  }

  const data = dashboard.data;
  const meta = LEVEL_META[data.profile.currentLevel];
  const levelPercent = levelProgressPercent(data.profile.currentLevel, data.progress.totalXp);
  const goalPercent = Math.min(100, (data.progress.todayXp / data.profile.dailyXpGoal) * 100);
  const firstName = data.profile.displayName.split(" ")[0];

  return (
    <div className="page">
      <PageHeader
        eyebrow="Your daily English operating system"
        title={`Good to see you, ${firstName}.`}
        description="Train the next useful skill, then carry English into the rest of your day."
        actions={
          <Pill tone="accent">
            <Flame size={13} /> {data.progress.streak}-day streak
          </Pill>
        }
      />

      <section className="hero-card dashboard-hero">
        <div className="hero-copy">
          <div className="hero-kicker">
            <span className="live-dot" /> Today’s focus
          </div>
          <h2>{currentUnit?.title ?? "Build your English momentum"}</h2>
          <p>
            {currentUnit?.outcome ??
              "Complete one focused practice loop and use English in a real task."}
          </p>
          <div className="hero-actions">
            <Link
              className="button button-inverse"
              to={`${currentUnit?.missions[0]?.route ?? "/path"}?mission=${currentUnit?.missions[0]?.id ?? ""}`}
            >
              Start next mission <ArrowRight size={16} />
            </Link>
            <Link className="button button-hero-ghost" to="/path">
              Open full path
            </Link>
          </div>
        </div>
        <div className="hero-progress-panel">
          <div>
            <span>Level</span>
            <strong>{data.profile.currentLevel}</strong>
            <small>{meta.name}</small>
          </div>
          <ProgressBar value={levelPercent} style={{ background: meta.color }} />
          <p>
            {Math.round(levelPercent)}% through this CEFR stage ·{" "}
            {data.progress.totalXp.toLocaleString()} total XP
          </p>
        </div>
      </section>

      <section className="metric-grid">
        <Card className="metric-card">
          <span className="metric-icon metric-purple">
            <Zap size={18} />
          </span>
          <div>
            <small>Today’s XP</small>
            <strong>
              {data.progress.todayXp}
              <em> / {data.profile.dailyXpGoal}</em>
            </strong>
            <ProgressBar value={goalPercent} />
          </div>
        </Card>
        <Card className="metric-card">
          <span className="metric-icon metric-orange">
            <Flame size={18} />
          </span>
          <div>
            <small>Current streak</small>
            <strong>
              {data.progress.streak}
              <em> days</em>
            </strong>
            <span className="metric-note">Best: {data.progress.longestStreak} days</span>
          </div>
        </Card>
        <Card className="metric-card">
          <span className="metric-icon metric-green">
            <BrainCircuit size={18} />
          </span>
          <div>
            <small>Vocabulary system</small>
            <strong>
              {data.progress.wordsMastered}
              <em> mastered</em>
            </strong>
            <span className="metric-note">{data.dueVocabularyCount} reviews due</span>
          </div>
        </Card>
        <Card className="metric-card">
          <span className="metric-icon metric-blue">
            <Trophy size={18} />
          </span>
          <div>
            <small>Completed loops</small>
            <strong>{data.progress.completedActivities}</strong>
            <span className="metric-note">Across all seven skills</span>
          </div>
        </Card>
      </section>

      <section className="dashboard-grid">
        <Card className="focus-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Precision over volume</p>
              <h2>Your next three missions</h2>
            </div>
            <Target size={20} />
          </div>
          <div className="mission-list">
            {currentUnit?.missions.map((mission, index) => (
              <Link
                key={mission.id}
                to={`${mission.route}?mission=${mission.id}`}
                className="mission-row"
              >
                <span className="mission-number">0{index + 1}</span>
                <span className="mission-main">
                  <strong>{mission.title}</strong>
                  <small>{mission.description}</small>
                  <span>
                    {skillLabels[mission.skill]} · {mission.minutes} min
                  </span>
                </span>
                <span className="mission-xp">
                  +{mission.xp} XP <ArrowRight size={14} />
                </span>
              </Link>
            ))}
          </div>
          <div className="immersion-callout">
            <Sparkles size={18} />
            <div>
              <strong>English in real life</strong>
              <span>{immersionPrompt}</span>
            </div>
          </div>
        </Card>

        <Card className="tasks-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Externalize the habit</p>
              <h2>Today in English</h2>
            </div>
            <Pill tone={data.openTasks ? "warning" : "success"}>{data.openTasks} open</Pill>
          </div>
          <div className="task-list">
            {tasks.data?.tasks.length ? (
              tasks.data.tasks.map((task) => {
                const Icon = contextIcons[task.context];
                return (
                  <button
                    key={task.id}
                    className={`task-row ${task.completed ? "task-complete" : ""}`}
                    onClick={() => toggleTask.mutate(task)}
                  >
                    <span className="task-check">
                      {task.completed ? <Check size={14} /> : <Circle size={15} />}
                    </span>
                    <span className="task-context">
                      <Icon size={15} />
                    </span>
                    <span>{task.title}</span>
                  </button>
                );
              })
            ) : (
              <EmptyState
                icon={<Target />}
                title="No daily tasks yet"
                description="Add one real task you will perform or describe in English."
              />
            )}
          </div>
          <form className="task-composer" onSubmit={addTask}>
            <input
              value={taskTitle}
              onChange={(event) => setTaskTitle(event.target.value)}
              placeholder="Write one real action in English…"
              maxLength={180}
            />
            <select
              value={taskContext}
              onChange={(event) => setTaskContext(event.target.value as DailyTask["context"])}
              aria-label="Task context"
            >
              <option value="life">Life</option>
              <option value="work">Work</option>
              <option value="study">Study</option>
            </select>
            <button
              type="submit"
              disabled={!taskTitle.trim() || createTask.isPending}
              aria-label="Add task"
            >
              <Plus size={18} />
            </button>
          </form>
        </Card>
      </section>

      <section className="dashboard-grid lower-grid">
        <Card>
          <div className="section-heading">
            <div>
              <p className="eyebrow">Consistency signal</p>
              <h2>Last seven days</h2>
            </div>
            <Clock3 size={19} />
          </div>
          <div className="weekly-chart">
            <ResponsiveContainer width="100%" height={210}>
              <BarChart
                data={data.weeklyActivity}
                margin={{ top: 16, right: 8, left: 8, bottom: 0 }}
              >
                <XAxis
                  dataKey="date"
                  tickFormatter={(value: string) =>
                    new Intl.DateTimeFormat("en", { weekday: "short" }).format(
                      new Date(`${value}T12:00:00`),
                    )
                  }
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--surface-subtle)" }}
                  formatter={(value) => [`${String(value)} XP`, "Practice"]}
                  labelFormatter={(value) => String(value)}
                />
                <Bar dataKey="xp" radius={[8, 8, 2, 2]} fill="var(--accent)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <div className="section-heading">
            <div>
              <p className="eyebrow">Balanced fluency</p>
              <h2>Skill readiness</h2>
            </div>
            <Link to="/progress" className="text-link">
              Full analytics <ArrowRight size={14} />
            </Link>
          </div>
          <div className="skill-bars">
            {data.skillMastery.map((item) => (
              <div className="skill-bar" key={item.skill}>
                <div>
                  <span>{skillLabels[item.skill]}</span>
                  <strong>{item.score}%</strong>
                </div>
                <ProgressBar value={item.score} />
              </div>
            ))}
          </div>
        </Card>
      </section>

      <Card>
        <div className="section-heading">
          <div>
            <p className="eyebrow">Evidence of work</p>
            <h2>Recent learning activity</h2>
          </div>
        </div>
        <div className="activity-list">
          {data.recentActivities.map((activity) => (
            <div className="activity-row" key={activity.id}>
              <span className="activity-skill">{skillLabels[activity.skill].slice(0, 1)}</span>
              <span>
                <strong>{activity.title}</strong>
                <small>
                  {skillLabels[activity.skill]} · {activity.durationMinutes} min ·{" "}
                  {formatRelativeDate(activity.createdAt)}
                </small>
              </span>
              <span className="activity-score">
                {activity.score !== null ? `${activity.score}%` : "Complete"}
                <small>+{activity.xp} XP</small>
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
