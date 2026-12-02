import { normalizeHex, hexToRgba } from '../../constants/templates';

const MinimalTemplate = ({ resumeData = {} }) => {
  const pd = resumeData.personalDetails || {};
  const accent = normalizeHex(resumeData.colorScheme, '#0D9488');

  return (
    <div className="bg-white p-10 min-h-[1123px]" style={{ fontFamily: resumeData.fontFamily || 'Inter, sans-serif' }}>
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-2 h-8 rounded-full" style={{ backgroundColor: accent }} />
          <div>
            <h1 className="text-4xl font-light text-gray-900 leading-tight">{pd.firstName} <strong>{pd.lastName}</strong></h1>
            {pd.jobTitle && <p className="text-sm font-medium mt-0.5" style={{ color: accent }}>{pd.jobTitle}</p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-gray-500 mt-3 pl-5">
          {pd.email && <span>{pd.email}</span>}
          {pd.phone && <span>{pd.phone}</span>}
          {(pd.city || pd.location) && <span>{pd.city || pd.location}</span>}
          {pd.linkedin && <span>LinkedIn</span>}
          {pd.github && <span>GitHub</span>}
          {pd.website && <span>Portfolio</span>}
        </div>
        <div className="mt-4 h-px" style={{ backgroundColor: hexToRgba(accent, 0.2) }} />
      </div>

      {pd.summary && (
        <div className="mb-6">
          <p className="text-gray-600 text-sm leading-relaxed">{pd.summary}</p>
          <div className="mt-4 h-px bg-gray-100" />
        </div>
      )}

      {(resumeData.experience || []).length > 0 && (
        <div className="mb-6">
          <h2 className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: accent }}>Experience</h2>
          {resumeData.experience.map(exp => (
            <div key={exp.id || exp.company} className="mb-5 grid grid-cols-4 gap-4">
              <div className="col-span-1 text-right pr-2 border-r" style={{ borderColor: hexToRgba(accent, 0.25) }}>
                <p className="text-xs text-gray-400 leading-relaxed">{exp.startDate}<br />—<br />{exp.current ? 'Present' : exp.endDate}</p>
              </div>
              <div className="col-span-3">
                <h3 className="font-semibold text-gray-900 text-sm">{exp.position}</h3>
                <p className="text-xs font-medium mb-2" style={{ color: accent }}>{exp.company} {exp.location ? `• ${exp.location}` : ''}</p>
                {exp.description && <p className="text-gray-600 text-xs leading-relaxed whitespace-pre-line">{exp.description}</p>}
              </div>
            </div>
          ))}
          <div className="h-px bg-gray-100" />
        </div>
      )}

      {(resumeData.education || []).length > 0 && (
        <div className="mb-6">
          <h2 className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: accent }}>Education</h2>
          {resumeData.education.map(edu => (
            <div key={edu.id || edu.institution} className="mb-4 grid grid-cols-4 gap-4">
              <div className="col-span-1 text-right pr-2 border-r" style={{ borderColor: hexToRgba(accent, 0.25) }}>
                <p className="text-xs text-gray-400">{edu.startDate}<br />—<br />{edu.current ? 'Present' : edu.endDate}</p>
              </div>
              <div className="col-span-3">
                <h3 className="font-semibold text-gray-900 text-sm">{edu.degree}{edu.fieldOfStudy ? `, ${edu.fieldOfStudy}` : ''}</h3>
                <p className="text-xs text-gray-500">{edu.institution}{edu.gpa ? ` • GPA: ${edu.gpa}` : ''}</p>
              </div>
            </div>
          ))}
          <div className="h-px bg-gray-100" />
        </div>
      )}

      {(resumeData.skills || []).length > 0 && (
        <div className="mb-6">
          <h2 className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: accent }}>Skills</h2>
          {resumeData.skills.map(cat => (
            <div key={cat.id || cat.category} className="mb-2 grid grid-cols-4 gap-4">
              <div className="col-span-1 text-right"><p className="text-xs font-medium text-gray-500">{cat.category}</p></div>
              <div className="col-span-3"><p className="text-xs text-gray-700">{(cat.skills || []).join(' · ')}</p></div>
            </div>
          ))}
          <div className="h-px bg-gray-100 mt-4" />
        </div>
      )}

      {(resumeData.projects || []).length > 0 && (
        <div className="mb-6">
          <h2 className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: accent }}>Projects</h2>
          {resumeData.projects.map(proj => (
            <div key={proj.id || proj.name} className="mb-4 grid grid-cols-4 gap-4">
              <div className="col-span-1 text-right"><p className="text-xs text-gray-400">{proj.technologies?.join(' · ')}</p></div>
              <div className="col-span-3">
                <h3 className="font-semibold text-gray-900 text-sm">{proj.name}</h3>
                {proj.description && <p className="text-xs text-gray-600 mt-1">{proj.description}</p>}
              </div>
            </div>
          ))}
          <div className="h-px bg-gray-100 mt-4" />
        </div>
      )}

      {(resumeData.achievements || []).length > 0 && (
        <div className="mb-6">
          <h2 className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: accent }}>Achievements</h2>
          {resumeData.achievements.map(ach => (
            <div key={ach.id || ach.title} className="mb-2 grid grid-cols-4 gap-4">
              <div className="col-span-1 text-right"></div>
              <div className="col-span-3">
                <p className="text-xs font-semibold text-gray-800">{ach.title || (typeof ach === 'string' ? ach : '')}</p>
                {ach.description && <p className="text-xs text-gray-600">{ach.description}</p>}
              </div>
            </div>
          ))}
          <div className="h-px bg-gray-100 mt-4" />
        </div>
      )}

      {(resumeData.certifications || []).length > 0 && (
        <div className="mb-6">
          <h2 className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: accent }}>Certifications</h2>
          {resumeData.certifications.map(c => (
            <div key={c.id || c.name} className="mb-2 grid grid-cols-4 gap-4">
              <div className="col-span-1 text-right"><p className="text-xs text-gray-400">{c.issueDate}</p></div>
              <div className="col-span-3"><p className="text-xs font-medium text-gray-800">{c.name} <span className="text-gray-400">· {c.issuer}</span></p></div>
            </div>
          ))}
          <div className="h-px bg-gray-100 mt-4" />
        </div>
      )}

      {(resumeData.languages || []).length > 0 && (
        <div className="mb-6">
          <h2 className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: accent }}>Languages</h2>
          <div className="grid grid-cols-4 gap-4">
            <div className="col-span-1 text-right"></div>
            <div className="col-span-3 flex flex-wrap gap-4 text-xs text-gray-600">
              {resumeData.languages.map(l => (
                <span key={l.id || l.language}>{l.language} ({l.proficiency})</span>
              ))}
            </div>
          </div>
        </div>
      )}

      {(resumeData.interests || []).length > 0 && (
        <div>
          <h2 className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: accent }}>Interests</h2>
          <div className="grid grid-cols-4 gap-4">
            <div className="col-span-1 text-right"></div>
            <div className="col-span-3 text-xs text-gray-600">
              {resumeData.interests.map(i => typeof i === 'string' ? i : i.name).join(' · ')}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MinimalTemplate;
