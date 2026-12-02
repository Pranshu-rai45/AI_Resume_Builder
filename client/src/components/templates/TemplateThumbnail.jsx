import { normalizeHex, hexToRgba, shiftHexColor } from '../../constants/templates';

/**
 * Crisp miniature visual layout preview for each resume template archetype.
 * Dynamically reflects the active color theme.
 */
const TemplateThumbnail = ({ templateId, color }) => {
  const c = normalizeHex(color, '#2563EB');
  const dark = shiftHexColor(c, -40);
  const soft = hexToRgba(c, 0.14);

  if (templateId === 'modern') {
    return (
      <div className="w-full h-full bg-white flex overflow-hidden">
        <div className="w-1/3 h-full p-2.5 flex flex-col gap-2" style={{ background: `linear-gradient(180deg, ${c}, ${dark})` }}>
          <div className="w-7 h-7 rounded-full bg-white/25 mx-auto" />
          <div className="h-1.5 w-10 bg-white/75 rounded mx-auto" />
          <div className="h-1 w-8 bg-white/45 rounded mx-auto mb-1" />
          <div className="space-y-1">
            <div className="h-1 w-full bg-white/30 rounded" />
            <div className="h-1 w-4/5 bg-white/30 rounded" />
            <div className="h-1 w-3/4 bg-white/30 rounded" />
          </div>
          <div className="mt-1 flex flex-wrap gap-1">
            <div className="h-2 w-5 rounded bg-white/25" />
            <div className="h-2 w-6 rounded bg-white/25" />
            <div className="h-2 w-4 rounded bg-white/25" />
          </div>
        </div>
        <div className="flex-1 p-3 space-y-2.5">
          <div className="h-1.5 w-14 rounded" style={{ backgroundColor: c }} />
          <div className="space-y-1">
            <div className="h-1 w-full bg-slate-200 rounded" />
            <div className="h-1 w-5/6 bg-slate-200 rounded" />
          </div>
          <div className="h-1.5 w-12 rounded mt-2" style={{ backgroundColor: c }} />
          <div className="pl-1.5 border-l-2 space-y-1" style={{ borderColor: soft }}>
            <div className="h-1.5 w-16 bg-slate-700 rounded" />
            <div className="h-1 w-full bg-slate-200 rounded" />
            <div className="h-1 w-4/5 bg-slate-200 rounded" />
          </div>
          <div className="pl-1.5 border-l-2 space-y-1" style={{ borderColor: soft }}>
            <div className="h-1.5 w-14 bg-slate-700 rounded" />
            <div className="h-1 w-5/6 bg-slate-200 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (templateId === 'creative') {
    return (
      <div className="w-full h-full bg-white flex flex-col overflow-hidden">
        <div className="p-3" style={{ background: `linear-gradient(135deg, ${c}, ${dark})` }}>
          <div className="h-2 w-20 bg-white/90 rounded mb-1" />
          <div className="h-1.5 w-14 bg-white/60 rounded" />
        </div>
        <div className="flex-1 p-2.5 grid grid-cols-3 gap-2">
          <div className="col-span-1 rounded p-1.5 space-y-1.5" style={{ backgroundColor: soft }}>
            <div className="h-1.5 w-8 rounded" style={{ backgroundColor: c }} />
            <div className="h-1 w-full bg-slate-400/50 rounded" />
            <div className="h-1 w-4/5 bg-slate-400/50 rounded" />
            <div className="h-1 w-full bg-slate-400/50 rounded" />
          </div>
          <div className="col-span-2 space-y-2 pt-1">
            <div className="h-1.5 w-12 rounded" style={{ backgroundColor: c }} />
            <div className="h-1 w-full bg-slate-200 rounded" />
            <div className="h-1 w-5/6 bg-slate-200 rounded" />
            <div className="h-1.5 w-14 rounded mt-1" style={{ backgroundColor: c }} />
            <div className="h-1 w-full bg-slate-200 rounded" />
            <div className="h-1 w-4/5 bg-slate-200 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (templateId === 'corporate') {
    return (
      <div className="w-full h-full bg-white flex flex-col overflow-hidden">
        <div className="p-3 flex justify-between items-center" style={{ backgroundColor: dark }}>
          <div className="space-y-1">
            <div className="h-2 w-18 bg-white/90 rounded" />
            <div className="h-1 w-12 rounded" style={{ backgroundColor: shiftHexColor(c, 30) }} />
          </div>
          <div className="space-y-1">
            <div className="h-1 w-10 bg-white/40 rounded" />
            <div className="h-1 w-8 bg-white/40 rounded ml-auto" />
          </div>
        </div>
        <div className="h-1 w-full" style={{ backgroundColor: c }} />
        <div className="p-3 space-y-2">
          <div className="p-1.5 rounded border-l-2 space-y-1" style={{ backgroundColor: soft, borderColor: c }}>
            <div className="h-1 w-full bg-slate-500/40 rounded" />
            <div className="h-1 w-3/4 bg-slate-500/40 rounded" />
          </div>
          <div className="h-1.5 w-14 rounded" style={{ backgroundColor: c }} />
          <div className="grid grid-cols-2 gap-1.5">
            <div className="h-6 rounded border border-slate-200 bg-slate-50" />
            <div className="h-6 rounded border border-slate-200 bg-slate-50" />
          </div>
          <div className="h-1 w-full bg-slate-200 rounded" />
          <div className="h-1 w-5/6 bg-slate-200 rounded" />
        </div>
      </div>
    );
  }

  if (templateId === 'executive') {
    return (
      <div className="w-full h-full bg-white flex flex-col overflow-hidden">
        <div className="grid grid-cols-12">
          <div className="col-span-8 p-2.5" style={{ backgroundColor: c }}>
            <div className="h-2 w-16 bg-white/90 rounded mb-1" />
            <div className="h-1 w-10 bg-white/60 rounded" />
          </div>
          <div className="col-span-4 p-2 space-y-1" style={{ backgroundColor: dark }}>
            <div className="h-1 w-full bg-white/50 rounded" />
            <div className="h-1 w-4/5 bg-white/50 rounded" />
          </div>
        </div>
        <div className="p-2.5 space-y-2 flex-1">
          <div className="p-1.5 border-l-2 rounded-r" style={{ borderColor: c, backgroundColor: soft }}>
            <div className="h-1 w-full bg-slate-500/40 rounded" />
          </div>
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-8 space-y-1.5">
              <div className="h-1.5 w-12 rounded" style={{ backgroundColor: c }} />
              <div className="h-1 w-full bg-slate-200 rounded" />
              <div className="h-1 w-5/6 bg-slate-200 rounded" />
              <div className="h-1 w-full bg-slate-200 rounded" />
            </div>
            <div className="col-span-4 space-y-1.5">
              <div className="h-1.5 w-8 rounded" style={{ backgroundColor: c }} />
              <div className="h-3 rounded border border-slate-200" style={{ backgroundColor: soft }} />
              <div className="h-3 rounded border border-slate-200" style={{ backgroundColor: soft }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (templateId === 'tech') {
    return (
      <div className="w-full h-full bg-white flex flex-col overflow-hidden">
        <div className="p-2.5" style={{ backgroundColor: dark }}>
          <div className="h-1 w-10 rounded mb-1" style={{ backgroundColor: shiftHexColor(c, 35) }} />
          <div className="h-2 w-16 bg-white/90 rounded mb-1" />
          <div className="h-1 w-12 bg-white/60 rounded" />
        </div>
        <div className="h-0.5 w-full" style={{ backgroundColor: c }} />
        <div className="p-2.5 space-y-2">
          <div className="flex items-center gap-1">
            <div className="h-2 w-3 rounded" style={{ backgroundColor: soft }} />
            <div className="h-1.5 w-12 bg-slate-700 rounded" />
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div className="h-5 rounded border" style={{ borderColor: soft, backgroundColor: soft }} />
            <div className="h-5 rounded border" style={{ borderColor: soft, backgroundColor: soft }} />
          </div>
          <div className="pl-1.5 border-l-2 space-y-1" style={{ borderColor: c }}>
            <div className="h-1.5 w-16 bg-slate-700 rounded" />
            <div className="h-1 w-full bg-slate-200 rounded" />
            <div className="h-1 w-4/5 bg-slate-200 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (templateId === 'minimal') {
    return (
      <div className="w-full h-full bg-white p-3 flex flex-col gap-2 overflow-hidden">
        <div className="flex items-center gap-1.5">
          <div className="w-1 h-5 rounded-full" style={{ backgroundColor: c }} />
          <div>
            <div className="h-2 w-20 bg-slate-800 rounded mb-1" />
            <div className="h-1 w-12 rounded" style={{ backgroundColor: c }} />
          </div>
        </div>
        <div className="h-px w-full bg-slate-100" />
        {[0, 1, 2].map(row => (
          <div key={row} className="grid grid-cols-4 gap-1.5">
            <div className="col-span-1 border-r pr-1 space-y-1" style={{ borderColor: soft }}>
              <div className="h-1 w-full bg-slate-300 rounded" />
            </div>
            <div className="col-span-3 space-y-1">
              <div className="h-1.5 w-14 bg-slate-700 rounded" />
              <div className="h-1 w-full bg-slate-200 rounded" />
              <div className="h-1 w-4/5 bg-slate-200 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (templateId === 'elegant') {
    return (
      <div className="w-full h-full bg-white p-3 flex flex-col gap-2 overflow-hidden">
        <div className="border-t border-b py-2 flex flex-col items-center gap-1" style={{ borderColor: c }}>
          <div className="w-5 h-5 rounded-full border" style={{ borderColor: c, backgroundColor: soft }} />
          <div className="h-1.5 w-18 bg-slate-800 rounded" />
          <div className="h-1 w-12 rounded" style={{ backgroundColor: c }} />
        </div>
        <div className="h-4 rounded" style={{ backgroundColor: soft }} />
        <div className="flex items-center gap-1.5">
          <div className="flex-1 h-px" style={{ backgroundColor: soft }} />
          <div className="h-1 w-10 rounded" style={{ backgroundColor: c }} />
          <div className="flex-1 h-px" style={{ backgroundColor: soft }} />
        </div>
        <div className="space-y-1">
          <div className="h-1 w-full bg-slate-200 rounded" />
          <div className="h-1 w-5/6 bg-slate-200 rounded" />
          <div className="h-1 w-4/5 bg-slate-200 rounded" />
        </div>
      </div>
    );
  }

  if (templateId === 'compact') {
    return (
      <div className="w-full h-full bg-white p-2.5 flex flex-col gap-1.5 overflow-hidden">
        <div className="pb-1.5 border-b-2 flex justify-between items-end" style={{ borderColor: c }}>
          <div>
            <div className="h-2 w-18 bg-slate-900 rounded mb-0.5" />
            <div className="h-1 w-10 rounded" style={{ backgroundColor: c }} />
          </div>
          <div className="h-1 w-12 bg-slate-300 rounded" />
        </div>
        {[0, 1, 2, 3].map(idx => (
          <div key={idx} className="space-y-1">
            <div className="h-1 w-12 border-b" style={{ borderColor: c, backgroundColor: c }} />
            <div className="h-1 w-full bg-slate-200 rounded" />
            <div className="h-1 w-11/12 bg-slate-200 rounded" />
          </div>
        ))}
      </div>
    );
  }

  // 'latex' or 'professional' centered classic style
  return (
    <div className="w-full h-full bg-white p-3 flex flex-col gap-2 overflow-hidden">
      {templateId === 'professional' && <div className="h-1 w-full rounded-full" style={{ backgroundColor: c }} />}
      <div className="text-center pb-1.5 border-b" style={{ borderColor: c }}>
        <div className="h-2 w-20 mx-auto rounded mb-1" style={{ backgroundColor: templateId === 'latex' ? c : '#0F172A' }} />
        <div className="h-1 w-14 mx-auto bg-slate-400 rounded" />
      </div>
      {[0, 1, 2].map(idx => (
        <div key={idx} className="space-y-1">
          <div className="h-1.5 w-14 rounded" style={{ backgroundColor: c }} />
          <div className="h-px w-full" style={{ backgroundColor: soft }} />
          <div className="h-1 w-full bg-slate-200 rounded" />
          <div className="h-1 w-5/6 bg-slate-200 rounded" />
        </div>
      ))}
    </div>
  );
};

export default TemplateThumbnail;
