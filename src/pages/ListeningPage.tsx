import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Gauge, Headphones, Pause, Play, RotateCcw, Sparkles, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { Level } from "@shared/types";
import { apiRequest, jsonBody } from "@/api/client";
import { Card, PageHeader, Pill, ProgressBar } from "@/components/ui";
import { LEVEL_META, LEVEL_ORDER } from "@/data/curriculum";
import { LISTENING_SESSIONS } from "@/data/practiceContent";
import { useSpeechSynthesis } from "@/hooks/useSpeech";
import { listeningScore, textSimilarity } from "@/utils/scoring";
import { localDateString } from "@/utils/date";

export function ListeningPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const missionId = searchParams.get("mission") ?? undefined;
  const [selectedLevel, setSelectedLevel] = useState<Level>("A1");
  const sessions = useMemo(
    () => LISTENING_SESSIONS.filter((item) => item.level === selectedLevel),
    [selectedLevel],
  );
  const [activeId, setActiveId] = useState(LISTENING_SESSIONS[0]?.id ?? "");
  const session = sessions.find((item) => item.id === activeId) ?? sessions[0];
  const [speed, setSpeed] = useState(0.9);
  const [dictation, setDictation] = useState("");
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [plays, setPlays] = useState(0);
  const { supported, speaking, speak, stop } = useSpeechSynthesis();

  const saveActivity = useMutation({
    mutationFn: (finalScore: number) =>
      apiRequest("/activities", {
        method: "POST",
        body: jsonBody({
          skill: "listening",
          activityType: "active-listening",
          title: session?.title ?? "Listening practice",
          xp: Math.max(10, Math.round(finalScore / 4)),
          score: finalScore,
          durationMinutes: 12,
          localDate: localDateString(),
          itemId: missionId ?? session?.id,
          metadata: {
            plays,
            speed,
            dictationSimilarity: session ? textSimilarity(dictation, session.dictationTarget) : 0,
          },
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["progress"] });
    },
  });

  const reset = (id?: string) => {
    if (id) setActiveId(id);
    setDictation("");
    setAnswers({});
    setSubmitted(false);
    setScore(0);
    setPlays(0);
    stop();
  };

  const changeLevel = (level: Level) => {
    setSelectedLevel(level);
    const first = LISTENING_SESSIONS.find((item) => item.level === level);
    reset(first?.id);
  };

  const play = () => {
    if (!session) return;
    if (speaking) stop();
    else {
      speak(session.transcript, speed);
      setPlays((value) => value + 1);
    }
  };

  const submit = () => {
    if (!session) return;
    const result = listeningScore(answers, session.questions, dictation, session.dictationTarget);
    setScore(result);
    setSubmitted(true);
    saveActivity.mutate(result);
  };

  if (!session) return null;
  const dictationScore = textSimilarity(dictation, session.dictationTarget);

  return (
    <div className="page">
      <PageHeader
        eyebrow="Input that becomes output"
        title="Listening Lab"
        description="Listen without the transcript, reconstruct one sentence and prove comprehension. Replay deliberately—not automatically."
        actions={
          <Pill tone="accent">
            <Headphones size={13} /> Speech-powered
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
              onClick={() => changeLevel(level)}
            >
              {level}
            </button>
          ))}
        </div>
        <span className="toolbar-note">One calibrated session per CEFR stage</span>
      </Card>

      <div className="listening-layout">
        <aside className="session-rail">
          {sessions.map((item) => (
            <button
              key={item.id}
              className={session.id === item.id ? "active" : ""}
              onClick={() => reset(item.id)}
            >
              <span>
                <Headphones size={16} />
              </span>
              <div>
                <small>
                  {item.level} · {item.context}
                </small>
                <strong>{item.title}</strong>
              </div>
            </button>
          ))}
          <Card className="method-card">
            <Sparkles size={18} />
            <h3>The three-pass method</h3>
            <ol>
              <li>Main idea only.</li>
              <li>Dictate exact language.</li>
              <li>Confirm with transcript.</li>
            </ol>
          </Card>
        </aside>

        <section className="listening-workspace">
          <Card className="audio-console">
            <div className="audio-copy">
              <p className="eyebrow">{session.level} listening scenario</p>
              <h2>{session.title}</h2>
              <p>{session.context}</p>
            </div>
            <button
              className={`audio-play ${speaking ? "active" : ""}`}
              onClick={play}
              disabled={!supported}
            >
              {speaking ? <Pause /> : <Play />}
            </button>
            <div className="audio-wave" aria-hidden="true">
              {Array.from({ length: 26 }, (_, index) => (
                <span key={index} style={{ height: `${18 + ((index * 17) % 45)}%` }} />
              ))}
            </div>
            <div className="audio-controls">
              <span>
                <Gauge size={15} /> Speed
              </span>
              {[0.75, 0.9, 1, 1.15].map((rate) => (
                <button
                  key={rate}
                  className={speed === rate ? "active" : ""}
                  onClick={() => setSpeed(rate)}
                >
                  {rate}×
                </button>
              ))}
              <span>
                {plays} play{plays === 1 ? "" : "s"}
              </span>
            </div>
          </Card>

          <Card>
            <div className="section-heading">
              <div>
                <p className="eyebrow">Precision listening</p>
                <h2>Reconstruct the target sentence</h2>
              </div>
              {submitted ? (
                <Pill tone={dictationScore >= 75 ? "success" : "warning"}>
                  {dictationScore}% match
                </Pill>
              ) : null}
            </div>
            <textarea
              className="dictation-input"
              value={dictation}
              onChange={(event) => setDictation(event.target.value)}
              placeholder="Type exactly what you hear…"
              disabled={submitted}
            />
            {submitted ? (
              <div className="dictation-answer">
                <span>Target sentence</span>
                <p>{session.dictationTarget}</p>
              </div>
            ) : null}
          </Card>

          <Card>
            <div className="section-heading">
              <div>
                <p className="eyebrow">Meaning check</p>
                <h2>Comprehension</h2>
              </div>
              <span className="section-counter">
                {Object.keys(answers).length}/{session.questions.length} answered
              </span>
            </div>
            <div className="listening-questions">
              {session.questions.map((question, questionIndex) => (
                <div className="listening-question" key={question.question}>
                  <strong>
                    {questionIndex + 1}. {question.question}
                  </strong>
                  <div>
                    {question.options.map((option, optionIndex) => {
                      const selected = answers[questionIndex] === optionIndex;
                      const correct = submitted && optionIndex === question.answer;
                      const wrong = submitted && selected && optionIndex !== question.answer;
                      return (
                        <button
                          key={option}
                          className={`${selected ? "selected" : ""} ${correct ? "correct" : ""} ${wrong ? "wrong" : ""}`}
                          onClick={() =>
                            !submitted &&
                            setAnswers((value) => ({ ...value, [questionIndex]: optionIndex }))
                          }
                        >
                          <span>{option}</span>
                          {correct ? <Check size={15} /> : wrong ? <X size={15} /> : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {!submitted ? (
            <button
              className="button button-primary button-full"
              disabled={
                !dictation.trim() || Object.keys(answers).length !== session.questions.length
              }
              onClick={submit}
            >
              Score this listening loop
            </button>
          ) : (
            <Card className="listening-result">
              <div className="result-score compact">
                <strong>{score}%</strong>
                <span>Listening score · +{Math.max(10, Math.round(score / 4))} XP</span>
              </div>
              <div>
                <p className="eyebrow">Full transcript</p>
                <p>{session.transcript}</p>
                <div className="phrase-chips">
                  {session.keyPhrases.map((phrase) => (
                    <span key={phrase}>{phrase}</span>
                  ))}
                </div>
              </div>
              <button className="button button-secondary" onClick={() => reset(session.id)}>
                <RotateCcw size={15} /> Repeat intentionally
              </button>
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}
