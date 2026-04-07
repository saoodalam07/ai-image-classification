import { useState, useRef, useEffect } from "react";
import { Sparkles, Brain, Layers, Zap } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ImageUpload from "@/components/ImageUpload";
import ClassificationResults, { type ClassificationResult } from "@/components/ClassificationResults";
import PipelineSteps from "@/components/PipelineSteps";
import { classifyImage } from "@/lib/classifier";
import heroBg from "@/assets/hero-bg.jpg";

const Index = () => {
  const [preview, setPreview] = useState<string | null>(null);
  const [isClassifying, setIsClassifying] = useState(false);
  const [result, setResult] = useState<ClassificationResult | null>(null);
  const [activeStep, setActiveStep] = useState(-1);
  const resultRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  const handleImageSelect = async (_file: File, dataUrl: string) => {
    setPreview(dataUrl);
    setResult(null);
    setIsClassifying(true);
    setActiveStep(0);

    const stepDelays = [0, 400, 800, 1200, 1600];
    stepDelays.forEach((delay, i) => {
      setTimeout(() => setActiveStep(i), delay);
    });

    try {
      const res = await classifyImage(dataUrl);
      setResult(res);
    } catch (err) {
      toast({
        title: "Classification Failed",
        description: err instanceof Error ? err.message : "Something went wrong",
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

  useEffect(() => {
    if (result && resultRef.current) {
      resultRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [result]);

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img src={heroBg} alt="" className="w-full h-full object-cover opacity-30" width={1920} height={800} />
          <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/80 to-background" />
        </div>

        <div className="relative max-w-6xl mx-auto px-4 pt-12 pb-8">
          {/* Nav */}
          <nav className="flex items-center justify-between mb-16">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary/10 border border-primary/20">
                <Brain className="w-5 h-5 text-primary" />
              </div>
              <span className="font-bold text-lg text-foreground">VisionAI</span>
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <a href="#classify" className="hover:text-foreground transition-colors">Classify</a>
              <a href="#pipeline" className="hover:text-foreground transition-colors">Pipeline</a>
            </div>
          </nav>

          {/* Hero Text */}
          <div className="text-center max-w-3xl mx-auto mb-12">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-medium mb-6">
              <Sparkles className="w-3.5 h-3.5" />
              OpenCV + CNN + XGBoost Pipeline
            </div>
            <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-4">
              <span className="text-foreground">AI Image</span>
              <br />
              <span className="gradient-text">Classification</span>
            </h1>
            <p className="text-muted-foreground text-lg max-w-xl mx-auto">
              Classify images of cats, dogs, and birds using a hybrid deep learning pipeline
              combining CNN feature extraction with XGBoost ensemble classification.
            </p>
          </div>

          {/* Stats */}
          <div className="flex items-center justify-center gap-8 md:gap-16 text-center mb-8">
            {[
              { icon: Layers, label: "CNN Layers", value: "16" },
              { icon: Zap, label: "Accuracy", value: "96.4%" },
              { icon: Brain, label: "Parameters", value: "14.7M" },
            ].map((s) => (
              <div key={s.label} className="flex flex-col items-center gap-1">
                <s.icon className="w-4 h-4 text-primary mb-1" />
                <span className="text-xl font-bold font-mono text-foreground">{s.value}</span>
                <span className="text-xs text-muted-foreground">{s.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Pipeline */}
      <div id="pipeline" className="max-w-4xl mx-auto px-4 py-8">
        <div className="glass-card p-5">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">
            Processing Pipeline
          </h2>
          <PipelineSteps activeStep={activeStep} />
        </div>
      </div>

      {/* Classifier */}
      <div id="classify" className="max-w-6xl mx-auto px-4 py-8 pb-20">
        <div className="grid lg:grid-cols-2 gap-8">
          {/* Left: Upload */}
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-foreground">Upload Image</h2>
            <p className="text-sm text-muted-foreground">
              Upload a photo to classify it as cat, dog, or bird.
            </p>
            <ImageUpload
              onImageSelect={handleImageSelect}
              preview={preview}
              onClear={handleClear}
            />

            {isClassifying && (
              <div className="glass-card p-5 text-center">
                <div className="flex items-center justify-center gap-3">
                  <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  <span className="text-sm text-muted-foreground">
                    Running inference pipeline...
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Right: Results */}
          <div ref={resultRef}>
            {result ? (
              <div>
                <h2 className="text-xl font-bold text-foreground mb-4">Results</h2>
                <ClassificationResults result={result} />
              </div>
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="text-center text-muted-foreground">
                  <Brain className="w-12 h-12 mx-auto mb-3 opacity-20" />
                  <p className="text-sm">Upload an image to see classification results</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        <p>VisionAI — OpenCV • CNN • XGBoost Classification Pipeline</p>
      </footer>
    </div>
  );
};

export default Index;
