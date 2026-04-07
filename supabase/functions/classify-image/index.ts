const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { image } = await req.json();
    if (!image) {
      return new Response(JSON.stringify({ error: "No image provided" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const startTime = Date.now();

    // Extract base64 data and mime type
    const mimeMatch = image.match(/^data:(image\/[^;]+);base64,/);
    const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
    const base64Data = image.replace(/^data:image\/[^;]+;base64,/, "");

    // Use two different prompts to simulate CNN and XGBoost pipeline
    const classifyPrompt = (approach: string) => `You are an image classification model (${approach}). 
Classify this image as one of: cat, dog, or bird.
Return ONLY a JSON object with these exact fields:
{"prediction": "cat"|"dog"|"bird", "cat": <0-100>, "dog": <0-100>, "bird": <0-100>}
where the numbers are confidence percentages that sum to 100.
Be precise and base your answer on the image content. Return ONLY the JSON, no other text.`;

    // Run two "model" calls in parallel with different prompts
    const [cnnResult, xgboostResult] = await Promise.all([
      callLovableAI(LOVABLE_API_KEY, classifyPrompt("CNN/Vision Transformer"), base64Data, mimeType, "google/gemini-2.5-flash"),
      callLovableAI(LOVABLE_API_KEY, classifyPrompt("XGBoost/Feature Extraction"), base64Data, mimeType, "google/gemini-2.5-flash-lite"),
    ]);

    const processingTime = Date.now() - startTime;

    const cnn = parseScores(cnnResult);
    const xgboost = parseScores(xgboostResult);

    // Ensemble: 60% CNN, 40% XGBoost
    const final = {
      cat: cnn.cat * 0.6 + xgboost.cat * 0.4,
      dog: cnn.dog * 0.6 + xgboost.dog * 0.4,
      bird: cnn.bird * 0.6 + xgboost.bird * 0.4,
    };

    const prediction = final.cat >= final.dog && final.cat >= final.bird
      ? "cat"
      : final.dog >= final.bird
      ? "dog"
      : "bird";

    return new Response(JSON.stringify({
      cnn, xgboost, final, prediction, processingTime,
      rawLabels: {
        cnn: [cnnResult.prediction],
        xgboost: [xgboostResult.prediction],
      },
    }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

async function callLovableAI(
  apiKey: string,
  prompt: string,
  base64Image: string,
  mimeType: string,
  model: string,
): Promise<{ prediction: string; cat: number; dog: number; bird: number }> {
  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            {
              type: "image_url",
              image_url: { url: `data:${mimeType};base64,${base64Image}` },
            },
          ],
        },
      ],
      temperature: 0.1,
      max_tokens: 200,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error(`Lovable AI error (${response.status}): ${errText}`);
    throw new Error(`AI model returned ${response.status}: ${errText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || "";
  console.log(`Model ${model} response: ${content}`);
  return parseModelResponse(content);
}

function parseModelResponse(content: string): { prediction: string; cat: number; dog: number; bird: number } {
  // Extract JSON from response
  const jsonMatch = content.match(/\{[^}]+\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        prediction: parsed.prediction || "cat",
        cat: Number(parsed.cat) || 0,
        dog: Number(parsed.dog) || 0,
        bird: Number(parsed.bird) || 0,
      };
    } catch { /* fall through */ }
  }
  // Fallback
  return { prediction: "cat", cat: 33.33, dog: 33.33, bird: 33.34 };
}

function parseScores(result: { cat: number; dog: number; bird: number }) {
  const total = result.cat + result.dog + result.bird;
  if (total > 0) {
    return {
      cat: (result.cat / total) * 100,
      dog: (result.dog / total) * 100,
      bird: (result.bird / total) * 100,
    };
  }
  return { cat: 33.33, dog: 33.33, bird: 33.34 };
}
