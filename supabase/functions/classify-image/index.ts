const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) {
      return new Response(JSON.stringify({ error: "GEMINI_API_KEY not configured" }), {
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

    const mimeMatch = image.match(/^data:(image\/[^;]+);base64,/);
    const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
    const base64Data = image.replace(/^data:image\/[^;]+;base64,/, "");

    // Step 1: Detection gate — does the image actually contain a cat, dog, or bird?
    const detectionPrompt = `You are a strict visual detector. Look carefully at this image.
Decide whether the MAIN subject of the image is clearly a real cat, a real dog, or a real bird (including illustrations/photos of these animals).
Anything else (humans, other animals like horses/cows/fish, objects, landscapes, food, vehicles, plants, abstract images, blank images, etc.) must be marked as NOT one of these classes.
Return ONLY a JSON object:
{"contains_target": true|false, "detected": "cat"|"dog"|"bird"|"none", "reason": "<short reason>"}
No other text.`;

    const detection = await callGeminiRaw(
      GEMINI_API_KEY,
      detectionPrompt,
      base64Data,
      mimeType,
      "gemini-2.5-flash",
    );
    const detectionParsed = parseDetection(detection);

    // If image clearly doesn't contain a cat, dog, or bird → return "none" early
    if (!detectionParsed.contains_target || detectionParsed.detected === "none") {
      const processingTime = Date.now() - startTime;
      return new Response(JSON.stringify({
        cnn: { cat: 0, dog: 0, bird: 0 },
        xgboost: { cat: 0, dog: 0, bird: 0 },
        final: { cat: 0, dog: 0, bird: 0 },
        prediction: "none",
        processingTime,
        reason: detectionParsed.reason || "No cat, dog, or bird detected in the image.",
        rawLabels: { cnn: ["none"], xgboost: ["none"] },
      }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Step 2: Classification — only when target animal is confirmed present
    const classifyPrompt = (approach: string) => `You are an image classification model (${approach}).
The image has been confirmed to contain a cat, dog, or bird. Classify which one.
Return ONLY a JSON object:
{"prediction": "cat"|"dog"|"bird", "cat": <0-100>, "dog": <0-100>, "bird": <0-100>}
The numbers are confidence percentages that sum to 100. Return ONLY the JSON.`;

    const [cnnResult, xgboostResult] = await Promise.all([
      callGemini(GEMINI_API_KEY, classifyPrompt("CNN/Vision Transformer"), base64Data, mimeType, "gemini-2.5-flash"),
      callGemini(GEMINI_API_KEY, classifyPrompt("XGBoost/Feature Extraction"), base64Data, mimeType, "gemini-2.5-flash-lite"),
    ]);

    const processingTime = Date.now() - startTime;

    const cnn = parseScores(cnnResult);
    const xgboost = parseScores(xgboostResult);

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

async function callGeminiRaw(
  apiKey: string,
  prompt: string,
  base64Image: string,
  mimeType: string,
  model: string,
): Promise<string> {
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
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
            { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64Image}` } },
          ],
        },
      ],
      temperature: 0.1,
      max_tokens: 1024,
      reasoning_effort: "none",
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error(`Gemini API error (${response.status}): ${errText}`);
    throw new Error(`AI model returned ${response.status}: ${errText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || "";
  console.log(`Detection model ${model} response: ${content}`);
  return content;
}

function parseDetection(content: string): { contains_target: boolean; detected: string; reason: string } {
  const jsonMatch = content.match(/\{[\s\S]*?\}/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]);
      const detected = String(parsed.detected || "none").toLowerCase();
      const valid = ["cat", "dog", "bird"].includes(detected);
      return {
        contains_target: Boolean(parsed.contains_target) && valid,
        detected: valid ? detected : "none",
        reason: String(parsed.reason || ""),
      };
    } catch { /* fall through */ }
  }
  return { contains_target: false, detected: "none", reason: "Could not parse detector response." };
}

async function callGemini(
  apiKey: string,
  prompt: string,
  base64Image: string,
  mimeType: string,
  model: string,
): Promise<{ prediction: string; cat: number; dog: number; bird: number }> {
  const content = await callGeminiRaw(apiKey, prompt, base64Image, mimeType, model);
  return parseModelResponse(content);
}

function parseModelResponse(content: string): { prediction: string; cat: number; dog: number; bird: number } {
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
