import { Square, Volume2 } from "lucide-react";
import { useSpeechSynthesis } from "@/hooks/useSpeech";

export function SpeechButton({
  text,
  rate = 1,
  label = "Listen",
}: {
  text: string;
  rate?: number;
  label?: string;
}) {
  const { supported, speaking, speak, stop } = useSpeechSynthesis();
  if (!supported) return null;
  return (
    <button
      type="button"
      className="button button-secondary button-compact"
      onClick={() => (speaking ? stop() : speak(text, rate))}
      aria-pressed={speaking}
    >
      {speaking ? <Square size={14} /> : <Volume2 size={15} />}
      {speaking ? "Stop" : label}
    </button>
  );
}
