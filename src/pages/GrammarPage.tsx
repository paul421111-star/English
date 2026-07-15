import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, BookOpenCheck, Check, CheckCircle2, Circle, X } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { Level } from "@shared/types";
import { apiRequest, jsonBody } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { Card, EmptyState, PageHeader, Pill, ProgressBar } from "@/components/ui";
import { SpeechButton } from "@/components/SpeechButton";
import { LEVEL_META, LEVEL_ORDER } from "@/data/curriculum";
import { GRAMMAR_LESSONS } from "@/data/legacyContent";
import { localDateString } from "@/utils/date";

type View = "list" | "lesson" | "quiz" | "result";

export function GrammarPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const missionId = searchParams.get("mission") ?? undefined;
  const [selectedLevel, setSelectedLevel] = useState<Level>(user?.currentLevel ?? "A1");
  const [view, setView] = useState<View>("list");
  const [lessonIndex, setLessonIndex] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const [score, setScore] = useState(0);

  const lessons = GRAMMAR_LESSONS[selectedLevel] ?? [];
  const lesson = lessons[lessonIndex];

  const saveActivity = useMutation({
    mutationFn: (finalScore: number) =>
      apiRequest<{ id: string }>("/activities", {
        method: "POST",
        body: jsonBody({
          skill: "grammar",
          activityType: "grammar-quiz",
          title: lesson?.title ?? "Grammar practice",
          xp: Math.max(8, Math.round(finalScore / 4)),
          score: finalScore,
          durationMinutes: Math.max(5, lesson?.exercises.length ? lesson.exercises.length * 2 : 5),
          localDate: localDateString(),
          itemId: missionId ?? `${selectedLevel.toLowerCase()}-grammar-${lessonIndex}`,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["progress"] });
    },
  });

  const openLesson = (index: number) => {
    setLessonIndex(index);
    setView("lesson");
    setQuestionIndex(0);
    setSelectedAnswer(null);
    setAnswered(false);
    setScore(0);
  };

  const startQuiz = () => {
    setView("quiz");
    setQuestionIndex(0);
    setSelectedAnswer(null);
    setAnswered(false);
    setScore(0);
  };

  const answer = (index: number) => {
    if (!lesson || answered) return;
    setSelectedAnswer(index);
    setAnswered(true);
    if (index === lesson.exercises[questionIndex]?.answer) setScore((value) => value + 1);
  };

  const next = () => {
    if (!lesson) return;
    if (questionIndex + 1 >= lesson.exercises.length) {
      const finalCorrect =
        score + (selectedAnswer === lesson.exercises[questionIndex]?.answer && !answered ? 1 : 0);
      const finalScore = Math.round((finalCorrect / lesson.exercises.length) * 100);
      setView("result");
      saveActivity.mutate(finalScore);
      return;
    }
    setQuestionIndex((value) => value + 1);
    setSelectedAnswer(null);
    setAnswered(false);
  };

  if (view === "lesson" && lesson) {
    return (
      <div className="page narrow-page">
        <button className="back-link" onClick={() => setView("list")}>
          <ArrowLeft size={15} /> All grammar lessons
        </button>
        <PageHeader
          eyebrow={`${selectedLevel} grammar · Concept → examples → retrieval`}
          title={lesson.title}
          description={lesson.explanation}
          actions={<Pill tone="accent">{lesson.exercises.length} exercises</Pill>}
        />
        <Card className="grammar-structure">
          <p className="eyebrow">Core structure</p>
          <code>{lesson.structure}</code>
        </Card>
        <Card>
          <div className="section-heading">
            <div>
              <p className="eyebrow">Pattern recognition</p>
              <h2>Examples in context</h2>
            </div>
            <SpeechButton text={lesson.examples.join(". ")} label="Hear all examples" />
          </div>
          <div className="example-list">
            {lesson.examples.map((example, index) => (
              <div key={example}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <p>{example}</p>
                <SpeechButton text={example} label="Listen" />
              </div>
            ))}
          </div>
        </Card>
        <button className="button button-primary button-full lesson-cta" onClick={startQuiz}>
          Start active recall <ArrowRight size={16} />
        </button>
      </div>
    );
  }

  if (view === "quiz" && lesson) {
    const question = lesson.exercises[questionIndex];
    if (!question) return null;
    return (
      <div className="page quiz-page">
        <button className="back-link" onClick={() => setView("lesson")}>
          <ArrowLeft size={15} /> Return to concept
        </button>
        <div className="quiz-header">
          <div>
            <p className="eyebrow">{lesson.title}</p>
            <h1>
              Question {questionIndex + 1} of {lesson.exercises.length}
            </h1>
          </div>
          <Pill>{selectedLevel}</Pill>
        </div>
        <ProgressBar
          value={((questionIndex + 1) / lesson.exercises.length) * 100}
          style={{ background: LEVEL_META[selectedLevel].color }}
        />
        <Card className="quiz-card">
          <h2>{question.question}</h2>
          <div className="answer-grid">
            {question.options.map((option, index) => {
              const correct = answered && index === question.answer;
              const wrong = answered && index === selectedAnswer && index !== question.answer;
              return (
                <button
                  key={option}
                  className={`${selectedAnswer === index ? "selected" : ""} ${correct ? "correct" : ""} ${wrong ? "wrong" : ""}`}
                  onClick={() => answer(index)}
                  disabled={answered}
                >
                  <span>{String.fromCharCode(65 + index)}</span>
                  <strong>{option}</strong>
                  {correct ? <Check size={17} /> : wrong ? <X size={17} /> : null}
                </button>
              );
            })}
          </div>
          {answered ? (
            <div
              className={`feedback-box ${selectedAnswer === question.answer ? "success" : "improve"}`}
            >
              <strong>
                {selectedAnswer === question.answer
                  ? "Correct. Lock in the reason."
                  : "Not yet. Update the pattern."}
              </strong>
              <p>{question.tip}</p>
            </div>
          ) : null}
          {answered ? (
            <button className="button button-primary button-full" onClick={next}>
              {questionIndex + 1 === lesson.exercises.length ? "Finish quiz" : "Next question"}{" "}
              <ArrowRight size={16} />
            </button>
          ) : null}
        </Card>
      </div>
    );
  }

  if (view === "result" && lesson) {
    const percent = Math.round((score / lesson.exercises.length) * 100);
    return (
      <div className="page result-page">
        <Card className="result-card">
          <div className="result-orbit">
            <CheckCircle2 />
          </div>
          <p className="eyebrow">Grammar loop complete</p>
          <h1>
            {percent >= 80
              ? "Pattern secured."
              : percent >= 50
                ? "Good signal. Review once."
                : "The gap is now visible."}
          </h1>
          <p>
            You answered {score} of {lesson.exercises.length} correctly in{" "}
            <strong>{lesson.title}</strong>.
          </p>
          <div className="result-score">
            <strong>{percent}%</strong>
            <span>+{Math.max(8, Math.round(percent / 4))} XP</span>
          </div>
          <div className="result-actions">
            <button className="button button-secondary" onClick={() => setView("lesson")}>
              Review concept
            </button>
            <button className="button button-primary" onClick={() => setView("list")}>
              Choose next lesson <ArrowRight size={16} />
            </button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Controlled language"
        title="Grammar Lab"
        description="Study grammar as a communication pattern, then prove retrieval under pressure. Explanations stay short; active use does the work."
        actions={
          <Pill tone="accent">
            <BookOpenCheck size={13} /> CEFR structured
          </Pill>
        }
      />
      <Card className="module-toolbar">
        <div className="level-tabs">
          {LEVEL_ORDER.map((level) => (
            <button
              key={level}
              className={selectedLevel === level ? "active" : ""}
              style={selectedLevel === level ? { background: LEVEL_META[level].color } : {}}
              onClick={() => {
                setSelectedLevel(level);
                setView("list");
              }}
            >
              {level}
            </button>
          ))}
        </div>
        <span className="toolbar-note">
          {LEVEL_META[selectedLevel].name} · {lessons.length} focused lessons
        </span>
      </Card>
      {lessons.length ? (
        <div className="lesson-list">
          {lessons.map((item, index) => (
            <button className="lesson-row" key={item.title} onClick={() => openLesson(index)}>
              <span className="lesson-status">
                <Circle size={19} />
              </span>
              <span className="lesson-copy">
                <small>LESSON {String(index + 1).padStart(2, "0")}</small>
                <strong>{item.title}</strong>
                <p>{item.explanation}</p>
              </span>
              <span className="lesson-meta">
                {item.exercises.length} exercises <ArrowRight size={15} />
              </span>
            </button>
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={<BookOpenCheck />}
            title="This stage is being expanded"
            description="Select another CEFR level to preview the complete progression."
          />
        </Card>
      )}
    </div>
  );
}
