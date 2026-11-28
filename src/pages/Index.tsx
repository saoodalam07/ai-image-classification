import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import ImageUpload from "@/components/ImageUpload";
import ClassificationResults, { type ClassificationResult } from "@/components/ClassificationResults";
import PipelineSteps from "@/components/PipelineSteps";
import { classifyImage } from "@/lib/classifier";

const Index = () => {
  const [preview, setPreview] = useState<string | null>(null);
  const [isClassifying, setIsClassifying] = useState(false);
  const [result, setResult] = useState<ClassificationResult | null>(null);
  const [activeStep, setActiveStep] = useState(-1);
  const { toast } = useToast();

  const handleImageSelect = async (_file: File, dataUrl: string) => {
    setPreview(dataUrl);
    setResult(null);
    setIsClassifying(true);
    setActiveStep(0);

    [0, 400, 800, 1200, 1600].forEach((delay, i) => {
      setTimeout(() => setActiveStep(i), delay);
    });

    try {
      setResult(await classifyImage(dataUrl));
    } catch (err) {
      toast({
        title: "Couldn't classify this image",
        description: err instanceof Error ? err.message : "Something went wrong. Try again.",
        variant: "destructive",
      });
      setActiveStep(-1);
    } finally {
      setIsClassifying(false);
    }
  };

  const handleClear = () => {
    setPreview(null);
    setResult(null);
    setActiveStep(-1);
  };

  return (
    <div className="relative flex min-h-screen flex-col">
      {/* Jungle portal background: the portal stays clear in the middle, text sits over the trees */}
      <div className="fixed inset-0 -z-10 bg-background" aria-hidden="true">
        <video
          className="h-full w-full object-cover motion-reduce:hidden"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster="/bg/jungle-portal-poster.webp"
        >
          <source src="/bg/jungle-portal.webm" type="video/webm" />
          <source src="/bg/jungle-portal.mp4" type="video/mp4" />
        </video>
        <img
          src="/bg/jungle-portal-poster.webp"
          alt=""
          className="hidden h-full w-full object-cover motion-reduce:block"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-background/85 via-background/20 to-background/80" />
        <div className="absolute inset-0 bg-gradient-to-t from-background/70 via-transparent to-background/40" />
      </div>

      <header className="px-6 pt-7 md:px-12">
        <span className="font-display text-xl font-semibold tracking-tight">WildLens</span>
      </header>

      <main className="grid flex-1 items-center gap-10 px-6 py-10 md:px-12 lg:grid-cols-[minmax(0,26rem)_1fr_minmax(0,29rem)] lg:py-16">
        <section>
          <h1 className="text-[clamp(2.5rem,5.2vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.03em]">
            Is it a cat, a dog or a bird?
          </h1>
          <p className="mt-5 max-w-sm text-lg leading-relaxed text-foreground/75">
            Add a photo and WildLens tells you which one it is, with a confidence score for each.
          </p>
        </section>

        <div className="hidden lg:block" aria-hidden="true" />

        <section id="classify" className="panel p-4 sm:p-5">
          <ImageUpload onImageSelect={handleImageSelect} preview={preview} onClear={handleClear} />

          {(isClassifying || result) && (
            <div className="mt-6">
              {isClassifying ? (
                <p className="text-sm text-muted-foreground" role="status">
                  Analysing your photo…
                </p>
              ) : (
                result && <ClassificationResults result={result} onRetry={handleClear} />
              )}
            </div>
          )}

          <div className="mt-6 border-t border-border pt-5">
            <PipelineSteps activeStep={activeStep} />
          </div>
        </section>
      </main>
    </div>
  );
};

export default Index;
