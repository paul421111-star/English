import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Keyboard,
  MessageCircleMore,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { Level } from "@shared/types";
import { apiRequest, jsonBody } from "@/api/client";
import { Card, EmptyState, PageHeader, Pill, ProgressBar } from "@/components/ui";
import { LEVEL_META, LEVEL_ORDER } from "@/data/curriculum";
import { SPEAKING_SCENARIOS } from "@/data/practiceContent";
import { useSpeechRecognition, useSpeechSynthesis } from "@/hooks/useSpeech";
import { speakingScore } from "@/utils/scoring";
import { localDateString } from "@/utils/date";

export function SpeakingPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const missionId = searchParams.get("mission") ?? undefined;
  const [selectedLevel, setSelectedLevel] = useState<Level>("A1");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [turnIndex, setTurnIndex] = useState(0);
  const [responses, setResponses] = useState<Array<{ text: string; score: number }>>([]);
  const [evaluated, setEvaluated] = useState(false);
  const [finished, setFinished] = useState(false);
  const scenarios = useMemo(
    () => SPEAKING_SCENARIOS.filter((item) => item.level === selectedLevel),
    [selectedLevel],
  );
  const scenario = SPEAKING_SCENARIOS.find((item) => item.id === activeId);
  const recognition = useSpeechRecognition("en-US");
  const voice = useSpeechSynthesis();

  const saveActivity = useMutation({
    mutationFn: (finalScore: number) =>
      apiRequest("/activities", {
        method: "POST",
        body: jsonBody({
          skill: "speaking",
          activityType: "guided-roleplay",
          title: scenario?.title ?? "Speaking practice",
          xp: Math.max(15, Math.round(finalScore / 3)),
          score: finalScore,
          durationMinutes: 15,
          localDate: localDateString(),
          itemId: missionId ?? scenario?.id,
          metadata: { turns: responses.length, speechRecognition: recognition.supported },
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["progress"] });
    },
  });

  useEffect(() => {
    setEvaluated(false);
    recognition.reset();
  }, [turnIndex]);

  const openScenario = (id: string) => {
    setActiveId(id);
    setTurnIndex(0);
    setResponses([]);
    setEvaluated(false);
    setFinished(false);
    recognition.reset();
  };

  const evaluate = () => {
    if (!scenario || !recognition.transcript.trim()) return;
    const turn = scenario.turns[turnIndex];
    if (!turn) return;
    const result = speakingScore(recognition.transcript, turn.example, turn.keywords);
    setResponses((value) => [
      ...value.slice(0, turnIndex),
      { text: recognition.transcript, score: result },
    ]);
    setEvaluated(true);
  };

  const next = () => {
    if (!scenario) return;
    if (turnIndex + 1 >= scenario.turns.length) {
      const finalResponses = responses;
      const finalScore = Math.round(
        finalResponses.reduce((sum, item) => sum + item.score, 0) /
          Math.max(1, finalResponses.length),
      );
      setFinished(true);
      saveActivity.mutate(finalScore);
      return;
    }
    setTurnIndex((value) => value + 1);
  };

  if (scenario) {
    const turn = scenario.turns[turnIndex];
    if (!turn) return null;
    const currentResult = responses[turnIndex];
    const finalScore = Math.round(
      responses.reduce((sum, item) => sum + item.score, 0) / Math.max(1, responses.length),
    );

    if (finished) {
      return (
        <div className="page result-page">
          <Card className="result-card speaking-result">
            <div className="result-orbit">
              <MessageCircleMore />
            </div>
            <p className="eyebrow">Role-play complete</p>
            <h1>
              {finalScore >= 80
                ? "Clear, purposeful and ready."
                : finalScore >= 60
                  ? "Communication achieved."
                  : "You stayed in the conversation."}
            </h1>
            <p>
              Your score combines target-language coverage, completeness and similarity to a strong
              example—not accent perfection.
            </p>
            <div className="result-score">
              <strong>{finalScore}%</strong>
              <span>+{Math.max(15, Math.round(finalScore / 3))} XP</span>
            </div>
            <div className="turn-review">
              {responses.map((response, index) => (
                <div key={index}>
                  <span>{index + 1}</span>
                  <p>{response.text}</p>
                  <strong>{response.score}%</strong>
                </div>
              ))}
            </div>
            <div className="result-actions">
              <button className="button button-secondary" onClick={() => openScenario(scenario.id)}>
                <RotateCcw size={15} /> Repeat
              </button>
              <button className="button button-primary" onClick={() => setActiveId(null)}>
                Choose another scenario <ArrowRight size={16} />
              </button>
            </div>
          </Card>
        </div>
      );
    }

    return (
      <div className="page speaking-session">
        <button
          className="back-link"
          onClick={() => {
            setActiveId(null);
            voice.stop();
            recognition.stop();
          }}
        >
          <ArrowLeft size={15} /> All speaking scenarios
        </button>
        <div className="speaking-header">
          <div>
            <p className="eyebrow">
              {scenario.level} role-play · Turn {turnIndex + 1} of {scenario.turns.length}
            </p>
            <h1>{scenario.title}</h1>
            <p>{scenario.situation}</p>
          </div>
          <Pill tone="accent">Objective: {scenario.objective}</Pill>
        </div>
        <ProgressBar
          value={((turnIndex + 1) / scenario.turns.length) * 100}
          style={{ background: LEVEL_META[scenario.level].color }}
        />

        <div className="conversation-stage">
          <Card className="coach-bubble">
            <div className="coach-avatar">OS</div>
            <div>
              <span>Conversation partner</span>
              <p>{turn.coach}</p>
              <button className="text-link" onClick={() => voice.speak(turn.coach, 0.95)}>
                <Volume2 size={14} /> Hear the line
              </button>
            </div>
          </Card>
          <Card className="response-panel">
            <p className="eyebrow">Your communication goal</p>
            <h2>{turn.prompt}</h2>
            <div className="response-input-wrap">
              <textarea
                value={recognition.transcript}
                onChange={(event) => recognition.setTranscript(event.target.value)}
                placeholder="Speak or type your response in English…"
                disabled={evaluated}
              />
              <div className="input-mode">
                <Keyboard size={14} />
                <span>Typing is always available</span>
              </div>
            </div>
            <div className="record-controls">
              {recognition.supported ? (
                <button
                  className={`record-button ${recognition.listening ? "recording" : ""}`}
                  onClick={() => (recognition.listening ? recognition.stop() : recognition.start())}
                  disabled={evaluated}
                >
                  {recognition.listening ? <MicOff /> : <Mic />}
                  <span>{recognition.listening ? "Stop recording" : "Record response"}</span>
                </button>
              ) : (
                <Pill tone="warning">Microphone recognition is unavailable in this browser</Pill>
              )}
              {!evaluated ? (
                <button
                  className="button button-primary"
                  onClick={evaluate}
                  disabled={!recognition.transcript.trim()}
                >
                  Evaluate response
                </button>
              ) : null}
            </div>
            {recognition.error ? <div className="inline-error">{recognition.error}</div> : null}

            {evaluated && currentResult ? (
              <div className="speaking-feedback">
                <div className="feedback-score">
                  <strong>{currentResult.score}%</strong>
                  <span>
                    {currentResult.score >= 75
                      ? "Strong functional response"
                      : currentResult.score >= 50
                        ? "Message delivered; add target language"
                        : "Build a more complete response"}
                  </span>
                </div>
                <div className="keyword-feedback">
                  <span>Target language</span>
                  {turn.keywords.map((keyword) => (
                    <Pill
                      key={keyword}
                      tone={
                        recognition.transcript.toLowerCase().includes(keyword.toLowerCase())
                          ? "success"
                          : "neutral"
                      }
                    >
                      {recognition.transcript.toLowerCase().includes(keyword.toLowerCase()) ? (
                        <Check size={12} />
                      ) : null}
                      {keyword}
                    </Pill>
                  ))}
                </div>
                <div className="model-answer">
                  <span>One strong version</span>
                  <p>{turn.example}</p>
                  <button className="text-link" onClick={() => voice.speak(turn.example, 0.9)}>
                    <Volume2 size={14} /> Shadow this response
                  </button>
                </div>
                <button className="button button-primary button-full" onClick={next}>
                  {turnIndex + 1 === scenario.turns.length
                    ? "Finish role-play"
                    : "Continue conversation"}{" "}
                  <ArrowRight size={16} />
                </button>
              </div>
            ) : null}
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Output under realistic constraints"
        title="Speaking Studio"
        description="Practice goal-driven role-plays with browser speech recognition, immediate language coverage and strong model responses."
        actions={
          <Pill tone="accent">
            <Mic size={13} /> Voice + text fallback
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
              onClick={() => setSelectedLevel(level)}
            >
              {level}
            </button>
          ))}
        </div>
        <span className="toolbar-note">One professional scenario per CEFR stage</span>
      </Card>
      {scenarios.length ? (
        <div className="scenario-grid">
          {scenarios.map((item) => (
            <button className="scenario-card" key={item.id} onClick={() => openScenario(item.id)}>
              <div className="scenario-top">
                <span
                  className="level-code"
                  style={{
                    background: LEVEL_META[item.level].soft,
                    color: LEVEL_META[item.level].color,
                  }}
                >
                  {item.level}
                </span>
                <MessageCircleMore size={20} />
              </div>
              <h2>{item.title}</h2>
              <p>{item.situation}</p>
              <div className="scenario-objective">
                <Sparkles size={15} />
                <span>{item.objective}</span>
              </div>
              <footer>
                <span>{item.turns.length} guided turns</span>
                <span>
                  Start <ArrowRight size={14} />
                </span>
              </footer>
            </button>
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={<MessageCircleMore />}
            title="No scenario for this level"
            description="Select another stage to continue practicing."
          />
        </Card>
      )}
    </div>
  );
}
