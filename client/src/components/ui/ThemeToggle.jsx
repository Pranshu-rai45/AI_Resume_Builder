import { Moon, Sun } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTheme } from '../../context/ThemeContext';

const ThemeToggle = ({ className = '' }) => {
  const { isDark, toggleTheme } = useTheme();

  return (
    <motion.button
      type="button"
      onClick={toggleTheme}
      whileTap={{ scale: 0.94 }}
      title={isDark ? 'Switch to Bright Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to Bright Mode' : 'Switch to Dark Mode'}
      className={`relative w-14 h-7 rounded-full transition-all duration-300 border cursor-pointer ${
        isDark
          ? 'bg-slate-800/90 border-white/15 shadow-inner'
          : 'bg-sky-100 border-sky-200 shadow-inner'
      } ${className}`}
    >
      <motion.div
        animate={{ x: isDark ? 2 : 28 }}
        transition={{ type: 'spring', stiffness: 450, damping: 30 }}
        className={`absolute top-0.5 w-5.5 h-5.5 rounded-full flex items-center justify-center shadow-sm ${
          isDark
            ? 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white'
            : 'bg-white text-amber-500 border border-amber-200'
        }`}
      >
        {isDark ? <Moon size={11} /> : <Sun size={11} />}
      </motion.div>
    </motion.button>
  );
};

export default ThemeToggle;
