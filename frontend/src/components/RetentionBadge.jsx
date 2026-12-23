import { CheckCircle2, Sparkles, Clock3 } from 'lucide-react';

/**
 * Clearly communicates data provenance so measured quiz performance
 * is never confused with estimated retention predictions.
 */
export function RetentionBadge({ source = 'measured', label }) {
  if (source === 'ml_model') {
    return (
      <span className="badge badge-estimated-ml" title="Predicted by trained Scikit-learn ML model">
        <Sparkles size={12} />
        {label || 'Estimated · ML'}
      </span>
    );
  }
  if (source === 'baseline' || source === 'baseline_fallback') {
    return (
      <span
        className="badge badge-baseline"
        title="Estimated by modified Ebbinghaus forgetting-curve baseline"
      >
        <Clock3 size={12} />
        {label || 'Estimated · Baseline'}
      </span>
    );
  }
  return (
    <span className="badge badge-measured" title="Directly measured from recorded student activity">
      <CheckCircle2 size={12} />
      {label || 'Measured'}
    </span>
  );
}
