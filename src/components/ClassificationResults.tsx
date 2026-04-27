import { Cat, Dog, Bird, Brain, TreePine, AlertCircle } from "lucide-react";
import ConfidenceBar from "./ConfidenceBar";

export interface ClassificationResult {
  cnn: { cat: number; dog: number; bird: number };
  xgboost: { cat: number; dog: number; bird: number };
  final: { cat: number; dog: number; bird: number };
  prediction: "cat" | "dog" | "bird" | "none";
  processingTime: number;
  reason?: string;
}

const icons = {
  cat: Cat,
  dog: Dog,
  bird: Bird,
  none: AlertCircle,
};

const labelColors: Record<string, string> = {
  cat: "bg-cat",
  dog: "bg-dog",
  bird: "bg-bird",
};

const predictionBorders: Record<string, string> = {
  cat: "border-cat/40",
  dog: "border-dog/40",
  bird: "border-bird/40",
};

const ClassificationResults = ({ result }: { result: ClassificationResult }) => {
  if (result.prediction === "none") {
    return (
      <div className="space-y-5 animate-float-up">
        <div className="glass-card p-5 border border-destructive/40">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-destructive/15">
              <AlertCircle className="w-8 h-8 text-destructive" />
            </div>
            <div className="flex-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wider">No match</p>
              <p className="text-2xl font-bold text-foreground">Not a cat, dog, or bird</p>
              <p className="text-sm text-muted-foreground mt-2">
                {result.reason || "This model only classifies images of cats, dogs, or birds. Please upload a clear image of one of these animals."}
              </p>
              <p className="text-xs text-muted-foreground mt-2 font-mono">{result.processingTime}ms</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const PredIcon = icons[result.prediction];
  const confidence = result.final[result.prediction];

  return (
    <div className="space-y-5 animate-float-up">
      {/* Prediction */}
      <div className={`glass-card p-5 border ${predictionBorders[result.prediction]}`}>
        <div className="flex items-center gap-4">
          <div className={`p-3 rounded-xl ${labelColors[result.prediction]}/15`}>
            <PredIcon className={`w-8 h-8 text-${result.prediction}`} />
          </div>
          <div className="flex-1">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Prediction</p>
            <p className="text-2xl font-bold capitalize text-foreground">{result.prediction}</p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold font-mono text-primary">{confidence.toFixed(1)}%</p>
            <p className="text-xs text-muted-foreground">{result.processingTime}ms</p>
          </div>
        </div>
      </div>

      {/* CNN Results */}
      <div className="glass-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Brain className="w-4 h-4 text-cnn" />
          <h3 className="text-sm font-semibold text-foreground">CNN Model</h3>
          <span className="ml-auto text-xs font-mono text-muted-foreground px-2 py-0.5 rounded-full bg-cnn/10 text-cnn">
            Deep Learning
          </span>
        </div>
        <div className="space-y-3">
          <ConfidenceBar label="🐱 Cat" value={result.cnn.cat} colorClass="bg-cat" delay={100} />
          <ConfidenceBar label="🐶 Dog" value={result.cnn.dog} colorClass="bg-dog" delay={200} />
          <ConfidenceBar label="🐦 Bird" value={result.cnn.bird} colorClass="bg-bird" delay={300} />
        </div>
      </div>

      {/* XGBoost Results */}
      <div className="glass-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <TreePine className="w-4 h-4 text-xgboost" />
          <h3 className="text-sm font-semibold text-foreground">XGBoost</h3>
          <span className="ml-auto text-xs font-mono text-muted-foreground px-2 py-0.5 rounded-full bg-xgboost/10 text-xgboost">
            Gradient Boosting
          </span>
        </div>
        <div className="space-y-3">
          <ConfidenceBar label="🐱 Cat" value={result.xgboost.cat} colorClass="bg-cat" delay={400} />
          <ConfidenceBar label="🐶 Dog" value={result.xgboost.dog} colorClass="bg-dog" delay={500} />
          <ConfidenceBar label="🐦 Bird" value={result.xgboost.bird} colorClass="bg-bird" delay={600} />
        </div>
      </div>
    </div>
  );
};

export default ClassificationResults;
