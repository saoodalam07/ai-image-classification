interface ConfidenceBarProps {
  label: string;
  value: number;
  colorClass: string;
  delay?: number;
}

const ConfidenceBar = ({ label, value, colorClass, delay = 0 }: ConfidenceBarProps) => {
  return (
    <div className="animate-float-up" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-sm font-medium text-foreground">{label}</span>
        <span className="text-sm font-mono text-muted-foreground">
          {value.toFixed(1)}%
        </span>
      </div>
      <div className="h-2.5 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-1000 ease-out ${colorClass}`}
          style={{ width: `${value}%`, transitionDelay: `${delay}ms` }}
        />
      </div>
    </div>
  );
};

export default ConfidenceBar;
