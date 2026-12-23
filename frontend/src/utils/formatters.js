export function formatPercent(value, fallback = '—') {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return fallback;
  }
  return `${Math.round(Number(value))}%`;
}

export function formatDecimal(value, digits = 3, fallback = '—') {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return fallback;
  }
  return Number(value).toFixed(digits);
}

export function formatDate(value, fallback = 'Never') {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(value, fallback = '—') {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeHours(hours) {
  if (hours === null || hours === undefined || Number.isNaN(Number(hours))) {
    return 'Not yet studied';
  }
  const h = Number(hours);
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m ago`;
  if (h < 24) return `${Math.round(h)}h ago`;
  const days = Math.round(h / 24);
  return `${days}d ago`;
}

export function formatDuration(seconds) {
  if (!seconds && seconds !== 0) return '—';
  const s = Math.max(0, Math.round(Number(seconds)));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m > 0 ? `${m}m ${rem}s` : `${rem}s`;
}

export function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'IQ';
  return parts
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function getScoreColor(score) {
  if (score === null || score === undefined) return '#64748b';
  const n = Number(score);
  if (n >= 80) return '#10b981';
  if (n >= 60) return '#3b82f6';
  if (n >= 40) return '#f59e0b';
  return '#f43f5e';
}

export function getDifficultyLabel(difficulty) {
  const map = {
    1: 'Foundational',
    2: 'Easy',
    3: 'Intermediate',
    4: 'Challenging',
    5: 'Advanced',
  };
  return map[Number(difficulty)] || 'Intermediate';
}

export function getPriorityMeta(priority) {
  const key = String(priority || '').toLowerCase();
  if (key === 'urgent' || key === 'high' || key === 'critical') {
    return { label: 'High Priority', className: 'badge-danger' };
  }
  if (key === 'medium' || key === 'recommended') {
    return { label: 'Review Soon', className: 'badge-baseline' };
  }
  return { label: 'On Track', className: 'badge-measured' };
}

export function toLocalInputDateTime(date = new Date()) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}
