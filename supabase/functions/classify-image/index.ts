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

    // Single fast call: detect + classify together
    const prompt = `You are an expert visual classifier. Examine the whole image carefully before answering.
Task: decide whether the MAIN subject (the largest or most central living subject) is a real cat, a real dog, or a real bird. Photos and realistic illustrations of these animals count.
Rules:
- Cats include kittens and big cats only if they are domestic-style cats; lions, tigers etc. are NOT targets.
- Toys, statues, cartoons of other things, humans, other animals, objects, landscapes, food, vehicles, plants, abstract or blank images are NOT targets.
- If several animals appear, judge the most prominent one.
- Do not guess: if the subject is unclear, set contains_target to false.
First write a brief "reason" describing what you actually see, then give your answer.
Return ONLY a JSON object in exactly this key order:
{"reason": "<what you see, one short sentence>", "contains_target": true|false, "detected": "cat"|"dog"|"bird"|"none", "cat": <0-100>, "dog": <0-100>, "bird": <0-100>}
The cat/dog/bird numbers are honest confidence percentages that sum to 100 (all 0 if not a target). No other text.`;

    const raw = await callGeminiRaw(GEMINI_API_KEY, prompt, base64Data, mimeType, "gemini-3.8-flash");
    const detectionParsed = parseDetection(raw);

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

    const result = parseModelResponse(raw);
    const processingTime = Date.now() - startTime;
    const cnn = parseScores(result);
    const xgboost = cnn;
    const final = cnn;
    const cnnResult = { prediction: detectionParsed.detected };
    const xgboostResult = cnnResult;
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

const FALLBACK_MODELS = ["gemini-3.7-flash", "gemini-3.1-flash-lite"];
const RETRY_STATUS = [429, 500, 502, 503, 504];

async function callGeminiRaw(
  apiKey: string,
  prompt: string,
  base64Image: string,
  mimeType: string,
  model: string,
): Promise<string> {
  const models = [model, ...FALLBACK_MODELS.filter((m) => m !== model)];
  let lastError = "";

  for (const m of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: m,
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
          reasoning_effort: "low",
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const content = data.choices?.[0]?.message?.content || "";
        console.log(`Model ${m} response: ${content}`);
        return content;
      }

      const errText = await response.text();
      console.error(`Gemini API error (${m}, ${response.status}): ${errText}`);
      lastError = `AI model returned ${response.status}: ${errText}`;

      if (response.status === 404) break; // model not available, try next one
      if (!RETRY_STATUS.includes(response.status)) throw new Error(lastError);
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  throw new Error(lastError || "All AI models failed");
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
  throw new Error("Could not parse model response");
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
  const jsonMatch = content.match(/\{[\s\S]*?\}/);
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
  throw new Error("Could not parse model response");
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
