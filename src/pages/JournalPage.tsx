import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, FilePlus2, Lightbulb, NotebookPen, Save, Sparkles, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { JournalEntry } from "@shared/types";
import { apiRequest, jsonBody } from "@/api/client";
import { Button, Card, EmptyState, PageHeader, Pill, Skeleton } from "@/components/ui";
import { formatRelativeDate, localDateString } from "@/utils/date";
import { reviewWriting } from "@/utils/writingCoach";

const moods: JournalEntry["mood"][] = ["focused", "confident", "curious", "challenged", "proud"];
const prompts = [
  "What decision did I make today, and why?",
  "What did I understand today without translating?",
  "Describe one problem, its cause and the next action.",
  "What would I say differently in today’s conversation?",
  "Explain one part of my work to a smart non-specialist.",
];

export function JournalPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const missionId = searchParams.get("mission") ?? undefined;
  const [activeId, setActiveId] = useState<string | null>(null);
  const [title, setTitle] = useState("Today in English");
  const [content, setContent] = useState("");
  const [mood, setMood] = useState<JournalEntry["mood"]>("focused");
  const [saved, setSaved] = useState(false);

  const entries = useQuery({
    queryKey: ["journal"],
    queryFn: () => apiRequest<{ entries: JournalEntry[] }>("/journal"),
  });
  const suggestions = useMemo(() => reviewWriting(content), [content]);
  const words = content.split(/\s+/).filter(Boolean).length;

  const save = useMutation({
    mutationFn: () =>
      activeId
        ? apiRequest<{ entry: JournalEntry }>(`/journal/${activeId}`, {
            method: "PUT",
            body: jsonBody({ title, content, mood }),
          })
        : apiRequest<{ entry: JournalEntry }>("/journal", {
            method: "POST",
            body: jsonBody({ title, content, mood, localDate: localDateString(), missionId }),
          }),
    onSuccess: ({ entry }) => {
      setActiveId(entry.id);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1_500);
      void queryClient.invalidateQueries({ queryKey: ["journal"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["progress"] });
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/journal/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      newEntry();
      void queryClient.invalidateQueries({ queryKey: ["journal"] });
    },
  });

  const newEntry = () => {
    setActiveId(null);
    setTitle("Today in English");
    setContent("");
    setMood("focused");
  };

  const openEntry = (entry: JournalEntry) => {
    setActiveId(entry.id);
    setTitle(entry.title);
    setContent(entry.content);
    setMood(entry.mood);
  };

  return (
    <div className="page journal-page">
      <PageHeader
        eyebrow="Think before you translate"
        title="Think in English"
        description="Use short daily writing to convert passive knowledge into organized English thought. The coach highlights clarity signals without pretending to replace human feedback."
        actions={
          <Pill tone="accent">
            <NotebookPen size={13} /> {words} words
          </Pill>
        }
      />

      <div className="journal-layout">
        <aside className="journal-sidebar">
          <button className="button button-primary button-full" onClick={newEntry}>
            <FilePlus2 size={16} /> New entry
          </button>
          <Card className="prompt-card">
            <p className="eyebrow">Prompt of the day</p>
            <h3>{prompts[new Date().getDay() % prompts.length]}</h3>
            <button
              className="text-link"
              onClick={() =>
                setContent(
                  (value) => value || `${prompts[new Date().getDay() % prompts.length]}\n\n`,
                )
              }
            >
              Use this prompt
            </button>
          </Card>
          <div className="journal-history">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Writing history</p>
                <h2>Entries</h2>
              </div>
            </div>
            {entries.isLoading ? (
              <Skeleton height={240} />
            ) : entries.data?.entries.length ? (
              entries.data.entries.map((entry) => (
                <button
                  key={entry.id}
                  className={activeId === entry.id ? "active" : ""}
                  onClick={() => openEntry(entry)}
                >
                  <span>
                    <strong>{entry.title}</strong>
                    <small>
                      {entry.mood} · {formatRelativeDate(entry.updatedAt)}
                    </small>
                  </span>
                  <span>{entry.content.split(/\s+/).length}w</span>
                </button>
              ))
            ) : (
              <EmptyState
                icon={<NotebookPen />}
                title="No entries yet"
                description="Write the first five sentences without translating them first."
              />
            )}
          </div>
        </aside>

        <section className="journal-editor-area">
          <Card className="journal-editor">
            <div className="journal-editor-top">
              <input
                className="journal-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                aria-label="Journal title"
              />
              <div className="journal-actions">
                {activeId ? (
                  <button
                    className="icon-button"
                    onClick={() => remove.mutate(activeId)}
                    aria-label="Delete entry"
                  >
                    <Trash2 size={16} />
                  </button>
                ) : null}
                <Button
                  loading={save.isPending}
                  onClick={() => save.mutate()}
                  disabled={content.trim().length < 10}
                >
                  {saved ? <Check size={15} /> : <Save size={15} />}
                  {saved ? "Saved" : "Save entry"}
                </Button>
              </div>
            </div>
            <div className="mood-row">
              <span>Writing state</span>
              {moods.map((item) => (
                <button
                  key={item}
                  className={mood === item ? "active" : ""}
                  onClick={() => setMood(item)}
                >
                  {item}
                </button>
              ))}
            </div>
            <textarea
              className="journal-textarea"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="Write what you think—not what you can translate perfectly. Keep the idea moving…"
            />
            <footer className="editor-status">
              <span>
                {words} words · {Math.max(1, Math.round(words / 18))} min speaking equivalent
              </span>
              <span>Autosave is intentionally off: save a deliberate version.</span>
            </footer>
          </Card>

          <Card className="writing-coach">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Deterministic writing coach</p>
                <h2>Revision signals</h2>
              </div>
              <Lightbulb size={18} />
            </div>
            {suggestions.length ? (
              <div className="suggestion-list">
                {suggestions.map((suggestion) => (
                  <div
                    className={`suggestion suggestion-${suggestion.severity}`}
                    key={suggestion.title}
                  >
                    <Sparkles size={16} />
                    <span>
                      <strong>{suggestion.title}</strong>
                      <p>{suggestion.detail}</p>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="coach-empty">
                <Sparkles size={22} />
                <p>
                  Start writing. The coach will check sentence boundaries, clarity, connectors and a
                  few common Portuguese-to-English traps.
                </p>
              </div>
            )}
            <div className="self-review">
              <strong>Before you save</strong>
              <label>
                <input type="checkbox" /> I expressed one complete idea.
              </label>
              <label>
                <input type="checkbox" /> I used a connector or clear sequence.
              </label>
              <label>
                <input type="checkbox" /> I read the text aloud once.
              </label>
            </div>
          </Card>
        </section>
      </div>
    </div>
  );
}
