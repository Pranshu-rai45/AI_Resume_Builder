import { Mail, Phone, MapPin, Globe, Terminal } from 'lucide-react';
import { Linkedin, Github } from '../ui/BrandIcons';
import { normalizeHex, hexToRgba, shiftHexColor } from '../../constants/templates';

const TechTemplate = ({ resumeData = {} }) => {
  const pd = resumeData.personalDetails || {};
  const primaryColor = normalizeHex(resumeData.colorScheme, '#059669');
  const darkBg = shiftHexColor(primaryColor, -65);

  const SectionHead = ({ tag, title }) => (
    <div className="flex items-center gap-2 mb-3 pb-1 border-b" style={{ borderColor: hexToRgba(primaryColor, 0.25) }}>
      <span className="text-xs font-mono font-bold px-1.5 py-0.5 rounded" style={{ backgroundColor: hexToRgba(primaryColor, 0.12), color: primaryColor }}>
        {tag}
      </span>
      <h2 className="text-xs font-bold uppercase tracking-widest text-gray-900">{title}</h2>
    </div>
  );

  return (
    <div className="bg-white min-h-[1123px]" style={{ fontFamily: resumeData.fontFamily || "'Source Sans 3', sans-serif" }}>
      {/* Developer Terminal Masthead */}
      <div className="px-8 py-6 text-white" style={{ backgroundColor: darkBg }}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono mb-1.5" style={{ color: shiftHexColor(primaryColor, 35) }}>
              <Terminal size={12} />
              <span>~/resume/profile</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight">{pd.firstName} {pd.lastName}</h1>
            {pd.jobTitle && <p className="text-sm font-mono mt-1" style={{ color: 'rgba(255,255,255,0.85)' }}>{pd.jobTitle}</p>}
          </div>
          <div className="text-right space-y-1 text-xs font-mono" style={{ color: 'rgba(255,255,255,0.85)' }}>
            {pd.email && <div className="flex items-center justify-end gap-1.5"><Mail size={10} /><span>{pd.email}</span></div>}
            {pd.phone && <div className="flex items-center justify-end gap-1.5"><Phone size={10} /><span>{pd.phone}</span></div>}
            {(pd.city || pd.location) && <div className="flex items-center justify-end gap-1.5"><MapPin size={10} /><span>{pd.city || pd.location}</span></div>}
            <div className="flex items-center justify-end gap-3 pt-1">
              {pd.github && <span className="flex items-center gap-1"><Github size={10} />GitHub</span>}
              {pd.linkedin && <span className="flex items-center gap-1"><Linkedin size={10} />LinkedIn</span>}
              {pd.website && <span className="flex items-center gap-1"><Globe size={10} />Site</span>}
            </div>
          </div>
        </div>
      </div>

      <div className="h-1" style={{ backgroundColor: primaryColor }} />

      <div className="p-8 space-y-5">
        {pd.summary && (
          <div>
            <SectionHead tag="01" title="About" />
            <p className="text-xs text-gray-700 leading-relaxed">{pd.summary}</p>
          </div>
        )}

        {(resumeData.skills || []).length > 0 && (
          <div>
            <SectionHead tag="02" title="Tech Stack & Skills" />
            <div className="grid grid-cols-2 gap-3">
              {resumeData.skills.map(cat => (
                <div key={cat.id || cat.category} className="p-2.5 rounded-lg border" style={{ borderColor: hexToRgba(primaryColor, 0.2), backgroundColor: hexToRgba(primaryColor, 0.03) }}>
                  <p className="text-xs font-bold font-mono mb-1.5" style={{ color: primaryColor }}>{cat.category}</p>
                  <div className="flex flex-wrap gap-1">
                    {(cat.skills || []).map(skill => (
                      <span key={skill} className="px-1.5 py-0.5 text-xs font-mono rounded bg-white border border-gray-200 text-gray-800">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {(resumeData.experience || []).length > 0 && (
          <div>
            <SectionHead tag="03" title="Engineering Experience" />
            <div className="space-y-4">
              {resumeData.experience.map(exp => (
                <div key={exp.id || exp.company} className="pl-3 border-l-2" style={{ borderColor: primaryColor }}>
                  <div className="flex justify-between items-baseline">
                    <h3 className="font-bold text-gray-900 text-sm">
                      {exp.position} <span className="font-semibold" style={{ color: primaryColor }}>@ {exp.company}</span>
                    </h3>
                    <span className="text-xs font-mono text-gray-500">{exp.startDate} — {exp.current ? 'Present' : exp.endDate}</span>
                  </div>
                  {exp.location && <p className="text-xs text-gray-400 mb-1">{exp.location}</p>}
                  {exp.description && <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-line mt-1">{exp.description}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {(resumeData.projects || []).length > 0 && (
          <div>
            <SectionHead tag="04" title="Featured Projects" />
            <div className="grid grid-cols-2 gap-3">
              {resumeData.projects.map(proj => (
                <div key={proj.id || proj.name} className="p-3 rounded-lg border border-gray-200">
                  <div className="flex justify-between items-baseline mb-1">
                    <h3 className="font-bold text-gray-900 text-sm">{proj.name}</h3>
                    {proj.startDate && <span className="text-xs font-mono text-gray-400">{proj.startDate}</span>}
                  </div>
                  {proj.technologies?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-1.5">
                      {proj.technologies.map(t => (
                        <span key={t} className="px-1.5 py-0.5 text-xs font-mono rounded" style={{ backgroundColor: hexToRgba(primaryColor, 0.1), color: primaryColor }}>
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                  {proj.description && <p className="text-xs text-gray-600 leading-relaxed">{proj.description}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-6">
          {(resumeData.education || []).length > 0 && (
            <div>
              <SectionHead tag="05" title="Education" />
              {resumeData.education.map(edu => (
                <div key={edu.id || edu.institution} className="mb-2.5">
                  <h3 className="font-bold text-gray-900 text-xs">{edu.degree}{edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''}</h3>
                  <p className="text-xs" style={{ color: primaryColor }}>{edu.institution}</p>
                  <p className="text-xs font-mono text-gray-400">{edu.startDate} — {edu.current ? 'Present' : edu.endDate}{edu.gpa ? ` · GPA ${edu.gpa}` : ''}</p>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-4">
            {(resumeData.achievements || []).length > 0 && (
              <div>
                <SectionHead tag="06" title="Achievements" />
                {resumeData.achievements.map(ach => (
                  <div key={ach.id || ach.title} className="mb-1.5">
                    <p className="text-xs font-semibold text-gray-800">{ach.title || (typeof ach === 'string' ? ach : '')}</p>
                    {ach.description && <p className="text-xs text-gray-600">{ach.description}</p>}
                  </div>
                ))}
              </div>
            )}

            {(resumeData.certifications || []).length > 0 && (
              <div>
                <SectionHead tag="07" title="Certifications" />
                {resumeData.certifications.map(cert => (
                  <div key={cert.id || cert.name} className="mb-1 text-xs">
                    <span className="font-semibold text-gray-800">{cert.name}</span>
                    <span className="text-gray-500"> · {cert.issuer}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {((resumeData.languages || []).length > 0 || (resumeData.interests || []).length > 0) && (
          <div className="pt-2 border-t border-gray-100 flex flex-wrap justify-between gap-4 text-xs text-gray-600">
            {(resumeData.languages || []).length > 0 && (
              <div>
                <strong className="text-gray-800">Languages: </strong>
                {resumeData.languages.map(l => `${l.language} (${l.proficiency?.split(' ')[0]})`).join(', ')}
              </div>
            )}
            {(resumeData.interests || []).length > 0 && (
              <div>
                <strong className="text-gray-800">Interests: </strong>
                {resumeData.interests.map(i => typeof i === 'string' ? i : i.name).join(' · ')}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default TechTemplate;
