interface ConfidenceBarProps {
  label: string;
  value: number;
  highlight?: boolean;
}

const ConfidenceBar = ({ label, value, highlight = false }: ConfidenceBarProps) => (
  <div className="grid grid-cols-[3.5rem_1fr_3.25rem] items-center gap-3 text-sm">
    <span className={highlight ? "text-foreground font-medium" : "text-muted-foreground"}>{label}</span>
    <div className="h-1.5 rounded-full bg-foreground/10 overflow-hidden">
      <div
        className={`h-full rounded-full transition-[width] duration-700 ease-out ${
          highlight ? "bg-primary" : "bg-foreground/30"
        }`}
        style={{ width: `${value}%` }}
      />
    </div>
    <span className={`text-right tabular-nums ${highlight ? "text-foreground" : "text-muted-foreground"}`}>
      {value.toFixed(1)}%
    </span>
  </div>
);

export default ConfidenceBar;
