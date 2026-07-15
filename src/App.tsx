import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/AppShell";
import { OnboardingGate, ProtectedRoute } from "@/auth/RouteGuards";
import { LoadingScreen } from "@/components/LoadingScreen";

const AuthPage = lazy(() =>
  import("@/pages/AuthPage").then((module) => ({ default: module.AuthPage })),
);
const DashboardPage = lazy(() =>
  import("@/pages/DashboardPage").then((module) => ({ default: module.DashboardPage })),
);
const GrammarPage = lazy(() =>
  import("@/pages/GrammarPage").then((module) => ({ default: module.GrammarPage })),
);
const JournalPage = lazy(() =>
  import("@/pages/JournalPage").then((module) => ({ default: module.JournalPage })),
);
const ListeningPage = lazy(() =>
  import("@/pages/ListeningPage").then((module) => ({ default: module.ListeningPage })),
);
const NotFoundPage = lazy(() =>
  import("@/pages/NotFoundPage").then((module) => ({ default: module.NotFoundPage })),
);
const OnboardingPage = lazy(() =>
  import("@/pages/OnboardingPage").then((module) => ({ default: module.OnboardingPage })),
);
const PathPage = lazy(() =>
  import("@/pages/PathPage").then((module) => ({ default: module.PathPage })),
);
const ProgressPage = lazy(() =>
  import("@/pages/ProgressPage").then((module) => ({ default: module.ProgressPage })),
);
const PronunciationPage = lazy(() =>
  import("@/pages/PronunciationPage").then((module) => ({ default: module.PronunciationPage })),
);
const SettingsPage = lazy(() =>
  import("@/pages/SettingsPage").then((module) => ({ default: module.SettingsPage })),
);
const SpeakingPage = lazy(() =>
  import("@/pages/SpeakingPage").then((module) => ({ default: module.SpeakingPage })),
);
const VocabularyPage = lazy(() =>
  import("@/pages/VocabularyPage").then((module) => ({ default: module.VocabularyPage })),
);
const WorkStudioPage = lazy(() =>
  import("@/pages/WorkStudioPage").then((module) => ({ default: module.WorkStudioPage })),
);

export default function App() {
  return (
    <Suspense fallback={<LoadingScreen label="Loading the next English workspace…" />}>
      <Routes>
        <Route path="/auth" element={<AuthPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<OnboardingGate />}>
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route element={<AppShell />}>
              <Route index element={<DashboardPage />} />
              <Route path="path" element={<PathPage />} />
              <Route path="vocabulary" element={<VocabularyPage />} />
              <Route path="grammar" element={<GrammarPage />} />
              <Route path="listening" element={<ListeningPage />} />
              <Route path="speaking" element={<SpeakingPage />} />
              <Route path="pronunciation" element={<PronunciationPage />} />
              <Route path="work-studio" element={<WorkStudioPage />} />
              <Route path="journal" element={<JournalPage />} />
              <Route path="progress" element={<ProgressPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="home" element={<Navigate to="/" replace />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
