import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, CheckCircle2, Palette, Sparkles } from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import Button from '../components/ui/Button';
import { resumeService } from '../services/resumeService';
import { COLOR_PALETTES, RESUME_TEMPLATES, TEMPLATE_CATEGORIES } from '../constants/templates';
import TemplateThumbnail from '../components/templates/TemplateThumbnail';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

const Templates = () => {
  const navigate = useNavigate();
  const { platformStatus, isAdmin } = useAuth();
  const disabledTemplates = !isAdmin && Array.isArray(platformStatus?.disabledTemplates)
    ? platformStatus.disabledTemplates
    : [];
  const [selected, setSelected] = useState(null);
  const [activeCategory, setActiveCategory] = useState('all');
  const [globalColor, setGlobalColor] = useState(null); // null = each template's signature color
  const [creatingId, setCreatingId] = useState(null);

  const filteredTemplates = activeCategory === 'all'
    ? RESUME_TEMPLATES
    : RESUME_TEMPLATES.filter((t) => t.category === activeCategory);

  const handleUseTemplate = async (template) => {
    try {
      setCreatingId(template.id);
      const data = await resumeService.createResume({
        title: `My ${template.name} Resume`,
        template: template.id,
        colorScheme: globalColor || template.color,
        fontFamily: template.defaultFont,
      });
      navigate(`/resume/${data.data._id}`);
    } catch (err) {
      toast.error(err.message);
      setCreatingId(null);
    }
  };

  return (
    <DashboardLayout
      title="Resume Templates"
      subtitle={`Choose from ${RESUME_TEMPLATES.length} ATS-ready templates and customize colors live`}
    >
      {/* Warm Beige Gallery Background */}
      <div className="app-beige-section min-h-full p-4 lg:p-6 space-y-6">
        {/* Filter & Color Theme Bar */}
        <div className="glass rounded-2xl border border-[var(--color-border)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Category Filters */}
          <div className="flex flex-wrap gap-2">
            {TEMPLATE_CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--gradient-primary)] text-white shadow-[var(--shadow-button)]'
                      : 'bg-[var(--color-beige)]/70 text-[var(--color-heading)] hover:bg-[var(--color-secondary-tint)] border border-[var(--color-border)]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Color Palette Selector (for Resume Template previews only) */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[var(--color-body)] flex items-center gap-1.5 mr-1">
              <Palette size={13} className="text-[var(--color-primary)] dark:text-[var(--color-secondary-soft)]" />
              Resume Color:
            </span>
            <button
              onClick={() => setGlobalColor(null)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                globalColor === null
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)] dark:text-[var(--color-secondary-soft)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-body)] hover:text-[var(--color-heading)]'
              }`}
            >
              Signature
            </button>
            {COLOR_PALETTES.map((palette) => {
              const isSelected = globalColor?.toLowerCase() === palette.primary.toLowerCase();
              return (
                <button
                  key={palette.id}
                  title={palette.name}
                  onClick={() => setGlobalColor(palette.primary)}
                  className={`w-6 h-6 rounded-full flex items-center justify-center transition-all border-2 cursor-pointer ${
                    isSelected ? 'border-[var(--color-heading)] scale-115 shadow-md' : 'border-transparent opacity-85 hover:opacity-100 hover:scale-105'
                  }`}
                  style={{ backgroundColor: palette.primary }}
                >
                  {isSelected && <Check size={11} className="text-white" />}
                </button>
              );
            })}
            <label title="Custom Hex Color" className="flex items-center cursor-pointer ml-1">
              <input
                type="color"
                value={globalColor || '#2563EB'}
                onChange={(e) => setGlobalColor(e.target.value)}
                className="w-6 h-6 rounded-full cursor-pointer border border-[var(--color-border)] bg-transparent p-0"
              />
            </label>
          </div>
        </div>

        {/* Templates Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {filteredTemplates.map((template, i) => {
            const previewColor = globalColor || template.color;
            const isSelected = selected === template.id;
            const isTemplateDisabled = disabledTemplates.includes(template.id);

            return (
              <motion.div
                key={template.id}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                onClick={() => !isTemplateDisabled && setSelected(isSelected ? null : template.id)}
                className={`${isTemplateDisabled ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'} rounded-2xl border-2 bg-[var(--color-surface)] transition-all flex flex-col ${
                  isSelected
                    ? 'border-[var(--color-primary)] shadow-[var(--shadow-hover)]'
                    : 'border-[var(--color-border)] hover:border-[var(--color-secondary)] shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-hover)]'
                }`}
              >
                {/* Untouched Realistic Miniature Preview */}
                <div className="aspect-[3/4] rounded-xl overflow-hidden m-3 relative shadow-sm border border-[var(--color-border)]">
                  <TemplateThumbnail templateId={template.id} color={previewColor} />

                  {/* Gold Premium Badge */}
                  {template.badge && !isTemplateDisabled && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--gradient-gold)] text-[#292321] shadow flex items-center gap-1">
                      <Sparkles size={9} />
                      {template.badge}
                    </span>
                  )}

                  {isTemplateDisabled && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-800/90 text-white shadow">
                      Unavailable
                    </span>
                  )}

                  {isSelected && (
                    <div className="absolute top-2 right-2 w-6 h-6 bg-[var(--color-primary)] rounded-full flex items-center justify-center shadow">
                      <CheckCircle2 size={14} className="text-white" />
                    </div>
                  )}
                </div>

                <div className="px-3 pb-3 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h3 className="font-semibold text-[var(--color-heading)] text-sm">{template.name}</h3>
                      <span
                        className="w-3 h-3 rounded-full flex-shrink-0 border border-[var(--color-border)]"
                        style={{ backgroundColor: previewColor }}
                      />
                    </div>
                    <p className="text-xs text-[var(--color-body)] mb-2.5 leading-relaxed">{template.desc}</p>
                    <div className="space-y-1 mb-3">
                      {template.features.map((f) => (
                        <div key={f} className="flex items-center gap-1.5 text-xs text-[var(--color-body)]">
                          <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-[var(--color-secondary)]" />
                          <span>{f}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    className="w-full text-xs"
                    disabled={isTemplateDisabled}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isTemplateDisabled) handleUseTemplate(template);
                    }}
                    loading={creatingId === template.id}
                  >
                    {isTemplateDisabled ? 'Temporarily Disabled' : 'Use This Template'}
                  </Button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Templates;
