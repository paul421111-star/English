import { useQuery } from "@tanstack/react-query";
import { Activity, BarChart3, BrainCircuit, Clock3, Flame, Target, Trophy } from "lucide-react";
import {
  Bar,
  BarChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardData, Skill } from "@shared/types";
import { apiRequest } from "@/api/client";
import { Card, PageHeader, Pill, ProgressBar, Skeleton } from "@/components/ui";
import { LEVEL_META, LEVEL_ORDER, levelProgressPercent } from "@/data/curriculum";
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

export function ProgressPage() {
  const today = localDateString();
  const dashboard = useQuery({
    queryKey: ["dashboard", today],
    queryFn: () => apiRequest<DashboardData>(`/dashboard?date=${today}`),
  });
  if (dashboard.isLoading || !dashboard.data)
    return (
      <div className="page">
        <Skeleton height={160} />
        <div className="grid-2">
          <Skeleton height={360} />
          <Skeleton height={360} />
        </div>
      </div>
    );

  const data = dashboard.data;
  const radarData = data.skillMastery.map((item) => ({
    skill: skillLabels[item.skill].replace(" English", ""),
    score: item.score,
  }));
  const weeklyMinutes = data.weeklyActivity.reduce((sum, item) => sum + item.minutes, 0);
  const weeklyXp = data.weeklyActivity.reduce((sum, item) => sum + item.xp, 0);
  const currentPercent = levelProgressPercent(data.profile.currentLevel, data.progress.totalXp);

  return (
    <div className="page">
      <PageHeader
        eyebrow="Evidence, not motivation"
        title="Progress Analytics"
        description="Use the data to choose the next constraint: more input, more output, better precision or stronger consistency."
        actions={
          <Pill tone="accent">
            <BarChart3 size={13} /> {weeklyXp} XP this week
          </Pill>
        }
      />

      <section className="metric-grid">
        <Card className="metric-card">
          <span className="metric-icon metric-purple">
            <Trophy size={18} />
          </span>
          <div>
            <small>Total XP</small>
            <strong>{data.progress.totalXp.toLocaleString()}</strong>
            <span className="metric-note">
              {Math.round(currentPercent)}% through {data.profile.currentLevel}
            </span>
          </div>
        </Card>
        <Card className="metric-card">
          <span className="metric-icon metric-orange">
            <Flame size={18} />
          </span>
          <div>
            <small>Consistency</small>
            <strong>
              {data.progress.streak}
              <em> days</em>
            </strong>
            <span className="metric-note">Longest: {data.progress.longestStreak}</span>
          </div>
        </Card>
        <Card className="metric-card">
          <span className="metric-icon metric-blue">
            <Clock3 size={18} />
          </span>
          <div>
            <small>Practice time</small>
            <strong>
              {weeklyMinutes}
              <em> min</em>
            </strong>
            <span className="metric-note">Last seven days</span>
          </div>
        </Card>
        <Card className="metric-card">
          <span className="metric-icon metric-green">
            <BrainCircuit size={18} />
          </span>
          <div>
            <small>Vocabulary</small>
            <strong>
              {data.progress.wordsMastered}
              <em> mastered</em>
            </strong>
            <span className="metric-note">{data.progress.wordsLearning} actively learning</span>
          </div>
        </Card>
      </section>

      <section className="analytics-grid">
        <Card>
          <div className="section-heading">
            <div>
              <p className="eyebrow">Fluency balance</p>
              <h2>Skill radar</h2>
            </div>
            <Target size={19} />
          </div>
          <div className="radar-chart">
            <ResponsiveContainer width="100%" height={330}>
              <RadarChart data={radarData} outerRadius="72%">
                <PolarGrid />
                <PolarAngleAxis
                  dataKey="skill"
                  tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                />
                <Radar
                  dataKey="score"
                  stroke="var(--accent)"
                  fill="var(--accent)"
                  fillOpacity={0.2}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <p className="chart-caption">
            The weakest axis is usually the best next investment—unless consistency is currently the
            bottleneck.
          </p>
        </Card>
        <Card>
          <div className="section-heading">
            <div>
              <p className="eyebrow">Last seven days</p>
              <h2>XP and time</h2>
            </div>
            <Activity size={19} />
          </div>
          <div className="weekly-chart large">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={data.weeklyActivity}
                margin={{ top: 20, right: 8, bottom: 0, left: -20 }}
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
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="xp" fill="var(--accent)" radius={[7, 7, 0, 0]} />
                <Bar dataKey="minutes" fill="var(--cyan)" radius={[7, 7, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-legend">
            <span>
              <i className="legend-accent" /> XP
            </span>
            <span>
              <i className="legend-cyan" /> Minutes
            </span>
          </div>
        </Card>
      </section>

      <section className="analytics-grid lower-grid">
        <Card>
          <div className="section-heading">
            <div>
              <p className="eyebrow">CEFR trajectory</p>
              <h2>Stage roadmap</h2>
            </div>
          </div>
          <div className="cefr-roadmap">
            {LEVEL_ORDER.map((level, index) => {
              const currentIndex = LEVEL_ORDER.indexOf(data.profile.currentLevel);
              const meta = LEVEL_META[level];
              const past = index < currentIndex;
              const current = level === data.profile.currentLevel;
              return (
                <div className={`${past ? "past" : ""} ${current ? "current" : ""}`} key={level}>
                  <span
                    className="level-code"
                    style={{
                      background: past || current ? meta.color : "var(--surface-subtle)",
                      color: past || current ? "#fff" : "var(--text-muted)",
                    }}
                  >
                    {past ? "✓" : level}
                  </span>
                  <span>
                    <strong>{meta.name}</strong>
                    <small>
                      {meta.xpStart.toLocaleString()}–{meta.xpEnd.toLocaleString()} XP
                    </small>
                  </span>
                  {current ? (
                    <ProgressBar value={currentPercent} style={{ background: meta.color }} />
                  ) : null}
                </div>
              );
            })}
          </div>
        </Card>
        <Card>
          <div className="section-heading">
            <div>
              <p className="eyebrow">Current diagnosis</p>
              <h2>Skill detail</h2>
            </div>
          </div>
          <div className="skill-diagnostics">
            {data.skillMastery.map((item) => (
              <div key={item.skill}>
                <div>
                  <span>{skillLabels[item.skill]}</span>
                  <strong>{item.score}%</strong>
                </div>
                <ProgressBar value={item.score} />
                <p>
                  {item.sessions} sessions ·{" "}
                  {item.score >= 75
                    ? "ready for harder constraints"
                    : item.score >= 55
                      ? "developing reliably"
                      : "priority opportunity"}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </section>

      <Card>
        <div className="section-heading">
          <div>
            <p className="eyebrow">Recent evidence</p>
            <h2>Activity ledger</h2>
          </div>
        </div>
        <div className="activity-table">
          <div className="activity-table-head">
            <span>Activity</span>
            <span>Skill</span>
            <span>Score</span>
            <span>Time</span>
            <span>XP</span>
          </div>
          {data.recentActivities.map((activity) => (
            <div className="activity-table-row" key={activity.id}>
              <span>
                <strong>{activity.title}</strong>
                <small>{formatRelativeDate(activity.createdAt)}</small>
              </span>
              <span>{skillLabels[activity.skill]}</span>
              <span>{activity.score === null ? "—" : `${activity.score}%`}</span>
              <span>{activity.durationMinutes} min</span>
              <span>+{activity.xp}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
