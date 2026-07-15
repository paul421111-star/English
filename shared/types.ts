export type Level = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export type Skill =
  | "vocabulary"
  | "grammar"
  | "listening"
  | "speaking"
  | "pronunciation"
  | "writing"
  | "work";

export type LearningGoal = "career" | "conversation" | "travel" | "certification" | "immersion";

export type ThemePreference = "system" | "light" | "dark";

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  currentLevel: Level;
  learningGoal: LearningGoal;
  dailyMinutes: number;
  dailyXpGoal: number;
  englishOnly: boolean;
  theme: ThemePreference;
  onboardingComplete: boolean;
  createdAt: string;
}

export interface ProgressSummary {
  totalXp: number;
  streak: number;
  longestStreak: number;
  lastActivityDate: string | null;
  todayXp: number;
  wordsLearning: number;
  wordsMastered: number;
  completedActivities: number;
}

export interface SkillMastery {
  skill: Skill;
  score: number;
  sessions: number;
  updatedAt: string;
}

export interface WeeklyActivity {
  date: string;
  xp: number;
  minutes: number;
}

export interface RecentActivity {
  id: string;
  skill: Skill;
  activityType: string;
  title: string;
  xp: number;
  score: number | null;
  durationMinutes: number;
  createdAt: string;
}

export interface DashboardData {
  profile: UserProfile;
  progress: ProgressSummary;
  skillMastery: SkillMastery[];
  weeklyActivity: WeeklyActivity[];
  recentActivities: RecentActivity[];
  dueVocabularyCount: number;
  openTasks: number;
}

export type VocabularyRating = "again" | "hard" | "good" | "easy";
export type VocabularyState = "new" | "learning" | "review" | "mastered";

export interface VocabularyReviewState {
  wordId: string;
  level: Level;
  state: VocabularyState;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  dueAt: string;
  lastReviewedAt: string | null;
  correctCount: number;
  wrongCount: number;
}

export interface JournalEntry {
  id: string;
  title: string;
  content: string;
  mood: "focused" | "confident" | "curious" | "challenged" | "proud";
  createdAt: string;
  updatedAt: string;
}

export interface DailyTask {
  id: string;
  title: string;
  context: "life" | "work" | "study";
  completed: boolean;
  scheduledFor: string;
  createdAt: string;
}

export type WorkDraftType = "email" | "standup" | "meeting" | "presentation";

export interface WorkDraft {
  id: string;
  draftType: WorkDraftType;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityInput {
  skill: Skill;
  activityType: string;
  title: string;
  xp: number;
  score?: number;
  durationMinutes?: number;
  localDate: string;
  itemId?: string;
  metadata?: Record<string, unknown>;
}

export interface ApiErrorShape {
  error: string;
  message: string;
  details?: unknown;
}

export interface AuthResponse {
  user: UserProfile;
}

export interface BackupExport {
  exportedAt: string;
  profile: UserProfile;
  progress: ProgressSummary;
  activities: RecentActivity[];
  vocabulary: VocabularyReviewState[];
  journal: JournalEntry[];
  tasks: DailyTask[];
  workDrafts: WorkDraft[];
}
