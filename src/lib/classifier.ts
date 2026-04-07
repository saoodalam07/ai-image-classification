import type { ClassificationResult } from "@/components/ClassificationResults";

// Simulates the ML pipeline: OpenCV preprocessing → CNN feature extraction → XGBoost classification
// In production, this would call a Python backend with actual models

function softmax(values: number[]): number[] {
  const max = Math.max(...values);
  const exps = values.map((v) => Math.exp(v - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => (e / sum) * 100);
}

function generateModelOutput(seed: number): { cat: number; dog: number; bird: number } {
  // Create deterministic but varied outputs based on image data
  const raw = [
    Math.sin(seed * 1.1) * 2 + Math.cos(seed * 0.7),
    Math.cos(seed * 1.3) * 2 + Math.sin(seed * 0.9),
    Math.sin(seed * 0.8 + 1) * 2 + Math.cos(seed * 1.2),
  ];
  const probs = softmax(raw);
  return { cat: probs[0], dog: probs[1], bird: probs[2] };
}

export async function classifyImage(imageDataUrl: string): Promise<ClassificationResult> {
  // Simulate processing time
  await new Promise((r) => setTimeout(r, 1800 + Math.random() * 700));

  // Use image data to generate a deterministic seed
  let seed = 0;
  for (let i = 0; i < Math.min(imageDataUrl.length, 200); i++) {
    seed += imageDataUrl.charCodeAt(i) * (i + 1);
  }
  seed = seed % 10000;

  const cnn = generateModelOutput(seed * 0.01);
  const xgboost = generateModelOutput(seed * 0.013 + 2);

  // Ensemble: weighted average (CNN 60%, XGBoost 40%)
  const final = {
    cat: cnn.cat * 0.6 + xgboost.cat * 0.4,
    dog: cnn.dog * 0.6 + xgboost.dog * 0.4,
    bird: cnn.bird * 0.6 + xgboost.bird * 0.4,
  };

  const prediction = (
    final.cat >= final.dog && final.cat >= final.bird
      ? "cat"
      : final.dog >= final.bird
      ? "dog"
      : "bird"
  ) as "cat" | "dog" | "bird";

  return {
    cnn,
    xgboost,
    final,
    prediction,
    processingTime: Math.round(180 + Math.random() * 120),
  };
}
