import { supabase } from "@/integrations/supabase/client";
import type { ClassificationResult } from "@/components/ClassificationResults";

// Shrink the image before upload: smaller payload means a much faster response
function downscale(dataUrl: string, maxSize = 768): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(dataUrl);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.9));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function classifyImage(imageDataUrl: string): Promise<ClassificationResult> {
  const smallImage = await downscale(imageDataUrl);
  const { data, error } = await supabase.functions.invoke("classify-image", {
    body: { image: smallImage },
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
