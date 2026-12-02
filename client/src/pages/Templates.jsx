import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, CheckCircle2, Palette, Sparkles } from 'lucide-react';
import DashboardLayout from '../components/layout/DashboardLayout';
import Button from '../components/ui/Button';
import { resumeService } from '../services/resumeService';
import { COLOR_PALETTES, RESUME_TEMPLATES, TEMPLATE_CATEGORIES } from '../constants/templates';
import TemplateThumbnail from '../components/templates/TemplateThumbnail';
import toast from 'react-hot-toast';

const Templates = () => {
  const navigate = useNavigate();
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
      <div className="p-4 lg:p-6 space-y-6">
        {/* Filter & Color Theme Bar */}
        <div className="glass rounded-2xl border border-white/10 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Category Filters */}
          <div className="flex flex-wrap gap-2">
            {TEMPLATE_CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all ${
                    active
                      ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg shadow-blue-500/20'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/8'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Color Palette Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-400 flex items-center gap-1.5 mr-1">
              <Palette size={13} className="text-blue-400" />
              Color Theme:
            </span>
            <button
              onClick={() => setGlobalColor(null)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                globalColor === null
                  ? 'border-blue-500 bg-blue-500/15 text-blue-300'
                  : 'border-white/10 bg-white/5 text-slate-400 hover:text-white'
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
                  className={`w-6 h-6 rounded-full flex items-center justify-center transition-all border-2 ${
                    isSelected ? 'border-white scale-115 shadow-lg' : 'border-transparent opacity-85 hover:opacity-100 hover:scale-105'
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
                className="w-6 h-6 rounded-full cursor-pointer border border-white/20 bg-transparent p-0"
              />
            </label>
          </div>
        </div>

        {/* Templates Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {filteredTemplates.map((template, i) => {
            const previewColor = globalColor || template.color;
            const isSelected = selected === template.id;

            return (
              <motion.div
                key={template.id}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                onClick={() => setSelected(isSelected ? null : template.id)}
                className={`cursor-pointer rounded-2xl border-2 transition-all flex flex-col ${
                  isSelected
                    ? 'border-blue-500 bg-blue-500/10 shadow-xl shadow-blue-500/10'
                    : 'border-white/8 bg-white/4 hover:border-white/25 hover:bg-white/7'
                }`}
              >
                {/* Realistic Miniature Preview */}
                <div className="aspect-[3/4] rounded-xl overflow-hidden m-3 relative shadow-lg border border-white/10">
                  <TemplateThumbnail templateId={template.id} color={previewColor} />

                  {template.badge && (
                    <span
                      className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-semibold text-white shadow flex items-center gap-1"
                      style={{ backgroundColor: previewColor }}
                    >
                      <Sparkles size={9} />
                      {template.badge}
                    </span>
                  )}

                  {isSelected && (
                    <div className="absolute top-2 right-2 w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center shadow">
                      <CheckCircle2 size={14} className="text-white" />
                    </div>
                  )}
                </div>

                <div className="px-3 pb-3 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h3 className="font-semibold text-white text-sm">{template.name}</h3>
                      <span
                        className="w-3 h-3 rounded-full flex-shrink-0 border border-white/20"
                        style={{ backgroundColor: previewColor }}
                      />
                    </div>
                    <p className="text-xs text-slate-400 mb-2.5 leading-relaxed">{template.desc}</p>
                    <div className="space-y-1 mb-3">
                      {template.features.map((f) => (
                        <div key={f} className="flex items-center gap-1.5 text-xs text-slate-400">
                          <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: previewColor }} />
                          <span>{f}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <Button
                    variant={isSelected ? 'primary' : 'secondary'}
                    size="sm"
                    className="w-full text-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleUseTemplate(template);
                    }}
                    loading={creatingId === template.id}
                  >
                    Use This Template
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
