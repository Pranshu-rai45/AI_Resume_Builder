import { Check, Palette, Type, LayoutTemplate } from 'lucide-react';
import { useResume } from '../../context/ResumeContext';
import { COLOR_PALETTES, FONT_OPTIONS, RESUME_TEMPLATES } from '../../constants/templates';
import TemplateThumbnail from '../templates/TemplateThumbnail';

/**
 * Interactive template, color palette, and font customizer for the Resume Builder.
 */
const DesignCustomizer = () => {
  const { resumeData, updateSection } = useResume();

  const activeTemplate = resumeData.template || 'modern';
  const activeColor = resumeData.colorScheme || '#2563EB';
  const activeFont = resumeData.fontFamily || 'Inter, sans-serif';

  const handleTemplateChange = (tpl) => {
    updateSection('template', tpl.id);
    // Apply template's default font if user hasn't picked a custom one or if switching styles
    if (tpl.defaultFont) {
      updateSection('fontFamily', tpl.defaultFont);
    }
  };

  return (
    <div className="p-4 border-b border-white/10 app-header space-y-4 max-h-[340px] overflow-y-auto">
      {/* Color Palette */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <Palette size={13} className="text-blue-400" />
            Accent Color Theme
          </span>
          <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer hover:text-white transition-colors">
            <span>Custom</span>
            <input
              type="color"
              value={/^#[0-9A-Fa-f]{6}$/.test(activeColor) ? activeColor : '#2563EB'}
              onChange={(e) => updateSection('colorScheme', e.target.value)}
              className="w-5 h-5 rounded cursor-pointer border border-white/20 bg-transparent p-0"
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
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-all border-2 ${
                  isSelected ? 'border-white scale-110 shadow-lg' : 'border-transparent hover:scale-105 opacity-85 hover:opacity-100'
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
        <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 mb-2">
          <Type size={13} className="text-purple-400" />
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
                className={`px-2 py-1.5 rounded-lg text-left border text-xs transition-all ${
                  isSelected
                    ? 'border-blue-500 bg-blue-500/15 text-white'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="font-medium truncate" style={{ fontFamily: font.id }}>{font.name}</div>
                <div className="text-[10px] text-slate-400 truncate">{font.style}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Template Switcher */}
      <div>
        <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 mb-2">
          <LayoutTemplate size={13} className="text-emerald-400" />
          Template ({RESUME_TEMPLATES.length})
        </span>
        <div className="grid grid-cols-5 gap-2">
          {RESUME_TEMPLATES.map((tpl) => {
            const isSelected = activeTemplate === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleTemplateChange(tpl)}
                className={`group text-left rounded-lg border p-1 transition-all ${
                  isSelected
                    ? 'border-blue-500 bg-blue-500/15 ring-1 ring-blue-500/50'
                    : 'border-white/10 bg-white/5 hover:border-white/25'
                }`}
              >
                <div className="aspect-[3/4] rounded overflow-hidden mb-1">
                  <TemplateThumbnail templateId={tpl.id} color={activeColor} />
                </div>
                <p className="text-[10px] font-medium text-slate-200 truncate text-center">{tpl.name}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default DesignCustomizer;
