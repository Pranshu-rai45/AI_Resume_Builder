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
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`relative w-14 h-7 rounded-full transition-all duration-300 border cursor-pointer ${isDark
          ? 'bg-[#2B2225] border-[#49383D] shadow-inner'
          : 'bg-[#E8DCCB] border-[#C6A15B]/60 shadow-inner'
        } ${className}`}
    >
      <motion.div
        animate={{ x: isDark ? 2 : 28 }}
        transition={{ type: 'spring', stiffness: 450, damping: 30 }}
        className={`absolute top-0.5 w-5.5 h-5.5 rounded-full flex items-center justify-center shadow-sm ${isDark
            ? 'bg-[#8F2942] text-[#DFC690] border border-[#C6A15B]/40'
            : 'bg-[#FFFFFF] text-[#6B172B] border border-[#C6A15B]/50'
          }`}
      >
        {isDark ? <Moon size={11} /> : <Sun size={11} />}
      </motion.div>
    </motion.button>
  );
};

export default ThemeToggle;
