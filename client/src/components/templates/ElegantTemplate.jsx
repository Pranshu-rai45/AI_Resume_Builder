import { Mail, Phone, MapPin, Globe } from 'lucide-react';
import { Linkedin, Github } from '../ui/BrandIcons';
import { normalizeHex, hexToRgba } from '../../constants/templates';

const ElegantTemplate = ({ resumeData = {} }) => {
  const pd = resumeData.personalDetails || {};
  const primaryColor = normalizeHex(resumeData.colorScheme, '#881337');

  const SectionHeading = ({ title }) => (
    <div className="flex items-center gap-3 mb-3">
      <div className="flex-1 h-px" style={{ backgroundColor: hexToRgba(primaryColor, 0.25) }} />
      <h2 className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: primaryColor }}>
        {title}
      </h2>
      <div className="flex-1 h-px" style={{ backgroundColor: hexToRgba(primaryColor, 0.25) }} />
    </div>
  );

  const initials = `${pd.firstName?.charAt(0) || ''}${pd.lastName?.charAt(0) || ''}`.trim() || 'CV';

  return (
    <div className="bg-white p-9 min-h-[1123px]" style={{ fontFamily: resumeData.fontFamily || "'Lora', Georgia, serif" }}>
      {/* Editorial Double-Rule Crest Header */}
      <div className="border-t-2 border-b-2 py-5 mb-6 text-center" style={{ borderColor: primaryColor }}>
        <div
          className="w-11 h-11 rounded-full mx-auto mb-3 flex items-center justify-center text-xs font-bold tracking-widest border-2"
          style={{ borderColor: primaryColor, color: primaryColor, backgroundColor: hexToRgba(primaryColor, 0.06) }}
        >
          {initials}
        </div>
        <h1 className="text-3xl font-bold text-gray-900 tracking-wide mb-1">{pd.firstName} {pd.lastName}</h1>
        {pd.jobTitle && <p className="text-sm italic font-medium mb-3" style={{ color: primaryColor }}>{pd.jobTitle}</p>}
        <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-gray-600">
          {pd.email && <span className="flex items-center gap-1"><Mail size={10} style={{ color: primaryColor }} />{pd.email}</span>}
          {pd.phone && <span className="flex items-center gap-1"><Phone size={10} style={{ color: primaryColor }} />{pd.phone}</span>}
          {(pd.city || pd.location) && <span className="flex items-center gap-1"><MapPin size={10} style={{ color: primaryColor }} />{pd.city || pd.location}</span>}
          {pd.linkedin && <span className="flex items-center gap-1"><Linkedin size={10} style={{ color: primaryColor }} />LinkedIn</span>}
          {pd.github && <span className="flex items-center gap-1"><Github size={10} style={{ color: primaryColor }} />GitHub</span>}
          {pd.website && <span className="flex items-center gap-1"><Globe size={10} style={{ color: primaryColor }} />Portfolio</span>}
        </div>
      </div>

      {/* Tinted Summary */}
      {pd.summary && (
        <div className="mb-6 px-6 py-4 rounded-lg text-center" style={{ backgroundColor: hexToRgba(primaryColor, 0.04) }}>
          <p className="text-xs text-gray-700 leading-relaxed italic">{pd.summary}</p>
        </div>
      )}

      {/* Experience */}
      {(resumeData.experience || []).length > 0 && (
        <div className="mb-6">
          <SectionHeading title="Experience" />
          <div className="space-y-4">
            {resumeData.experience.map(exp => (
              <div key={exp.id || exp.company}>
                <div className="flex justify-between items-baseline">
                  <div>
                    <h3 className="font-bold text-gray-900 text-sm">{exp.position}</h3>
                    <p className="text-xs italic font-medium" style={{ color: primaryColor }}>
                      {exp.company}{exp.location ? ` — ${exp.location}` : ''}
                    </p>
                  </div>
                  <span className="text-xs text-gray-500">{exp.startDate} — {exp.current ? 'Present' : exp.endDate}</span>
                </div>
                {exp.description && <p className="text-xs text-gray-600 leading-relaxed mt-1.5 whitespace-pre-line">{exp.description}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Two-column Education & Skills */}
      <div className="grid grid-cols-2 gap-6 mb-6">
        {(resumeData.education || []).length > 0 && (
          <div>
            <SectionHeading title="Education" />
            {resumeData.education.map(edu => (
              <div key={edu.id || edu.institution} className="mb-3">
                <h3 className="font-bold text-gray-900 text-xs">{edu.degree}{edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''}</h3>
                <p className="text-xs italic" style={{ color: primaryColor }}>{edu.institution}</p>
                <p className="text-xs text-gray-400">{edu.startDate} — {edu.current ? 'Present' : edu.endDate}{edu.gpa ? ` · GPA ${edu.gpa}` : ''}</p>
              </div>
            ))}
          </div>
        )}

        {(resumeData.skills || []).length > 0 && (
          <div>
            <SectionHeading title="Expertise" />
            <div className="space-y-2">
              {resumeData.skills.map(cat => (
                <div key={cat.id || cat.category}>
                  <span className="text-xs font-bold text-gray-800">{cat.category}: </span>
                  <span className="text-xs text-gray-600">{(cat.skills || []).join(', ')}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Projects */}
      {(resumeData.projects || []).length > 0 && (
        <div className="mb-6">
          <SectionHeading title="Selected Works & Projects" />
          <div className="space-y-3">
            {resumeData.projects.map(proj => (
              <div key={proj.id || proj.name}>
                <div className="flex justify-between items-baseline">
                  <h3 className="font-bold text-gray-900 text-xs">{proj.name}</h3>
                  {proj.technologies?.length > 0 && (
                    <span className="text-xs italic" style={{ color: primaryColor }}>{proj.technologies.join(' · ')}</span>
                  )}
                </div>
                {proj.description && <p className="text-xs text-gray-600 leading-relaxed mt-0.5">{proj.description}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lower Balanced Row */}
      <div className="grid grid-cols-2 gap-6">
        {((resumeData.achievements || []).length > 0 || (resumeData.certifications || []).length > 0) && (
          <div>
            <SectionHeading title="Honors & Credentials" />
            {(resumeData.achievements || []).map(ach => (
              <div key={ach.id || ach.title} className="mb-1.5 text-xs">
                <span className="font-semibold text-gray-800">{ach.title || (typeof ach === 'string' ? ach : '')}</span>
                {ach.description && <span className="text-gray-600"> — {ach.description}</span>}
              </div>
            ))}
            {(resumeData.certifications || []).map(cert => (
              <div key={cert.id || cert.name} className="mb-1.5 text-xs">
                <span className="font-semibold text-gray-800">{cert.name}</span>
                <span className="text-gray-500"> · {cert.issuer}</span>
              </div>
            ))}
          </div>
        )}

        {((resumeData.languages || []).length > 0 || (resumeData.interests || []).length > 0) && (
          <div>
            <SectionHeading title="Languages & Interests" />
            {(resumeData.languages || []).length > 0 && (
              <p className="text-xs text-gray-700 mb-2">
                <strong>Languages: </strong>
                {resumeData.languages.map(l => `${l.language} (${l.proficiency?.split(' ')[0]})`).join(', ')}
              </p>
            )}
            {(resumeData.interests || []).length > 0 && (
              <p className="text-xs text-gray-600">
                <strong className="text-gray-800">Interests: </strong>
                {resumeData.interests.map(i => typeof i === 'string' ? i : i.name).join(' · ')}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ElegantTemplate;
