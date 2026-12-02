/**
 * Central catalog of resume templates, curated color palettes, typography options,
 * and safe hex/rgba color helpers (compatible with html2canvas PDF export).
 */

export const COLOR_PALETTES = [
  { id: 'cobalt', name: 'Cobalt Blue', primary: '#2563EB', secondary: '#1D4ED8', accent: '#60A5FA', soft: '#EFF6FF' },
  { id: 'indigo', name: 'Royal Indigo', primary: '#4F46E5', secondary: '#3730A3', accent: '#818CF8', soft: '#EEF2FF' },
  { id: 'navy', name: 'Executive Navy', primary: '#1E3A8A', secondary: '#0F172A', accent: '#3B82F6', soft: '#EFF6FF' },
  { id: 'teal', name: 'Emerald Teal', primary: '#0D9488', secondary: '#115E59', accent: '#2DD4BF', soft: '#F0FDFA' },
  { id: 'emerald', name: 'Forest Green', primary: '#059669', secondary: '#065F46', accent: '#34D399', soft: '#ECFDF5' },
  { id: 'violet', name: 'Electric Violet', primary: '#7C3AED', secondary: '#5B21B6', accent: '#A78BFA', soft: '#F5F3FF' },
  { id: 'rose', name: 'Crimson Rose', primary: '#E11D48', secondary: '#9F1239', accent: '#FB7185', soft: '#FFF1F2' },
  { id: 'amber', name: 'Warm Amber', primary: '#D97706', secondary: '#92400E', accent: '#FBBF24', soft: '#FFFBEB' },
  { id: 'burgundy', name: 'Classic Burgundy', primary: '#881337', secondary: '#4C0519', accent: '#F43F5E', soft: '#FFF1F2' },
  { id: 'slate', name: 'Slate Charcoal', primary: '#334155', secondary: '#0F172A', accent: '#64748B', soft: '#F8FAFC' },
];

export const FONT_OPTIONS = [
  { id: 'Inter, sans-serif', name: 'Inter', style: 'Modern Sans' },
  { id: "'Plus Jakarta Sans', sans-serif", name: 'Jakarta Sans', style: 'Geometric' },
  { id: "'Source Sans 3', sans-serif", name: 'Source Sans', style: 'Crisp ATS' },
  { id: "'Lora', Georgia, serif", name: 'Lora', style: 'Editorial Serif' },
  { id: "'Playfair Display', Georgia, serif", name: 'Playfair', style: 'Classic Prestige' },
  { id: "'Times New Roman', Times, Georgia, serif", name: 'Times Serif', style: 'Academic LaTeX' },
];

export const TEMPLATE_CATEGORIES = [
  { id: 'all', label: 'All Templates' },
  { id: 'ats', label: 'ATS-Friendly' },
  { id: 'modern', label: 'Modern & Tech' },
  { id: 'executive', label: 'Executive & Classic' },
  { id: 'creative', label: 'Creative & Editorial' },
];

export const RESUME_TEMPLATES = [
  {
    id: 'latex',
    name: 'LaTeX CS Tech',
    category: 'ats',
    badge: '100% ATS Top Pick',
    desc: "Classic Jake's Resume / Academic CS Tech format with crisp serif typography and horizontal rules.",
    color: '#0F172A',
    defaultFont: "'Times New Roman', Times, Georgia, serif",
    features: ['Single-column ATS gold standard', 'Academic serif typography', 'Clean horizontal section rules'],
  },
  {
    id: 'modern',
    name: 'Modern Sidebar',
    category: 'modern',
    badge: 'Most Popular',
    desc: 'Vibrant left sidebar with contact card, skill chips, and a structured white content canvas.',
    color: '#2563EB',
    defaultFont: 'Inter, sans-serif',
    features: ['Gradient accent sidebar', 'Structured skill chips', 'Balanced two-column flow'],
  },
  {
    id: 'professional',
    name: 'Professional Classic',
    category: 'executive',
    badge: 'Timeless',
    desc: 'Traditional centered header with refined serif hierarchy. Ideal for finance, law, and consulting.',
    color: '#1E3A8A',
    defaultFont: "'Lora', Georgia, serif",
    features: ['Centered executive masthead', 'Two-column skill matrix', 'Crisp section dividers'],
  },
  {
    id: 'minimal',
    name: 'Minimal Timeline',
    category: 'ats',
    badge: 'Clean & Airy',
    desc: 'Editorial whitespace with left date gutter and subtle accent timeline markers.',
    color: '#0D9488',
    defaultFont: 'Inter, sans-serif',
    features: ['Generous whitespace', 'Date-gutter timeline', 'Subtle accent markers'],
  },
  {
    id: 'creative',
    name: 'Creative Gradient',
    category: 'creative',
    badge: 'Stand Out',
    desc: 'Bold gradient hero banner paired with a sleek 1:2 sidebar and timeline experience cards.',
    color: '#7C3AED',
    defaultFont: "'Plus Jakarta Sans', sans-serif",
    features: ['Duotone hero banner', 'Left highlight rail', 'Timeline experience bars'],
  },
  {
    id: 'corporate',
    name: 'Corporate Executive',
    category: 'executive',
    badge: 'Leadership',
    desc: 'Dark executive masthead with color-synced accent strip and competency grid cards.',
    color: '#4F46E5',
    defaultFont: 'Inter, sans-serif',
    features: ['Dark slate masthead', 'Harmonized accent strip', 'Core competency grid'],
  },
  {
    id: 'executive',
    name: 'Executive Split',
    category: 'executive',
    badge: 'New',
    desc: 'Prestigious C-suite layout with colored left banner block, callout summary, and dual-column body.',
    color: '#1E3A8A',
    defaultFont: "'Playfair Display', Georgia, serif",
    features: ['Left-anchored masthead', 'Highlighted summary quote', 'Asymmetric 2-column grid'],
  },
  {
    id: 'tech',
    name: 'Tech Developer',
    category: 'modern',
    badge: 'New',
    desc: 'Built for engineers: monospace tag accents, grouped tech stack badges, and project link cards.',
    color: '#059669',
    defaultFont: "'Source Sans 3', sans-serif",
    features: ['Developer stack pills', 'Project-first highlight cards', 'GitHub & portfolio badges'],
  },
  {
    id: 'elegant',
    name: 'Elegant Editorial',
    category: 'creative',
    badge: 'New',
    desc: 'Magazine-inspired double-rule masthead with monogram seal and refined tinted summary panel.',
    color: '#881337',
    defaultFont: "'Lora', Georgia, serif",
    features: ['Monogram crest header', 'Double-line dividers', 'Refined editorial balance'],
  },
  {
    id: 'compact',
    name: 'Compact ATS Pro',
    category: 'ats',
    badge: 'New',
    desc: 'High-density single-page recruiter layout designed to pack senior experience cleanly.',
    color: '#E11D48',
    defaultFont: "'Source Sans 3', sans-serif",
    features: ['Maximum 1-page density', 'Ultra-scannable bullets', 'Zero-clutter ATS layout'],
  },
];

/**
 * Normalize a hex color string to #RRGGBB; falls back to #2563EB if invalid.
 */
export function normalizeHex(hex, fallback = '#2563EB') {
  if (typeof hex !== 'string') return fallback;
  const cleaned = hex.trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(cleaned)) return cleaned;
  if (/^#[0-9A-Fa-f]{3}$/.test(cleaned)) {
    const [, r, g, b] = cleaned;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

/**
 * Convert a hex color to an rgba() string (safe for html2canvas, avoids oklch/color-mix).
 */
export function hexToRgba(hex, alpha = 1) {
  const safe = normalizeHex(hex);
  const r = parseInt(safe.slice(1, 3), 16);
  const g = parseInt(safe.slice(3, 5), 16);
  const b = parseInt(safe.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Darken or lighten a hex color by percentage (-100 to 100) in pure RGB space.
 */
export function shiftHexColor(hex, percent = -20) {
  const safe = normalizeHex(hex);
  const amt = Math.round(2.55 * percent);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp(parseInt(safe.slice(1, 3), 16) + amt);
  const g = clamp(parseInt(safe.slice(3, 5), 16) + amt);
  const b = clamp(parseInt(safe.slice(5, 7), 16) + amt);
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}
