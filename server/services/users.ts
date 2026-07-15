import type { UserProfile } from "../../shared/types.js";
import type { AppDatabase } from "../db.js";

interface ProfileRow {
  id: string;
  email: string;
  display_name: string;
  current_level: UserProfile["currentLevel"];
  learning_goal: UserProfile["learningGoal"];
  daily_minutes: number;
  daily_xp_goal: number;
  english_only: number;
  theme: UserProfile["theme"];
  onboarding_complete: number;
  created_at: string;
}

export function getUserProfile(db: AppDatabase, userId: string): UserProfile | null {
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.display_name, u.created_at,
              p.current_level, p.learning_goal, p.daily_minutes, p.daily_xp_goal,
              p.english_only, p.theme, p.onboarding_complete
       FROM users u
       JOIN profiles p ON p.user_id = u.id
       WHERE u.id = ?`,
    )
    .get(userId) as ProfileRow | undefined;

  return row ? mapProfile(row) : null;
}

export function mapProfile(row: ProfileRow): UserProfile {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    currentLevel: row.current_level,
    learningGoal: row.learning_goal,
    dailyMinutes: row.daily_minutes,
    dailyXpGoal: row.daily_xp_goal,
    englishOnly: Boolean(row.english_only),
    theme: row.theme,
    onboardingComplete: Boolean(row.onboarding_complete),
    createdAt: row.created_at,
  };
}
