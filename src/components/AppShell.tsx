import {
  BarChart3,
  BookOpenText,
  BrainCircuit,
  BriefcaseBusiness,
  ChevronRight,
  Headphones,
  House,
  LogOut,
  Menu,
  MessageCircleMore,
  Mic2,
  NotebookPen,
  Route,
  Settings,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { formatLongDate } from "@/utils/date";

const sections = [
  {
    label: "Today",
    items: [
      { to: "/", label: "Command Center", icon: House },
      { to: "/path", label: "Learning Path", icon: Route },
    ],
  },
  {
    label: "Practice",
    items: [
      { to: "/vocabulary", label: "Vocabulary SRS", icon: BrainCircuit },
      { to: "/grammar", label: "Grammar Lab", icon: BookOpenText },
      { to: "/listening", label: "Listening Lab", icon: Headphones },
      { to: "/speaking", label: "Speaking Studio", icon: MessageCircleMore },
      { to: "/pronunciation", label: "Pronunciation", icon: Mic2 },
    ],
  },
  {
    label: "English everywhere",
    items: [
      { to: "/work-studio", label: "Work Studio", icon: BriefcaseBusiness },
      { to: "/journal", label: "Think in English", icon: NotebookPen },
    ],
  },
  {
    label: "System",
    items: [
      { to: "/progress", label: "Analytics", icon: BarChart3 },
      { to: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

const routeTitles: Record<string, string> = {
  "/": "Command Center",
  "/path": "Learning Path",
  "/vocabulary": "Vocabulary SRS",
  "/grammar": "Grammar Lab",
  "/listening": "Listening Lab",
  "/speaking": "Speaking Studio",
  "/pronunciation": "Pronunciation Lab",
  "/work-studio": "Work Studio",
  "/journal": "Think in English",
  "/progress": "Progress Analytics",
  "/settings": "Settings",
};

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();

  return (
    <div className="app-frame">
      {mobileOpen ? (
        <button
          className="sidebar-scrim"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        />
      ) : null}
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">E</div>
          <div>
            <strong>EnglishOS</strong>
            <span>Live in English</span>
          </div>
          <button
            className="icon-button sidebar-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="level-card">
          <div>
            <span>Current operating level</span>
            <strong>{user?.currentLevel}</strong>
          </div>
          <Sparkles size={18} />
          <p>
            {user?.englishOnly
              ? "English-only mode is active."
              : "Build the habit. Reduce translation."}
          </p>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          {sections.map((section) => (
            <div className="nav-section" key={section.label}>
              <p>{section.label}</p>
              {section.items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === "/"}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) => `nav-link ${isActive ? "nav-link-active" : ""}`}
                >
                  <Icon size={17} />
                  <span>{label}</span>
                  <ChevronRight size={14} className="nav-arrow" />
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-profile">
          <div className="avatar">{user?.displayName.slice(0, 1).toUpperCase()}</div>
          <div>
            <strong>{user?.displayName}</strong>
            <span>{user?.learningGoal.replace("-", " ")}</span>
          </div>
          <button className="icon-button" onClick={() => void logout()} aria-label="Sign out">
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={20} />
          </button>
          <div>
            <p>{formatLongDate()}</p>
            <strong>{routeTitles[location.pathname] ?? "EnglishOS"}</strong>
          </div>
          <div className="topbar-status">
            <span className="live-dot" />
            <span>{user?.englishOnly ? "English-only" : "Immersion mode"}</span>
            <Volume2 size={15} />
          </div>
        </header>
        <main id="main-content" className="main-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
