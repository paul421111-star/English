import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check, Clock3, LockKeyhole, Route, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import type { ProgressSummary } from "@shared/types";
import { apiRequest } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { Card, PageHeader, Pill, ProgressBar, Skeleton } from "@/components/ui";
import { CURRICULUM, LEVEL_META, LEVEL_ORDER, levelProgressPercent } from "@/data/curriculum";
import { localDateString } from "@/utils/date";

export function PathPage() {
  const { user } = useAuth();
  const today = localDateString();
  const progress = useQuery({
    queryKey: ["progress", today],
    queryFn: () =>
      apiRequest<{ summary: ProgressSummary; completedItemIds: string[] }>(
        `/progress?date=${today}`,
      ),
  });

  if (!user || progress.isLoading || !progress.data)
    return (
      <div className="page">
        <Skeleton height={160} />
        <Skeleton height={500} />
      </div>
    );
  const completed = new Set(progress.data.completedItemIds);
  const currentIndex = LEVEL_ORDER.indexOf(user.currentLevel);

  return (
    <div className="page">
      <PageHeader
        eyebrow="A1 → C2 architecture"
        title="Your complete fluency path"
        description="Eighteen outcome-based units connect language knowledge to real communication. Open any stage, but keep your daily focus narrow."
        actions={
          <Pill tone="accent">
            <Route size={13} /> {progress.data.summary.completedActivities} loops completed
          </Pill>
        }
      />

      <Card className="path-overview">
        <div>
          <p className="eyebrow">Current stage</p>
          <h2>
            {user.currentLevel} · {LEVEL_META[user.currentLevel].name}
          </h2>
          <p>{LEVEL_META[user.currentLevel].promise}</p>
        </div>
        <div>
          <strong>
            {Math.round(levelProgressPercent(user.currentLevel, progress.data.summary.totalXp))}%
          </strong>
          <ProgressBar
            value={levelProgressPercent(user.currentLevel, progress.data.summary.totalXp)}
            style={{ background: LEVEL_META[user.currentLevel].color }}
          />
          <span>{progress.data.summary.totalXp.toLocaleString()} total XP</span>
        </div>
      </Card>

      <div className="path-levels">
        {LEVEL_ORDER.map((level, levelIndex) => {
          const meta = LEVEL_META[level];
          const units = CURRICULUM.filter((unit) => unit.level === level);
          const past = levelIndex < currentIndex;
          const current = level === user.currentLevel;
          const future = levelIndex > currentIndex;
          const missionCount = units.flatMap((unit) => unit.missions).length;
          const completedCount = units
            .flatMap((unit) => unit.missions)
            .filter((mission) => completed.has(mission.id)).length;
          return (
            <section className={`path-level ${current ? "path-level-current" : ""}`} key={level}>
              <div className="path-level-heading">
                <div
                  className="level-code large"
                  style={{ background: meta.soft, color: meta.color }}
                >
                  {past ? <Check size={20} /> : level}
                </div>
                <div>
                  <div className="path-title-line">
                    <h2>{meta.name}</h2>
                    {current ? (
                      <Pill tone="accent">Current stage</Pill>
                    ) : future ? (
                      <Pill>
                        <LockKeyhole size={12} /> Preview
                      </Pill>
                    ) : (
                      <Pill tone="success">Passed stage</Pill>
                    )}
                  </div>
                  <p>{meta.promise}</p>
                </div>
                <div className="level-completion">
                  <strong>
                    {completedCount}/{missionCount}
                  </strong>
                  <span>missions</span>
                </div>
              </div>
              <div className="unit-grid">
                {units.map((unit) => {
                  const unitDone = unit.missions.filter((mission) =>
                    completed.has(mission.id),
                  ).length;
                  return (
                    <Card className="unit-card" key={unit.id}>
                      <div className="unit-index">UNIT {String(unit.index).padStart(2, "0")}</div>
                      <h3>{unit.title}</h3>
                      <p>{unit.theme}</p>
                      <div className="unit-outcome">
                        <Sparkles size={15} />
                        <span>{unit.outcome}</span>
                      </div>
                      <div className="unit-meta">
                        <span>
                          <Clock3 size={13} />{" "}
                          {unit.missions.reduce((sum, mission) => sum + mission.minutes, 0)} min
                        </span>
                        <span>
                          {unitDone}/{unit.missions.length} complete
                        </span>
                      </div>
                      <ProgressBar
                        value={(unitDone / unit.missions.length) * 100}
                        style={{ background: meta.color }}
                      />
                      <div className="unit-missions">
                        {unit.missions.map((mission) => (
                          <Link key={mission.id} to={`${mission.route}?mission=${mission.id}`}>
                            <span
                              className={
                                completed.has(mission.id) ? "mission-dot done" : "mission-dot"
                              }
                            >
                              {completed.has(mission.id) ? <Check size={11} /> : null}
                            </span>
                            <span>
                              <strong>{mission.title}</strong>
                              <small>
                                {mission.skill} · +{mission.xp} XP
                              </small>
                            </span>
                            <ArrowRight size={14} />
                          </Link>
                        ))}
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
