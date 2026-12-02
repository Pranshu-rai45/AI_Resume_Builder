import { normalizeHex, hexToRgba } from '../../constants/templates';

const CompactTemplate = ({ resumeData = {} }) => {
  const pd = resumeData.personalDetails || {};
  const primaryColor = normalizeHex(resumeData.colorScheme, '#E11D48');

  const SectionHead = ({ title }) => (
    <h2
      className="text-xs font-bold uppercase tracking-wider mt-3.5 mb-1.5 pb-0.5 border-b-2"
      style={{ color: primaryColor, borderColor: hexToRgba(primaryColor, 0.35) }}
    >
      {title}
    </h2>
  );

  const contacts = [
    pd.email,
    pd.phone,
    pd.city || pd.location,
    pd.linkedin ? pd.linkedin.replace(/^https?:\/\/(www\.)?/, '') : '',
    pd.github ? pd.github.replace(/^https?:\/\/(www\.)?/, '') : '',
    pd.website ? pd.website.replace(/^https?:\/\/(www\.)?/, '') : '',
  ].filter(Boolean);

  return (
    <div className="bg-white p-6 min-h-[1123px] text-xs leading-snug" style={{ fontFamily: resumeData.fontFamily || "'Source Sans 3', sans-serif" }}>
      {/* Compact Header */}
      <div className="flex justify-between items-end pb-2.5 border-b-2" style={{ borderColor: primaryColor }}>
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 leading-none">{pd.firstName} {pd.lastName}</h1>
          {pd.jobTitle && <p className="text-xs font-semibold mt-1" style={{ color: primaryColor }}>{pd.jobTitle}</p>}
        </div>
        <div className="text-right text-xs text-gray-600 max-w-[340px]">
          {contacts.join('  •  ')}
        </div>
      </div>

      {/* Summary */}
      {pd.summary && (
        <div>
          <SectionHead title="Summary" />
          <p className="text-gray-700 text-xs leading-relaxed">{pd.summary}</p>
        </div>
      )}

      {/* Skills Inline Matrix */}
      {(resumeData.skills || []).length > 0 && (
        <div>
          <SectionHead title="Core Skills" />
          <div className="space-y-0.5">
            {resumeData.skills.map(cat => (
              <div key={cat.id || cat.category} className="text-xs">
                <span className="font-bold text-gray-900">{cat.category}: </span>
                <span className="text-gray-700">{(cat.skills || []).join(', ')}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Experience */}
      {(resumeData.experience || []).length > 0 && (
        <div>
          <SectionHead title="Experience" />
          <div className="space-y-2.5">
            {resumeData.experience.map(exp => (
              <div key={exp.id || exp.company}>
                <div className="flex justify-between items-baseline">
                  <span className="font-bold text-gray-900">
                    {exp.position} <span className="font-semibold" style={{ color: primaryColor }}>| {exp.company}</span>
                    {exp.location ? <span className="font-normal text-gray-500"> ({exp.location})</span> : ''}
                  </span>
                  <span className="text-gray-500 font-medium">{exp.startDate} – {exp.current ? 'Present' : exp.endDate}</span>
                </div>
                {exp.description && (
                  <ul className="list-disc list-inside mt-0.5 space-y-0.5 text-gray-700">
                    {exp.description.split('\n').filter(Boolean).map((line, i) => (
                      <li key={i}>{line.replace(/^[-•*]\s*/, '')}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Projects */}
      {(resumeData.projects || []).length > 0 && (
        <div>
          <SectionHead title="Projects" />
          <div className="space-y-2">
            {resumeData.projects.map(proj => (
              <div key={proj.id || proj.name}>
                <div className="flex justify-between items-baseline">
                  <span className="font-bold text-gray-900">
                    {proj.name}
                    {proj.technologies?.length > 0 && (
                      <span className="font-normal text-gray-500"> — {proj.technologies.join(', ')}</span>
                    )}
                  </span>
                  <span className="text-gray-400">{proj.startDate || ''}</span>
                </div>
                {proj.description && <p className="text-gray-700 mt-0.5">{proj.description}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Education */}
      {(resumeData.education || []).length > 0 && (
        <div>
          <SectionHead title="Education" />
          <div className="space-y-1.5">
            {resumeData.education.map(edu => (
              <div key={edu.id || edu.institution} className="flex justify-between items-baseline">
                <span>
                  <strong className="text-gray-900">{edu.degree}{edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''}</strong>
                  <span className="text-gray-600"> — {edu.institution}</span>
                  {edu.gpa ? <span className="text-gray-500"> (GPA: {edu.gpa})</span> : ''}
                </span>
                <span className="text-gray-500">{edu.startDate} – {edu.current ? 'Present' : edu.endDate}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Achievements & Certifications */}
      {((resumeData.achievements || []).length > 0 || (resumeData.certifications || []).length > 0) && (
        <div>
          <SectionHead title="Certifications & Achievements" />
          <ul className="list-disc list-inside space-y-0.5 text-gray-700">
            {(resumeData.certifications || []).map(cert => (
              <li key={cert.id || cert.name}>
                <strong>{cert.name}</strong> — {cert.issuer}{cert.issueDate ? ` (${cert.issueDate})` : ''}
              </li>
            ))}
            {(resumeData.achievements || []).map(ach => (
              <li key={ach.id || ach.title}>
                <strong>{ach.title || (typeof ach === 'string' ? ach : '')}</strong>
                {ach.description ? `: ${ach.description}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Languages & Interests */}
      {((resumeData.languages || []).length > 0 || (resumeData.interests || []).length > 0) && (
        <div>
          <SectionHead title="Additional" />
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-gray-700">
            {(resumeData.languages || []).length > 0 && (
              <span><strong>Languages:</strong> {resumeData.languages.map(l => `${l.language} (${l.proficiency?.split(' ')[0]})`).join(', ')}</span>
            )}
            {(resumeData.interests || []).length > 0 && (
              <span><strong>Interests:</strong> {resumeData.interests.map(i => typeof i === 'string' ? i : i.name).join(', ')}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CompactTemplate;
