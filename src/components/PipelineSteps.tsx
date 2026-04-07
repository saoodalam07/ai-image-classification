import { Camera, Cpu, Brain, TreePine, CheckCircle2 } from "lucide-react";

const steps = [
  { icon: Camera, label: "Input", desc: "Image Capture" },
  { icon: Cpu, label: "OpenCV", desc: "Preprocessing" },
  { icon: Brain, label: "CNN", desc: "Feature Extract" },
  { icon: TreePine, label: "XGBoost", desc: "Classification" },
  { icon: CheckCircle2, label: "Result", desc: "Prediction" },
];

const PipelineSteps = ({ activeStep }: { activeStep: number }) => {
  return (
    <div className="flex items-center justify-between gap-1 md:gap-2">
      {steps.map((step, i) => {
        const Icon = step.icon;
        const isActive = i <= activeStep;
        return (
          <div key={step.label} className="flex items-center gap-1 md:gap-2 flex-1">
            <div className="flex flex-col items-center gap-1 flex-1">
              <div
                className={`p-2 md:p-2.5 rounded-xl transition-all duration-500 ${
                  isActive
                    ? "bg-primary/15 border border-primary/30 glow-primary"
                    : "bg-muted border border-border"
                }`}
              >
                <Icon
                  className={`w-4 h-4 md:w-5 md:h-5 transition-colors duration-500 ${
                    isActive ? "text-primary" : "text-muted-foreground"
                  }`}
                />
              </div>
              <div className="text-center">
                <p className={`text-[10px] md:text-xs font-semibold ${isActive ? "text-foreground" : "text-muted-foreground"}`}>
                  {step.label}
                </p>
                <p className="text-[9px] md:text-[10px] text-muted-foreground hidden sm:block">{step.desc}</p>
              </div>
            </div>
            {i < steps.length - 1 && (
              <div
                className={`h-px flex-shrink-0 w-4 md:w-6 mt-[-16px] transition-colors duration-500 ${
                  i < activeStep ? "bg-primary" : "bg-border"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};

export default PipelineSteps;
