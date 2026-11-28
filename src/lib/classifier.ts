import { supabase } from "@/integrations/supabase/client";
import type { ClassificationResult } from "@/components/ClassificationResults";

export async function classifyImage(imageDataUrl: string): Promise<ClassificationResult> {
  const { data, error } = await supabase.functions.invoke("classify-image", {
    body: { image: imageDataUrl },
  });

  if (error) {
    throw new Error(`Classification failed: ${error.message}`);
  }

  if (data.error) {
    throw new Error(`Classification failed: ${data.error}`);
  }

  return {
    cnn: data.cnn,
    xgboost: data.xgboost,
    final: data.final,
    prediction: data.prediction,
    processingTime: data.processingTime,
    reason: data.reason,
  };
}
