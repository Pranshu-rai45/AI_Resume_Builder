import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Home, ArrowLeft } from 'lucide-react';
import Button from '../components/ui/Button';

const NotFound = () => (
  <div className="app-shell min-h-screen flex items-center justify-center px-4 relative overflow-hidden">
    <div className="bg-orb w-96 h-96 bg-[#6B172B] top-1/4 left-1/4" />
    <div className="bg-orb w-80 h-80 bg-[#C6A15B] bottom-1/4 right-1/4" />
    <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="text-center relative z-10">
      <div className="text-[120px] font-black text-[var(--color-primary)] dark:text-[var(--color-secondary-soft)] leading-none mb-4">404</div>
      <h1 className="text-2xl font-bold text-[var(--color-heading)] mb-2">Page Not Found</h1>
      <p className="text-[var(--color-body)] mb-8 max-w-md">The page you're looking for doesn't exist or has been moved.</p>
      <div className="flex gap-3 justify-center">
        <Link to="/"><Button variant="primary" icon={<Home size={16} />}>Go Home</Button></Link>
        <Button variant="secondary" onClick={() => window.history.back()} icon={<ArrowLeft size={16} />}>Go Back</Button>
      </div>
    </motion.div>
  </div>
);

export default NotFound;
