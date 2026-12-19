// Circular progress indicator for ATS score
const CircularProgress = ({ value = 0, size = 120, strokeWidth = 10, label = '', color }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;

  const getColor = (score) => {
    if (color) return color;
    if (score >= 80) return 'var(--color-success)';
    if (score >= 60) return 'var(--color-secondary)';
    if (score >= 40) return 'var(--color-warning)';
    return 'var(--color-primary)';
  };

  const scoreColor = getColor(value);

  return (
    <div className="relative flex flex-col items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" style={{ position: 'absolute' }}>
        {/* Background circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="var(--color-border)"
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        {/* Progress circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={scoreColor}
          strokeWidth={strokeWidth}
          fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{
            transition: 'stroke-dashoffset 1.2s ease, stroke 0.5s ease'
          }}
        />
      </svg>
      <div className="flex flex-col items-center z-10">
        <span className="font-bold" style={{ fontSize: size * 0.22, color: scoreColor }}>{value}</span>
        {label && <span className="text-xs text-[var(--color-body)] mt-0.5">{label}</span>}
      </div>
    </div>
  );
};

export default CircularProgress;
