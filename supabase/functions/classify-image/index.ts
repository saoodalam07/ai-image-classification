const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Map HuggingFace ImageNet labels to our categories
function mapLabel(label: string): string | null {
  const lower = label.toLowerCase();
  if (lower.includes("cat") || lower.includes("kitten") || lower.includes("tabby") || 
      lower.includes("persian") || lower.includes("siamese") || lower.includes("egyptian") ||
      lower.includes("tiger cat") || lower.includes("lynx")) return "cat";
  if (lower.includes("dog") || lower.includes("puppy") || lower.includes("terrier") || 
      lower.includes("retriever") || lower.includes("spaniel") || lower.includes("poodle") ||
      lower.includes("hound") || lower.includes("shepherd") || lower.includes("bulldog") ||
      lower.includes("collie") || lower.includes("corgi") || lower.includes("husky") ||
      lower.includes("labrador") || lower.includes("beagle") || lower.includes("chihuahua") ||
      lower.includes("dachshund") || lower.includes("boxer") || lower.includes("mastiff") ||
      lower.includes("setter") || lower.includes("schnauzer") || lower.includes("malamute") ||
      lower.includes("samoyed") || lower.includes("rottweiler") || lower.includes("pug") ||
      lower.includes("dalmatian") || lower.includes("doberman") || lower.includes("greyhound") ||
      lower.includes("whippet") || lower.includes("wolfhound") || lower.includes("maltese")) return "dog";
  if (lower.includes("bird") || lower.includes("robin") || lower.includes("eagle") || 
      lower.includes("parrot") || lower.includes("owl") || lower.includes("sparrow") ||
      lower.includes("finch") || lower.includes("flamingo") || lower.includes("peacock") ||
      lower.includes("hen") || lower.includes("rooster") || lower.includes("cock") ||
      lower.includes("jay") || lower.includes("magpie") || lower.includes("crow") ||
      lower.includes("swan") || lower.includes("duck") || lower.includes("goose") ||
      lower.includes("penguin") || lower.includes("toucan") || lower.includes("hummingbird") ||
      lower.includes("vulture") || lower.includes("hawk") || lower.includes("falcon") ||
      lower.includes("kite") || lower.includes("pelican") || lower.includes("stork") ||
      lower.includes("crane") || lower.includes("lorikeet") || lower.includes("macaw") ||
      lower.includes("chickadee") || lower.includes("warbler") || lower.includes("brambling") ||
      lower.includes("junco") || lower.includes("indigo") || lower.includes("bulbul") ||
      lower.includes("goldfinch") || lower.includes("ostrich") || lower.includes("albatross")) return "bird";
  return null;
}

// Try multiple HF API endpoints with fallback
async function callHFModel(modelId: string, apiKey: string, body: Uint8Array): Promise<Response> {
  // Try the new router endpoint first, then fall back to legacy
  const urls = [
    `https://router.huggingface.co/hf-inference/models/${modelId}`,
    `https://api-inference.huggingface.co/models/${modelId}`,
  ];
  
  for (const url of urls) {
    console.log(`Trying HF endpoint: ${url}`);
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: body,
    });
    
    console.log(`Response from ${url}: status=${response.status}, content-type=${response.headers.get("content-type")}`);
    
    // If we get a non-HTML response (even an error), return it
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json") || response.ok) {
      return response;
    }
    
    // If HTML (typically a 410 page), try next URL
    const text = await response.text();
    console.log(`Got non-JSON response (${response.status}), trying next endpoint. First 200 chars: ${text.substring(0, 200)}`);
  }
  
  // If all URLs failed, return an error response
  return new Response(JSON.stringify({ error: "All HuggingFace API endpoints failed" }), {
    status: 502,
    headers: { "Content-Type": "application/json" },
  });
}

function aggregateScores(results: Array<{ label: string; score: number }>) {
  const scores = { cat: 0, dog: 0, bird: 0 };
  
  for (const item of results) {
    const mapped = mapLabel(item.label);
    if (mapped && mapped in scores) {
      scores[mapped as keyof typeof scores] += item.score;
    }
  }

  const total = scores.cat + scores.dog + scores.bird;
  if (total > 0) {
    scores.cat = (scores.cat / total) * 100;
    scores.dog = (scores.dog / total) * 100;
    scores.bird = (scores.bird / total) * 100;
  } else {
    scores.cat = 33.33;
    scores.dog = 33.33;
    scores.bird = 33.34;
  }
  return scores;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const HF_API_KEY = Deno.env.get("HUGGINGFACE_API_KEY");
    if (!HF_API_KEY) {
      return new Response(JSON.stringify({ error: "HUGGINGFACE_API_KEY not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Log token prefix for debugging (safe - only shows first 10 chars)
    console.log(`HF API Key starts with: ${HF_API_KEY.substring(0, 10)}...`);

    const { image } = await req.json();
    if (!image) {
      return new Response(JSON.stringify({ error: "No image provided" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const base64Data = image.replace(/^data:image\/[^;]+;base64,/, "");
    const binaryData = Uint8Array.from(atob(base64Data), (c) => c.charCodeAt(0));
    console.log(`Image size: ${binaryData.length} bytes`);

    const startTime = Date.now();

    // CNN model: Vision Transformer
    // XGBoost proxy: ResNet-50
    const [cnnResponse, xgboostResponse] = await Promise.all([
      callHFModel("google/vit-base-patch16-224", HF_API_KEY, binaryData),
      callHFModel("microsoft/resnet-50", HF_API_KEY, binaryData),
    ]);

    const processingTime = Date.now() - startTime;

    // Parse responses and check for errors
    const cnnBody = await cnnResponse.text();
    const xgboostBody = await xgboostResponse.text();
    
    console.log(`CNN response (${cnnResponse.status}): ${cnnBody.substring(0, 300)}`);
    console.log(`XGBoost response (${xgboostResponse.status}): ${xgboostBody.substring(0, 300)}`);

    if (!cnnResponse.ok || !xgboostResponse.ok) {
      const failedModel = !cnnResponse.ok ? "CNN (ViT)" : "XGBoost (ResNet)";
      const failedBody = !cnnResponse.ok ? cnnBody : xgboostBody;
      const failedStatus = !cnnResponse.ok ? cnnResponse.status : xgboostResponse.status;
      
      // Parse error for user-friendly message
      let errorMessage = `${failedModel} model returned ${failedStatus}`;
      try {
        const errJson = JSON.parse(failedBody);
        if (errJson.error) {
          errorMessage = errJson.error;
          // Provide actionable guidance for auth errors
          if (errorMessage.includes("Invalid username or password") || errorMessage.includes("Unauthorized")) {
            errorMessage = "Hugging Face API key is invalid or lacks 'Inference Providers' permission. Please go to huggingface.co/settings/tokens, create a Fine-grained token with 'Make calls to Inference Providers' enabled.";
          }
        }
      } catch { /* not JSON */ }
      
      return new Response(JSON.stringify({ error: errorMessage }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let cnnResults, xgboostResults;
    try {
      cnnResults = JSON.parse(cnnBody);
      xgboostResults = JSON.parse(xgboostBody);
    } catch (e) {
      return new Response(JSON.stringify({ error: "Failed to parse model response", details: { cnn: cnnBody.substring(0, 200), xgboost: xgboostBody.substring(0, 200) } }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const cnn = aggregateScores(cnnResults);
    const xgboost = aggregateScores(xgboostResults);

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
        cnn: cnnResults.slice(0, 5).map((r: any) => r.label),
        xgboost: xgboostResults.slice(0, 5).map((r: any) => r.label),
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
