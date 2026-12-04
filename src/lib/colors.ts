const CLASS_PALETTES = [
  { bg: 'bg-indigo-100', text: 'text-indigo-800', border: 'border-indigo-200', accent: 'border-t-indigo-500', pill: 'bg-indigo-600 text-white' },
  { bg: 'bg-purple-100', text: 'text-purple-800', border: 'border-purple-200', accent: 'border-t-purple-500', pill: 'bg-purple-600 text-white' },
  { bg: 'bg-sky-100', text: 'text-sky-800', border: 'border-sky-200', accent: 'border-t-sky-500', pill: 'bg-sky-600 text-white' },
  { bg: 'bg-emerald-100', text: 'text-emerald-800', border: 'border-emerald-200', accent: 'border-t-emerald-500', pill: 'bg-emerald-600 text-white' },
  { bg: 'bg-amber-100', text: 'text-amber-800', border: 'border-amber-200', accent: 'border-t-amber-500', pill: 'bg-amber-600 text-white' },
  { bg: 'bg-rose-100', text: 'text-rose-800', border: 'border-rose-200', accent: 'border-t-rose-500', pill: 'bg-rose-600 text-white' },
  { bg: 'bg-teal-100', text: 'text-teal-800', border: 'border-teal-200', accent: 'border-t-teal-500', pill: 'bg-teal-600 text-white' },
  { bg: 'bg-fuchsia-100', text: 'text-fuchsia-800', border: 'border-fuchsia-200', accent: 'border-t-fuchsia-500', pill: 'bg-fuchsia-600 text-white' },
];

export function getClassColor(className: string) {
  if (!className) return CLASS_PALETTES[0];
  let hash = 0;
  for (let i = 0; i < className.length; i++) {
    hash = className.charCodeAt(i) + ((hash << 5) - hash);
  }
  return CLASS_PALETTES[Math.abs(hash) % CLASS_PALETTES.length];
}

export function getSectionBadgeColor(section: string) {
  const map: Record<string, string> = {
    A: 'bg-blue-100 text-blue-800 border-blue-200',
    B: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    C: 'bg-amber-100 text-amber-800 border-amber-200',
    D: 'bg-purple-100 text-purple-800 border-purple-200',
    E: 'bg-rose-100 text-rose-800 border-rose-200',
  };
  return map[(section || '').toUpperCase()] || 'bg-cyan-100 text-cyan-800 border-cyan-200';
}

export function getTcBadgeColor(tc: string) {
  const lower = (tc || '').toLowerCase();
  if (!lower) return 'bg-slate-100 text-slate-500';
  if (lower.includes('pend') || lower.includes('no') || lower.includes('due')) {
    return 'bg-amber-100 text-amber-800 border border-amber-200';
  }
  return 'bg-emerald-100 text-emerald-800 border border-emerald-200';
}
