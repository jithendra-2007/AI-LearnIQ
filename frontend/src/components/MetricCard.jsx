import { RetentionBadge } from './RetentionBadge';

export function MetricCard({
  label,
  value,
  subtext,
  icon: Icon,
  accent,
  source,
  sourceLabel,
  badge,
}) {
  return (
    <div
      className="card card-interactive kpi-card animate-in"
      style={accent ? { '--kpi-accent': accent } : undefined}
    >
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        {Icon && (
          <div className="kpi-icon">
            <Icon size={18} />
          </div>
        )}
      </div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-footer">
        <span>{subtext}</span>
        {source ? <RetentionBadge source={source} label={sourceLabel} /> : badge}
      </div>
    </div>
  );
}
