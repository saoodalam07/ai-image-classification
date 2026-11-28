import ConfidenceBar from "./ConfidenceBar";

export interface ClassificationResult {
  cnn: { cat: number; dog: number; bird: number };
  xgboost: { cat: number; dog: number; bird: number };
  final: { cat: number; dog: number; bird: number };
  prediction: "cat" | "dog" | "bird" | "none";
  processingTime: number;
  reason?: string;
}

const species = ["cat", "dog", "bird"] as const;
const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const ClassificationResults = ({ result, onRetry }: { result: ClassificationResult; onRetry: () => void }) => {
  if (result.prediction === "none") {
    return (
      <div role="status">
        <h2 className="text-2xl font-semibold tracking-tight">No cat, dog or bird found</h2>
        <p className="mt-2 text-sm text-muted-foreground max-w-prose">
          {result.reason || "This classifier only recognises cats, dogs and birds."} Try a clearer photo with one animal in the middle.
        </p>
        <button
          onClick={onRetry}
          className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          Try another photo
        </button>
      </div>
    );
  }

  const confidence = result.final[result.prediction];

  return (
    <div role="status">
      <h2 className="text-4xl font-semibold tracking-tight">It's a {result.prediction}</h2>
      <p className="mt-1 text-sm text-muted-foreground tabular-nums">
        {confidence.toFixed(1)}% confident, in {(result.processingTime / 1000).toFixed(1)} s
      </p>

      <div className="mt-5 space-y-3">
        {species.map((s) => (
          <ConfidenceBar key={s} label={label(s)} value={result.final[s]} highlight={s === result.prediction} />
        ))}
      </div>

      <details className="mt-5 group">
        <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground transition-colors">
          How each model voted
        </summary>
        <div className="mt-3 grid gap-5 sm:grid-cols-2">
          {([
            ["CNN", result.cnn],
            ["XGBoost", result.xgboost],
          ] as const).map(([name, scores]) => (
            <div key={name} className="space-y-2">
              <p className="text-sm font-medium">{name}</p>
              {species.map((s) => (
                <ConfidenceBar key={s} label={label(s)} value={scores[s]} highlight={s === result.prediction} />
              ))}
            </div>
          ))}
        </div>
      </details>
    </div>
  );
};

export default ClassificationResults;
