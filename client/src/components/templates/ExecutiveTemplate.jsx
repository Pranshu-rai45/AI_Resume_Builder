import { Mail, Phone, MapPin, Globe } from 'lucide-react';
import { Linkedin, Github } from '../ui/BrandIcons';
import { normalizeHex, hexToRgba, shiftHexColor } from '../../constants/templates';

const ExecutiveTemplate = ({ resumeData = {} }) => {
  const pd = resumeData.personalDetails || {};
  const primaryColor = normalizeHex(resumeData.colorScheme, '#1E3A8A');
  const darkTint = shiftHexColor(primaryColor, -35);

  const SectionTitle = ({ title }) => (
    <div className="flex items-center gap-2 mb-3">
      <div className="w-1.5 h-4 rounded-sm" style={{ backgroundColor: primaryColor }} />
      <h2 className="text-xs font-bold uppercase tracking-widest" style={{ color: primaryColor }}>
        {title}
      </h2>
    </div>
  );

  return (
    <div className="bg-white min-h-[1123px]" style={{ fontFamily: resumeData.fontFamily || "'Playfair Display', Georgia, serif" }}>
      {/* Executive Split Masthead */}
      <div className="grid grid-cols-12">
        <div className="col-span-8 p-8 text-white" style={{ backgroundColor: primaryColor }}>
          <h1 className="text-3xl font-bold tracking-tight mb-1">{pd.firstName} {pd.lastName}</h1>
          {pd.jobTitle && (
            <p className="text-sm font-medium uppercase tracking-widest" style={{ color: 'rgba(255,255,255,0.85)' }}>
              {pd.jobTitle}
            </p>
          )}
        </div>
        <div className="col-span-4 p-6 text-white flex flex-col justify-center space-y-1.5 text-xs" style={{ backgroundColor: darkTint }}>
          {pd.email && <div className="flex items-center gap-2 truncate"><Mail size={10} className="flex-shrink-0" /><span className="truncate">{pd.email}</span></div>}
          {pd.phone && <div className="flex items-center gap-2"><Phone size={10} className="flex-shrink-0" /><span>{pd.phone}</span></div>}
          {(pd.city || pd.location) && <div className="flex items-center gap-2"><MapPin size={10} className="flex-shrink-0" /><span>{pd.city || pd.location}</span></div>}
          {pd.linkedin && <div className="flex items-center gap-2"><Linkedin size={10} className="flex-shrink-0" /><span>LinkedIn</span></div>}
          {pd.github && <div className="flex items-center gap-2"><Github size={10} className="flex-shrink-0" /><span>GitHub</span></div>}
          {pd.website && <div className="flex items-center gap-2"><Globe size={10} className="flex-shrink-0" /><span>Portfolio</span></div>}
        </div>
      </div>

      {/* Executive Summary Callout */}
      <div className="p-8 space-y-6" style={{ fontFamily: resumeData.fontFamily || 'Inter, sans-serif' }}>
        {pd.summary && (
          <div className="p-4 rounded-r-lg border-l-4" style={{ backgroundColor: hexToRgba(primaryColor, 0.05), borderColor: primaryColor }}>
            <h2 className="text-xs font-bold uppercase tracking-widest mb-1.5" style={{ color: primaryColor }}>Executive Profile</h2>
            <p className="text-gray-700 text-xs leading-relaxed">{pd.summary}</p>
          </div>
        )}

        <div className="grid grid-cols-12 gap-6">
          {/* Primary Column */}
          <div className="col-span-8 space-y-6">
            {(resumeData.experience || []).length > 0 && (
              <div>
                <SectionTitle title="Leadership & Experience" />
                {resumeData.experience.map(exp => (
                  <div key={exp.id || exp.company} className="mb-4 pb-3 border-b border-gray-100 last:border-b-0">
                    <div className="flex justify-between items-baseline">
                      <h3 className="font-bold text-gray-900 text-sm">{exp.position}</h3>
                      <span className="text-xs font-medium px-2 py-0.5 rounded" style={{ backgroundColor: hexToRgba(primaryColor, 0.08), color: primaryColor }}>
                        {exp.startDate} — {exp.current ? 'Present' : exp.endDate}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-gray-600 mb-1.5">{exp.company}{exp.location ? ` • ${exp.location}` : ''}</p>
                    {exp.description && <p className="text-gray-600 text-xs leading-relaxed whitespace-pre-line">{exp.description}</p>}
                  </div>
                ))}
              </div>
            )}

            {(resumeData.projects || []).length > 0 && (
              <div>
                <SectionTitle title="Strategic Initiatives & Projects" />
                {resumeData.projects.map(proj => (
                  <div key={proj.id || proj.name} className="mb-3">
                    <div className="flex justify-between items-baseline">
                      <h3 className="font-bold text-gray-900 text-sm">{proj.name}</h3>
                      {proj.startDate && <span className="text-xs text-gray-400">{proj.startDate}</span>}
                    </div>
                    {proj.technologies?.length > 0 && (
                      <p className="text-xs font-medium mb-1" style={{ color: primaryColor }}>{proj.technologies.join(' • ')}</p>
                    )}
                    {proj.description && <p className="text-gray-600 text-xs leading-relaxed">{proj.description}</p>}
                  </div>
                ))}
              </div>
            )}

            {(resumeData.achievements || []).length > 0 && (
              <div>
                <SectionTitle title="Key Achievements" />
                <div className="space-y-2">
                  {resumeData.achievements.map(ach => (
                    <div key={ach.id || ach.title} className="flex items-start gap-2">
                      <div className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ backgroundColor: primaryColor }} />
                      <div>
                        <p className="text-xs font-semibold text-gray-800">{ach.title || (typeof ach === 'string' ? ach : '')}</p>
                        {ach.description && <p className="text-xs text-gray-600">{ach.description}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Rail */}
          <div className="col-span-4 space-y-6">
            {(resumeData.education || []).length > 0 && (
              <div>
                <SectionTitle title="Education" />
                {resumeData.education.map(edu => (
                  <div key={edu.id || edu.institution} className="mb-3">
                    <h3 className="font-bold text-gray-900 text-xs">{edu.degree}{edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''}</h3>
                    <p className="text-xs font-medium" style={{ color: primaryColor }}>{edu.institution}</p>
                    <p className="text-xs text-gray-400">{edu.startDate} — {edu.current ? 'Present' : edu.endDate}</p>
                    {edu.gpa && <p className="text-xs text-gray-500">GPA: {edu.gpa}</p>}
                  </div>
                ))}
              </div>
            )}

            {(resumeData.skills || []).length > 0 && (
              <div>
                <SectionTitle title="Core Expertise" />
                {resumeData.skills.map(cat => (
                  <div key={cat.id || cat.category} className="mb-3">
                    <p className="text-xs font-semibold text-gray-800 mb-1">{cat.category}</p>
                    <div className="flex flex-wrap gap-1">
                      {(cat.skills || []).map(skill => (
                        <span key={skill} className="px-2 py-0.5 text-xs rounded border" style={{ borderColor: hexToRgba(primaryColor, 0.25), backgroundColor: hexToRgba(primaryColor, 0.05), color: '#1F2937' }}>
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {(resumeData.certifications || []).length > 0 && (
              <div>
                <SectionTitle title="Certifications" />
                {resumeData.certifications.map(cert => (
                  <div key={cert.id || cert.name} className="mb-2">
                    <p className="text-xs font-semibold text-gray-800">{cert.name}</p>
                    <p className="text-xs text-gray-500">{cert.issuer}{cert.issueDate ? ` · ${cert.issueDate}` : ''}</p>
                  </div>
                ))}
              </div>
            )}

            {(resumeData.languages || []).length > 0 && (
              <div>
                <SectionTitle title="Languages" />
                <div className="space-y-1">
                  {resumeData.languages.map(l => (
                    <div key={l.id || l.language} className="flex justify-between text-xs">
                      <span className="font-medium text-gray-800">{l.language}</span>
                      <span className="text-gray-500">{l.proficiency?.split(' ')[0]}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(resumeData.interests || []).length > 0 && (
              <div>
                <SectionTitle title="Interests" />
                <p className="text-xs text-gray-600">{resumeData.interests.map(i => typeof i === 'string' ? i : i.name).join(' · ')}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExecutiveTemplate;
