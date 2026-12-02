import { Mail, Phone, MapPin, Globe } from 'lucide-react';
import { Linkedin, Github } from '../ui/BrandIcons';
import { normalizeHex, hexToRgba, shiftHexColor } from '../../constants/templates';

const CorporateTemplate = ({ resumeData = {} }) => {
  const pd = resumeData.personalDetails || {};
  const primaryColor = normalizeHex(resumeData.colorScheme, '#4F46E5');
  const headerDark = shiftHexColor(primaryColor, -55);
  const accentLight = shiftHexColor(primaryColor, 20);

  return (
    <div className="bg-white min-h-[1123px]" style={{ fontFamily: resumeData.fontFamily || 'Inter, sans-serif' }}>
      {/* Header */}
      <div className="text-white px-8 py-6" style={{ backgroundColor: headerDark }}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{pd.firstName} {pd.lastName}</h1>
            <p className="mt-1 font-medium text-sm" style={{ color: accentLight }}>{pd.jobTitle}</p>
          </div>
          <div className="text-right space-y-1">
            {pd.email && <p className="text-xs flex items-center justify-end gap-1.5" style={{ color: 'rgba(255,255,255,0.8)' }}><Mail size={10} />{pd.email}</p>}
            {pd.phone && <p className="text-xs flex items-center justify-end gap-1.5" style={{ color: 'rgba(255,255,255,0.8)' }}><Phone size={10} />{pd.phone}</p>}
            {(pd.city || pd.location) && <p className="text-xs flex items-center justify-end gap-1.5" style={{ color: 'rgba(255,255,255,0.8)' }}><MapPin size={10} />{pd.city || pd.location}</p>}
            {pd.linkedin && <p className="text-xs flex items-center justify-end gap-1.5" style={{ color: 'rgba(255,255,255,0.8)' }}><Linkedin size={10} />LinkedIn</p>}
            {pd.github && <p className="text-xs flex items-center justify-end gap-1.5" style={{ color: 'rgba(255,255,255,0.8)' }}><Github size={10} />GitHub</p>}
            {pd.website && <p className="text-xs flex items-center justify-end gap-1.5" style={{ color: 'rgba(255,255,255,0.8)' }}><Globe size={10} />Portfolio</p>}
          </div>
        </div>
      </div>

      {/* Accent bar */}
      <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${primaryColor} 0%, ${accentLight} 100%)` }} />

      <div className="px-8 py-6 space-y-5">
        {pd.summary && (
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: primaryColor }}>Executive Summary</h2>
            <p className="text-gray-700 text-xs leading-relaxed p-3 rounded border-l-3" style={{ backgroundColor: hexToRgba(primaryColor, 0.04), borderLeftColor: primaryColor }}>{pd.summary}</p>
          </div>
        )}

        {(resumeData.experience || []).length > 0 && (
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest mb-3 pb-1 border-b" style={{ color: primaryColor, borderColor: hexToRgba(primaryColor, 0.25) }}>Professional Experience</h2>
            {resumeData.experience.map(exp => (
              <div key={exp.id || exp.company} className="mb-4">
                <div className="flex justify-between items-baseline mb-1">
                  <div className="flex items-baseline gap-2">
                    <h3 className="font-bold text-gray-900 text-sm">{exp.position}</h3>
                    <span className="text-xs font-semibold" style={{ color: primaryColor }}>@ {exp.company}</span>
                  </div>
                  <span className="text-gray-600 text-xs px-2 py-0.5 rounded" style={{ backgroundColor: hexToRgba(primaryColor, 0.08) }}>{exp.startDate} — {exp.current ? 'Present' : exp.endDate}</span>
                </div>
                {exp.description && <p className="text-gray-600 text-xs leading-relaxed pl-2.5 border-l-2 whitespace-pre-line" style={{ borderColor: hexToRgba(primaryColor, 0.25) }}>{exp.description}</p>}
              </div>
            ))}
          </div>
        )}

        {(resumeData.skills || []).length > 0 && (
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest mb-3 pb-1 border-b" style={{ color: primaryColor, borderColor: hexToRgba(primaryColor, 0.25) }}>Core Competencies</h2>
            <div className="grid grid-cols-2 gap-3">
              {resumeData.skills.map(cat => (
                <div key={cat.id || cat.category} className="rounded p-3 border" style={{ backgroundColor: hexToRgba(primaryColor, 0.03), borderColor: hexToRgba(primaryColor, 0.15) }}>
                  <p className="text-xs font-bold mb-1.5" style={{ color: primaryColor }}>{cat.category}</p>
                  <div className="flex flex-wrap gap-1">
                    {(cat.skills || []).map(skill => <span key={skill} className="text-xs bg-white border border-gray-200 px-1.5 py-0.5 rounded text-gray-700">{skill}</span>)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {(resumeData.education || []).length > 0 && (
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest mb-3 pb-1 border-b" style={{ color: primaryColor, borderColor: hexToRgba(primaryColor, 0.25) }}>Education</h2>
            {resumeData.education.map(edu => (
              <div key={edu.id || edu.institution} className="flex justify-between mb-2">
                <div>
                  <h3 className="font-semibold text-gray-900 text-sm">{edu.degree}{edu.fieldOfStudy ? ` — ${edu.fieldOfStudy}` : ''}</h3>
                  <p className="text-xs text-gray-500">{edu.institution}</p>
                </div>
                <span className="text-gray-400 text-xs">{edu.startDate} — {edu.current ? 'Present' : edu.endDate}</span>
              </div>
            ))}
          </div>
        )}

        {(resumeData.projects || []).length > 0 && (
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest mb-3 pb-1 border-b" style={{ color: primaryColor, borderColor: hexToRgba(primaryColor, 0.25) }}>Key Projects</h2>
            {resumeData.projects.map(proj => (
              <div key={proj.id || proj.name} className="mb-3">
                <h3 className="font-semibold text-gray-900 text-sm">{proj.name}</h3>
                {proj.technologies?.length > 0 && <p className="text-xs font-medium mb-1" style={{ color: primaryColor }}>{proj.technologies.join(' · ')}</p>}
                {proj.description && <p className="text-gray-600 text-xs leading-relaxed">{proj.description}</p>}
              </div>
            ))}
          </div>
        )}

        {(resumeData.achievements || []).length > 0 && (
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest mb-3 pb-1 border-b" style={{ color: primaryColor, borderColor: hexToRgba(primaryColor, 0.25) }}>Achievements</h2>
            {resumeData.achievements.map(ach => (
              <div key={ach.id || ach.title} className="mb-2">
                <p className="text-xs font-semibold text-gray-800">{ach.title || (typeof ach === 'string' ? ach : '')}</p>
                {ach.description && <p className="text-xs text-gray-600">{ach.description}</p>}
              </div>
            ))}
          </div>
        )}

        {(resumeData.certifications || []).length > 0 && (
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest mb-3 pb-1 border-b" style={{ color: primaryColor, borderColor: hexToRgba(primaryColor, 0.25) }}>Certifications</h2>
            <div className="grid grid-cols-2 gap-2">
              {resumeData.certifications.map(cert => (
                <div key={cert.id || cert.name} className="flex items-center gap-2 text-xs">
                  <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: primaryColor }} />
                  <span className="font-medium text-gray-800">{cert.name}</span>
                  <span className="text-gray-400">· {cert.issuer}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {(resumeData.languages || []).length > 0 && (
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: primaryColor }}>Languages</h2>
            <div className="flex flex-wrap gap-4 text-xs text-gray-700">
              {resumeData.languages.map(l => (
                <span key={l.id || l.language}><strong>{l.language}</strong> ({l.proficiency})</span>
              ))}
            </div>
          </div>
        )}

        {(resumeData.interests || []).length > 0 && (
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: primaryColor }}>Interests</h2>
            <p className="text-xs text-gray-600">{resumeData.interests.map(i => typeof i === 'string' ? i : i.name).join(' · ')}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default CorporateTemplate;
