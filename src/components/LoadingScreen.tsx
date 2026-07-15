export function LoadingScreen({ label = "Loading EnglishOS…" }: { label?: string }) {
  return (
    <div className="loading-screen" role="status" aria-live="polite">
      <div className="brand-mark" aria-hidden="true">
        E
      </div>
      <div className="loading-orbit" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}
