import { Check, Palette, Type, LayoutTemplate } from 'lucide-react';
import { useResume } from '../../context/ResumeContext';
import { useAuth } from '../../context/AuthContext';
import { COLOR_PALETTES, FONT_OPTIONS, RESUME_TEMPLATES } from '../../constants/templates';
import TemplateThumbnail from '../templates/TemplateThumbnail';

/**
 * Interactive template, color palette, and font customizer for the Resume Builder.
 */
const DesignCustomizer = () => {
  const { resumeData, updateSection } = useResume();
  const { platformStatus, isAdmin } = useAuth();
  const disabledTemplates = !isAdmin && Array.isArray(platformStatus?.disabledTemplates)
    ? platformStatus.disabledTemplates
    : [];

  const activeTemplate = resumeData.template || 'modern';
  const activeColor = resumeData.colorScheme || '#2563EB';
  const activeFont = resumeData.fontFamily || 'Inter, sans-serif';

  const handleTemplateChange = (tpl) => {
    updateSection('template', tpl.id);
    if (tpl.defaultFont) {
      updateSection('fontFamily', tpl.defaultFont);
    }
  };

  return (
    <div className="p-4 border-b border-[var(--color-border)] bg-[var(--color-surface)] space-y-4 max-h-[340px] overflow-y-auto">
      {/* Color Palette */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-[var(--color-heading)] flex items-center gap-1.5">
            <Palette size={13} className="text-[var(--color-primary)] dark:text-[var(--color-secondary-soft)]" />
            Accent Color Theme
          </span>
          <label className="flex items-center gap-1.5 text-xs text-[var(--color-body)] cursor-pointer hover:text-[var(--color-heading)] transition-colors">
            <span>Custom</span>
            <input
              type="color"
              value={/^#[0-9A-Fa-f]{6}$/.test(activeColor) ? activeColor : '#2563EB'}
              onChange={(e) => updateSection('colorScheme', e.target.value)}
              className="w-5 h-5 rounded cursor-pointer border border-[var(--color-border)] bg-transparent p-0"
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          {COLOR_PALETTES.map((palette) => {
            const isSelected = activeColor.toLowerCase() === palette.primary.toLowerCase();
            return (
              <button
                key={palette.id}
                type="button"
                title={palette.name}
                onClick={() => updateSection('colorScheme', palette.primary)}
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-all border-2 cursor-pointer ${
                  isSelected ? 'border-[var(--color-heading)] scale-110 shadow-md' : 'border-transparent hover:scale-105 opacity-85 hover:opacity-100'
                }`}
                style={{ backgroundColor: palette.primary }}
              >
                {isSelected && <Check size={12} className="text-white" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Typography */}
      <div>
        <span className="text-xs font-semibold text-[var(--color-heading)] flex items-center gap-1.5 mb-2">
          <Type size={13} className="text-[var(--color-secondary)]" />
          Typography
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          {FONT_OPTIONS.map((font) => {
            const isSelected = activeFont === font.id;
            return (
              <button
                key={font.id}
                type="button"
                onClick={() => updateSection('fontFamily', font.id)}
                className={`px-2 py-1.5 rounded-lg text-left border text-xs transition-all cursor-pointer ${
                  isSelected
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-heading)]'
                    : 'border-[var(--color-border)] bg-[var(--color-background)]/60 text-[var(--color-heading)] hover:border-[var(--color-secondary)]'
                }`}
              >
                <div className="font-medium truncate" style={{ fontFamily: font.id }}>{font.name}</div>
                <div className="text-[10px] text-[var(--color-body)] truncate">{font.style}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Template Switcher */}
      <div>
        <span className="text-xs font-semibold text-[var(--color-heading)] flex items-center gap-1.5 mb-2">
          <LayoutTemplate size={13} className="text-[var(--color-primary)] dark:text-[var(--color-secondary-soft)]" />
          Template ({RESUME_TEMPLATES.length})
        </span>
        <div className="grid grid-cols-5 gap-2">
          {RESUME_TEMPLATES.map((tpl) => {
            const isSelected = activeTemplate === tpl.id;
            const isDisabled = disabledTemplates.includes(tpl.id);
            return (
              <button
                key={tpl.id}
                type="button"
                disabled={isDisabled}
                title={isDisabled ? 'This template is currently disabled by administrator' : tpl.name}
                onClick={() => !isDisabled && handleTemplateChange(tpl)}
                className={`group text-left rounded-lg border p-1 transition-all ${
                  isDisabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                } ${
                  isSelected
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] ring-1 ring-[var(--color-primary)]/40'
                    : 'border-[var(--color-border)] bg-[var(--color-background)]/40 hover:border-[var(--color-secondary)]'
                }`}
              >
                <div className="aspect-[3/4] rounded overflow-hidden mb-1 border border-[var(--color-border)]">
                  <TemplateThumbnail templateId={tpl.id} color={activeColor} />
                </div>
                <p className="text-[10px] font-medium text-[var(--color-heading)] truncate text-center">{tpl.name}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default DesignCustomizer;
