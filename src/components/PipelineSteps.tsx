const steps = [
  { label: "Input", desc: "Image capture" },
  { label: "OpenCV", desc: "Preprocessing" },
  { label: "CNN", desc: "Features" },
  { label: "XGBoost", desc: "Classification" },
  { label: "Result", desc: "Prediction" },
];

const PipelineSteps = ({ activeStep }: { activeStep: number }) => (
  <ol className="flex items-start" aria-label="Processing pipeline">
    {steps.map((step, i) => {
      const done = i <= activeStep;
      return (
        <li key={step.label} className="flex-1 min-w-0">
          <div className="flex items-center">
            <span
              className={`h-2 w-2 rounded-full shrink-0 transition-colors duration-500 ${
                done ? "bg-primary" : "bg-foreground/25"
              }`}
            />
            {i < steps.length - 1 && (
              <span
                className={`h-px flex-1 mx-2 transition-colors duration-500 ${
                  i < activeStep ? "bg-primary" : "bg-foreground/15"
                }`}
              />
            )}
          </div>
          <p className={`mt-2 text-xs font-medium ${done ? "text-foreground" : "text-muted-foreground"}`}>
            {step.label}
          </p>
          <p className="text-[11px] text-muted-foreground hidden sm:block truncate">{step.desc}</p>
        </li>
      );
    })}
  </ol>
);

export default PipelineSteps;
