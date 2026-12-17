// Groups raw field types into a few categories so the fields table can
// colour-code them consistently.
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

export function fieldCategory(field) {
  const raw = `${field.type || ''} ${field.actual_type || ''}`.toLowerCase();
  if (field.foreign_key) return 'relation';
  const hit = CATEGORY_TESTS.find(([, re]) => re.test(raw));
  return hit ? hit[0] : 'other';
}

const BADGES = {
  relation: ['bg-fuchsia-500/10 text-fuchsia-300 border-fuchsia-500/30', 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200'],
  key: ['bg-amber-500/10 text-amber-300 border-amber-500/30', 'bg-amber-50 text-amber-700 border-amber-200'],
  date: ['bg-violet-500/10 text-violet-300 border-violet-500/30', 'bg-violet-50 text-violet-700 border-violet-200'],
  bool: ['bg-emerald-500/10 text-emerald-300 border-emerald-500/30', 'bg-emerald-50 text-emerald-700 border-emerald-200'],
  number: ['bg-orange-500/10 text-orange-300 border-orange-500/30', 'bg-orange-50 text-orange-700 border-orange-200'],
  json: ['bg-cyan-500/10 text-cyan-300 border-cyan-500/30', 'bg-cyan-50 text-cyan-700 border-cyan-200'],
  uuid: ['bg-indigo-500/10 text-indigo-300 border-indigo-500/30', 'bg-indigo-50 text-indigo-700 border-indigo-200'],
  text: ['bg-sky-500/10 text-sky-300 border-sky-500/30', 'bg-sky-50 text-sky-700 border-sky-200'],
  other: ['bg-neutral-500/10 text-neutral-300 border-neutral-500/30', 'bg-neutral-100 text-neutral-700 border-neutral-300'],
};

export function typeBadgeClasses(category, darkMode) {
  const pair = BADGES[category] || BADGES.other;
  return darkMode ? pair[0] : pair[1];
}
