import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BrainCircuit,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { Level, VocabularyRating, VocabularyReviewState } from "@shared/types";
import { apiRequest, jsonBody } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { Card, EmptyState, PageHeader, Pill, ProgressBar, Skeleton } from "@/components/ui";
import { SpeechButton } from "@/components/SpeechButton";
import { LEVEL_META, LEVEL_ORDER } from "@/data/curriculum";
import { VOCABULARY } from "@/data/legacyContent";
import { localDateString } from "@/utils/date";

interface VocabularyCard {
  id: string;
  level: Level;
  word: string;
  translation: string;
  example: string;
  phonetic: string;
  category: string;
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const ALL_CARDS: VocabularyCard[] = LEVEL_ORDER.flatMap((level) =>
  VOCABULARY[level].map((word) => ({
    ...word,
    level,
    id: `${level.toLowerCase()}-${slug(word.word)}`,
  })),
);

const ratingMeta: Record<VocabularyRating, { label: string; hint: string; className: string }> = {
  again: { label: "Again", hint: "10 min", className: "review-again" },
  hard: { label: "Hard", hint: "1+ day", className: "review-hard" },
  good: { label: "Good", hint: "Adaptive", className: "review-good" },
  easy: { label: "Easy", hint: "Longer", className: "review-easy" },
};

type Filter = "due" | "new" | "learning" | "mastered" | "all";

export function VocabularyPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const missionId = searchParams.get("mission") ?? undefined;
  const [selectedLevel, setSelectedLevel] = useState<Level>(user?.currentLevel ?? "A1");
  const [filter, setFilter] = useState<Filter>("due");
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);

  const reviewQuery = useQuery({
    queryKey: ["vocabulary-state"],
    queryFn: () => apiRequest<{ reviews: VocabularyReviewState[] }>("/vocabulary/state"),
  });
  const reviewMap = useMemo(
    () => new Map(reviewQuery.data?.reviews.map((review) => [review.wordId, review]) ?? []),
    [reviewQuery.data],
  );

  const cards = useMemo(() => {
    const now = Date.now();
    return ALL_CARDS.filter((card) => card.level === selectedLevel).filter((card) => {
      const review = reviewMap.get(card.id);
      if (filter === "all") return true;
      if (filter === "new") return !review;
      if (filter === "due")
        return Boolean(review && new Date(review.dueAt).getTime() <= now) || !review;
      if (filter === "learning") return review?.state === "learning" || review?.state === "review";
      return review?.state === "mastered";
    });
  }, [filter, reviewMap, selectedLevel]);

  useEffect(() => {
    setIndex(0);
    setFlipped(false);
  }, [selectedLevel, filter]);
  useEffect(() => {
    if (index >= cards.length) setIndex(0);
  }, [cards.length, index]);

  const reviewMutation = useMutation({
    mutationFn: (rating: VocabularyRating) => {
      const card = cards[index];
      if (!card) throw new Error("No card selected");
      return apiRequest<{ review: VocabularyReviewState; xpEarned: number }>("/vocabulary/review", {
        method: "POST",
        body: jsonBody({
          wordId: card.id,
          level: card.level,
          rating,
          localDate: localDateString(),
          missionId,
        }),
      });
    },
    onSuccess: (result) => {
      setSessionReviewed((value) => value + 1);
      setSessionXp((value) => value + result.xpEarned);
      setFlipped(false);
      setIndex((value) => (cards.length > 1 ? (value + 1) % cards.length : 0));
      void queryClient.invalidateQueries({ queryKey: ["vocabulary-state"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["progress"] });
    },
  });

  if (reviewQuery.isLoading)
    return (
      <div className="page">
        <Skeleton height={150} />
        <Skeleton height={460} />
      </div>
    );

  const card = cards[index];
  const levelReviews = ALL_CARDS.filter((item) => item.level === selectedLevel)
    .map((item) => reviewMap.get(item.id))
    .filter(Boolean) as VocabularyReviewState[];
  const mastered = levelReviews.filter((review) => review.state === "mastered").length;
  const learnedPercent =
    (mastered / Math.max(1, ALL_CARDS.filter((item) => item.level === selectedLevel).length)) * 100;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Memory engine"
        title="Vocabulary SRS"
        description="Build durable vocabulary with contextual cards and an adaptive review schedule. Say every word and example aloud."
        actions={
          <Pill tone="accent">
            <BrainCircuit size={13} /> {sessionReviewed} reviewed · +{sessionXp} XP
          </Pill>
        }
      />

      <Card className="module-toolbar">
        <div className="level-tabs" aria-label="Vocabulary level">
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
        <div className="filter-tabs">
          {(["due", "new", "learning", "mastered", "all"] as Filter[]).map((item) => (
            <button
              key={item}
              className={filter === item ? "active" : ""}
              onClick={() => setFilter(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="toolbar-progress">
          <span>{mastered} mastered</span>
          <ProgressBar
            value={learnedPercent}
            style={{ background: LEVEL_META[selectedLevel].color }}
          />
        </div>
      </Card>

      {card ? (
        <div className="vocab-layout">
          <section className="flashcard-stage">
            <div
              className={`flashcard ${flipped ? "flipped" : ""}`}
              onClick={() => setFlipped((value) => !value)}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") setFlipped((value) => !value);
              }}
            >
              <div className="flashcard-face flashcard-front">
                <div className="flashcard-top">
                  <Pill>{card.category}</Pill>
                  <span>
                    {index + 1} / {cards.length}
                  </span>
                </div>
                <div className="flashcard-word">
                  <h2>{card.word}</h2>
                  <p>{card.phonetic}</p>
                  <SpeechButton
                    text={`${card.word}. ${card.example}`}
                    label="Hear word + example"
                  />
                </div>
                <div className="flashcard-prompt">Tap to reveal meaning and context</div>
              </div>
              <div
                className="flashcard-face flashcard-back"
                style={{ background: LEVEL_META[selectedLevel].soft }}
              >
                <div className="flashcard-top">
                  <Pill tone="success">Context first</Pill>
                  <span>{selectedLevel}</span>
                </div>
                <div className="flashcard-meaning">
                  <span>Meaning</span>
                  <h2>
                    {user?.englishOnly
                      ? "Recall the meaning before using translation."
                      : card.translation}
                  </h2>
                  <blockquote>“{card.example}”</blockquote>
                  <SpeechButton text={card.example} label="Hear example" />
                </div>
                <div className="flashcard-prompt">Rate the memory, not your confidence</div>
              </div>
            </div>

            <div className="flashcard-navigation">
              <button
                className="icon-button large"
                onClick={() => {
                  setFlipped(false);
                  setIndex((value) => (value - 1 + cards.length) % cards.length);
                }}
                aria-label="Previous card"
              >
                <ChevronLeft />
              </button>
              <button
                className="icon-button large"
                onClick={() => {
                  setFlipped(false);
                  setIndex(Math.floor(Math.random() * cards.length));
                }}
                aria-label="Random card"
              >
                <RotateCcw />
              </button>
              <button
                className="icon-button large"
                onClick={() => {
                  setFlipped(false);
                  setIndex((value) => (value + 1) % cards.length);
                }}
                aria-label="Next card"
              >
                <ChevronRight />
              </button>
            </div>

            <div className="review-buttons" aria-label="Review rating">
              {(Object.keys(ratingMeta) as VocabularyRating[]).map((rating) => {
                const meta = ratingMeta[rating];
                return (
                  <button
                    key={rating}
                    disabled={reviewMutation.isPending}
                    className={meta.className}
                    onClick={() => reviewMutation.mutate(rating)}
                  >
                    <strong>{meta.label}</strong>
                    <span>{meta.hint}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <aside className="vocab-side">
            <Card>
              <p className="eyebrow">Current memory</p>
              <h3>{reviewMap.get(card.id)?.state ?? "New word"}</h3>
              <div className="memory-stats">
                <div>
                  <Clock3 size={15} />
                  <span>
                    Interval<strong>{reviewMap.get(card.id)?.intervalDays ?? 0} days</strong>
                  </span>
                </div>
                <div>
                  <Check size={15} />
                  <span>
                    Correct<strong>{reviewMap.get(card.id)?.correctCount ?? 0}</strong>
                  </span>
                </div>
                <div>
                  <RotateCcw size={15} />
                  <span>
                    Missed<strong>{reviewMap.get(card.id)?.wrongCount ?? 0}</strong>
                  </span>
                </div>
              </div>
            </Card>
            <Card className="method-card">
              <Sparkles size={19} />
              <h3>Expert review loop</h3>
              <ol>
                <li>Predict the meaning.</li>
                <li>Say the word and a sentence.</li>
                <li>Reveal and compare.</li>
                <li>Rate honestly.</li>
              </ol>
            </Card>
          </aside>
        </div>
      ) : (
        <Card>
          <EmptyState
            icon={<BrainCircuit />}
            title="No cards in this view"
            description="Change the filter or level. A clear review queue is a good sign."
            action={
              <button className="button button-secondary" onClick={() => setFilter("all")}>
                Show all words
              </button>
            }
          />
        </Card>
      )}
    </div>
  );
}
