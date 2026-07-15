import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Ear,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiRequest, jsonBody } from "@/api/client";
import { Card, PageHeader, Pill, ProgressBar } from "@/components/ui";
import { PRONUNCIATION_TOPICS } from "@/data/legacyContent";
import { useSpeechRecognition, useSpeechSynthesis } from "@/hooks/useSpeech";
import { textSimilarity } from "@/utils/scoring";
import { localDateString } from "@/utils/date";

export function PronunciationPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const missionId = searchParams.get("mission") ?? undefined;
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [wordIndex, setWordIndex] = useState(0);
  const [attempts, setAttempts] = useState<Array<{ target: string; heard: string; score: number }>>(
    [],
  );
  const [evaluated, setEvaluated] = useState(false);
  const recognition = useSpeechRecognition("en-US");
  const voice = useSpeechSynthesis();
  const topic = activeIndex === null ? null : PRONUNCIATION_TOPICS[activeIndex];
  const practiceWords = useMemo(
    () =>
      topic?.example_words.flatMap((value) => value.split("/")).map((value) => value.trim()) ?? [],
    [topic],
  );
  const target = practiceWords[wordIndex % Math.max(1, practiceWords.length)] ?? "";

  const saveActivity = useMutation({
    mutationFn: (score: number) =>
      apiRequest("/activities", {
        method: "POST",
        body: jsonBody({
          skill: "pronunciation",
          activityType: "recognition-drill",
          title: topic?.sound ?? "Pronunciation drill",
          xp: Math.max(10, Math.round(score / 5)),
          score,
          durationMinutes: 10,
          localDate: localDateString(),
          itemId: missionId ?? `pronunciation-${activeIndex ?? 0}`,
          metadata: { attempts: attempts.length, topic: topic?.sound },
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["progress"] });
    },
  });

  const openTopic = (index: number) => {
    setActiveIndex(index);
    setWordIndex(0);
    setAttempts([]);
    setEvaluated(false);
    recognition.reset();
  };

  const evaluate = () => {
    if (!target || !recognition.transcript.trim()) return;
    const score = textSimilarity(recognition.transcript, target);
    setAttempts((value) => [...value, { target, heard: recognition.transcript.trim(), score }]);
    setEvaluated(true);
  };

  const nextWord = () => {
    setWordIndex((value) => value + 1);
    setEvaluated(false);
    recognition.reset();
  };

  const complete = () => {
    const average = Math.round(
      attempts.reduce((sum, attempt) => sum + attempt.score, 0) / Math.max(1, attempts.length),
    );
    saveActivity.mutate(average);
  };

  if (topic) {
    const last = attempts.at(-1);
    const average = Math.round(
      attempts.reduce((sum, attempt) => sum + attempt.score, 0) / Math.max(1, attempts.length),
    );
    return (
      <div className="page pronunciation-session">
        <button
          className="back-link"
          onClick={() => {
            setActiveIndex(null);
            voice.stop();
            recognition.stop();
          }}
        >
          <ArrowLeft size={15} /> All pronunciation targets
        </button>
        <PageHeader
          eyebrow="Brazilian learner focus"
          title={topic.sound}
          description={topic.description}
          actions={<Pill tone="warning">Recognition score ≠ phonetic diagnosis</Pill>}
        />
        <div className="pronunciation-grid">
          <aside>
            <Card className="challenge-card">
              <span>🇧🇷</span>
              <div>
                <p className="eyebrow">Common Brazilian pattern</p>
                <p>{topic.brazilian_challenge}</p>
              </div>
            </Card>
            <Card>
              <p className="eyebrow">Physical instructions</p>
              <div className="tip-list">
                {topic.tips.map((tip, index) => (
                  <div key={tip}>
                    <span>{index + 1}</span>
                    <p>{tip}</p>
                  </div>
                ))}
              </div>
            </Card>
            <Card>
              <p className="eyebrow">Minimal pairs</p>
              <div className="minimal-pairs">
                {topic.minimal_pairs.map(([first, second]) => (
                  <button
                    key={`${first}-${second}`}
                    onClick={() => voice.speak(`${first}. ${second}`, 0.75)}
                  >
                    <span>{first}</span>
                    <small>vs</small>
                    <span>{second}</span>
                    <Volume2 size={14} />
                  </button>
                ))}
              </div>
            </Card>
          </aside>

          <section>
            <Card className="pronunciation-console">
              <div className="practice-count">
                <span>Attempt {attempts.length + (evaluated ? 0 : 1)}</span>
                <span>Average {attempts.length ? `${average}%` : "—"}</span>
              </div>
              <ProgressBar value={Math.min(100, (attempts.length / 3) * 100)} />
              <div className="target-word">
                <p>Hear it. Shape it. Say it.</p>
                <h2>{target}</h2>
                <button className="sound-orb" onClick={() => voice.speak(target, 0.7)}>
                  <Volume2 />
                </button>
              </div>
              <div className="speech-capture">
                <textarea
                  value={recognition.transcript}
                  onChange={(event) => recognition.setTranscript(event.target.value)}
                  placeholder="Your recognized word appears here…"
                  disabled={evaluated}
                />
                <div className="capture-actions">
                  {recognition.supported ? (
                    <button
                      className={`record-button ${recognition.listening ? "recording" : ""}`}
                      onClick={() =>
                        recognition.listening ? recognition.stop() : recognition.start()
                      }
                      disabled={evaluated}
                    >
                      {recognition.listening ? <MicOff /> : <Mic />}
                      <span>{recognition.listening ? "Stop" : "Record word"}</span>
                    </button>
                  ) : null}
                  <button
                    className="button button-primary"
                    onClick={evaluate}
                    disabled={!recognition.transcript.trim() || evaluated}
                  >
                    Check recognition
                  </button>
                </div>
              </div>
              {recognition.error ? <div className="inline-error">{recognition.error}</div> : null}
              {evaluated && last ? (
                <div
                  className={`pronunciation-feedback ${last.score >= 80 ? "success" : "improve"}`}
                >
                  <div>
                    <strong>{last.score}%</strong>
                    <span>
                      {last.score >= 80
                        ? "Recognized clearly"
                        : "Try slower articulation and a stronger final sound"}
                    </span>
                  </div>
                  <p>
                    Target: <b>{last.target}</b> · Recognized: <b>{last.heard}</b>
                  </p>
                </div>
              ) : null}
              {evaluated ? (
                <div className="console-next">
                  <button
                    className="button button-secondary"
                    onClick={() => {
                      setEvaluated(false);
                      recognition.reset();
                    }}
                  >
                    <RotateCcw size={15} /> Try same word
                  </button>
                  <button className="button button-primary" onClick={nextWord}>
                    Next word <ArrowRight size={15} />
                  </button>
                </div>
              ) : null}
            </Card>

            {attempts.length >= 3 ? (
              <Card className="complete-pronunciation">
                <Check size={19} />
                <div>
                  <strong>Enough evidence for one focused loop.</strong>
                  <p>Save the session now or continue collecting attempts.</p>
                </div>
                <button
                  className="button button-primary"
                  onClick={complete}
                  disabled={saveActivity.isPending}
                >
                  Save +{Math.max(10, Math.round(average / 5))} XP
                </button>
              </Card>
            ) : null}
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Clarity before accent"
        title="Pronunciation Lab"
        description="Target the sounds, endings and rhythm patterns that most often reduce intelligibility for Brazilian Portuguese speakers."
        actions={
          <Pill tone="accent">
            <Ear size={13} /> Hear → shape → record
          </Pill>
        }
      />
      <div className="pronunciation-intro">
        <Card>
          <Sparkles size={22} />
          <div>
            <h2>Train the physical habit.</h2>
            <p>
              Speech recognition only confirms whether the browser understood the word. Use it as a
              practical signal, then rely on slow listening, mouth position and repeated shadowing.
            </p>
          </div>
        </Card>
      </div>
      <div className="sound-grid">
        {PRONUNCIATION_TOPICS.map((item, index) => (
          <button className="sound-card" key={item.sound} onClick={() => openTopic(index)}>
            <div className="sound-icon">
              <Volume2 />
            </div>
            <div>
              <small>FOCUS {String(index + 1).padStart(2, "0")}</small>
              <h2>{item.sound}</h2>
              <p>{item.description}</p>
              <span>
                {item.minimal_pairs.length} minimal pairs · {item.example_words.length} words
              </span>
            </div>
            <ArrowRight size={17} />
          </button>
        ))}
      </div>
    </div>
  );
}
