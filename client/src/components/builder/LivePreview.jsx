import ModernTemplate from '../templates/ModernTemplate';
import ProfessionalTemplate from '../templates/ProfessionalTemplate';
import MinimalTemplate from '../templates/MinimalTemplate';
import CreativeTemplate from '../templates/CreativeTemplate';
import CorporateTemplate from '../templates/CorporateTemplate';
import LaTeXTemplate from '../templates/LaTeXTemplate';
import ExecutiveTemplate from '../templates/ExecutiveTemplate';
import TechTemplate from '../templates/TechTemplate';
import ElegantTemplate from '../templates/ElegantTemplate';
import CompactTemplate from '../templates/CompactTemplate';

const TEMPLATE_COMPONENTS = {
  latex: LaTeXTemplate,
  modern: ModernTemplate,
  professional: ProfessionalTemplate,
  minimal: MinimalTemplate,
  creative: CreativeTemplate,
  corporate: CorporateTemplate,
  executive: ExecutiveTemplate,
  tech: TechTemplate,
  elegant: ElegantTemplate,
  compact: CompactTemplate,
};

const LivePreview = ({ resumeData }) => {
  const TemplateComponent = TEMPLATE_COMPONENTS[resumeData?.template] || LaTeXTemplate;

  return (
    <div className="resume-paper w-[794px] min-h-[1123px] bg-white shadow-2xl shadow-black/50">
      <TemplateComponent resumeData={resumeData} />
    </div>
  );
};

export default LivePreview;
