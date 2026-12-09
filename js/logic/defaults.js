// Pre-made categories seeded on first launch. Users can edit, add, or delete (except "Other").

export const DEFAULT_CATEGORIES = [
  { id: 'housing', name: 'Rent & Housing', emoji: '🏠', color: '#4F46E5' },
  { id: 'utilities', name: 'Utilities', emoji: '💡', color: '#0EA5E9' },
  { id: 'groceries', name: 'Groceries', emoji: '🛒', color: '#16A34A' },
  { id: 'dining', name: 'Dining Out', emoji: '🍔', color: '#F97316' },
  { id: 'transport', name: 'Transportation', emoji: '🚗', color: '#CA8A04' },
  { id: 'entertainment', name: 'Entertainment', emoji: '🎬', color: '#DB2777' },
  { id: 'shopping', name: 'Shopping', emoji: '🛍️', color: '#9333EA' },
  { id: 'health', name: 'Health', emoji: '🩺', color: '#DC2626' },
  { id: 'insurance', name: 'Insurance', emoji: '🛡️', color: '#0D9488' },
  { id: 'personal', name: 'Personal', emoji: '✂️', color: '#A16207' },
  { id: 'other', name: 'Other', emoji: '📦', color: '#64748B' },
].map((c, i) => ({ ...c, budget: null, builtIn: true, order: i }));

/** Category that can never be deleted; orphaned entries are moved here. */
export const FALLBACK_CATEGORY_ID = 'other';

export const COLOR_SWATCHES = [
  '#4F46E5', '#0EA5E9', '#16A34A', '#F97316', '#CA8A04', '#DB2777',
  '#9333EA', '#DC2626', '#0D9488', '#A16207', '#64748B', '#2563EB',
  '#65A30D', '#E11D48', '#7C3AED', '#0891B2',
];

export const DEFAULT_SETTINGS = {
  currency: 'USD',
  warnEnabled: true, // early "heads up" before going over
  warnAt: 0.8, // fraction of budget that triggers the heads-up
};
