import { motion } from 'framer-motion';

const LoadingScreen = () => (
  <div className="min-h-screen flex items-center justify-center bg-[var(--color-background)]">
    <div className="flex flex-col items-center gap-6">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
        className="w-12 h-12 rounded-full"
        style={{ border: '3px solid var(--color-border)', borderTop: '3px solid var(--color-primary)' }}
      />
      <motion.p
        animate={{ opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 1.5, repeat: Infinity }}
        className="text-[var(--color-body)] font-medium"
      >
        Loading...
      </motion.p>
    </div>
  </div>
);

export default LoadingScreen;
