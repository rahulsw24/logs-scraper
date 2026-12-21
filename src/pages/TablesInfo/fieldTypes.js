// Groups raw field types into consistent semantic categories for filtering,
// charting, and color-coded schema badges.
const CATEGORY_TESTS = [
  ['relation', /foreign|onetoone|manytomany|relation|\bfk\b/],
  ['key', /autofield|serial/],
  ['date', /date|time|duration|interval/],
  ['bool', /bool/],
  ['number', /int|float|decimal|numeric|number|double|real/],
  ['json', /json|dict|list|array/],
  ['uuid', /uuid/],
  ['text', /char|text|str|slug|email|url|file|image/],
];

export const FIELD_CATEGORIES = [
  { key: 'relation', label: 'Relation', color: '#a855f7' },
  { key: 'key', label: 'Key', color: '#f59e0b' },
  { key: 'text', label: 'Text', color: '#3b82f6' },
  { key: 'number', label: 'Number', color: '#f97316' },
  { key: 'bool', label: 'Boolean', color: '#10b981' },
  { key: 'date', label: 'Date / Time', color: '#8b5cf6' },
  { key: 'json', label: 'JSON', color: '#06b6d4' },
  { key: 'uuid', label: 'UUID', color: '#6366f1' },
  { key: 'other', label: 'Other', color: '#71717a' },
];

export function fieldCategory(field) {
  const raw = `${field.type || ''} ${field.actual_type || ''}`.toLowerCase();
  if (field.foreign_key) return 'relation';
  const hit = CATEGORY_TESTS.find(([, re]) => re.test(raw));
  return hit ? hit[0] : 'other';
}

const BADGES = {
  relation: ['bg-purple-500/12 text-purple-300 border-purple-500/25', 'bg-purple-50 text-purple-700 border-purple-200/80'],
  key: ['bg-amber-500/12 text-amber-300 border-amber-500/25', 'bg-amber-50 text-amber-700 border-amber-200/80'],
  date: ['bg-violet-500/12 text-violet-300 border-violet-500/25', 'bg-violet-50 text-violet-700 border-violet-200/80'],
  bool: ['bg-emerald-500/12 text-emerald-300 border-emerald-500/25', 'bg-emerald-50 text-emerald-700 border-emerald-200/80'],
  number: ['bg-orange-500/12 text-orange-300 border-orange-500/25', 'bg-orange-50 text-orange-700 border-orange-200/80'],
  json: ['bg-cyan-500/12 text-cyan-300 border-cyan-500/25', 'bg-cyan-50 text-cyan-700 border-cyan-200/80'],
  uuid: ['bg-indigo-500/12 text-indigo-300 border-indigo-500/25', 'bg-indigo-50 text-indigo-700 border-indigo-200/80'],
  text: ['bg-blue-500/12 text-blue-300 border-blue-500/25', 'bg-blue-50 text-blue-700 border-blue-200/80'],
  other: ['bg-zinc-800/80 text-zinc-300 border-zinc-700/80', 'bg-zinc-100 text-zinc-600 border-zinc-200'],
};

export function typeBadgeClasses(category, darkMode) {
  const pair = BADGES[category] || BADGES.other;
  return darkMode ? pair[0] : pair[1];
}
