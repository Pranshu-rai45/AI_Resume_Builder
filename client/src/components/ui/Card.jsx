import { motion } from 'framer-motion';

const Card = ({ children, className = '', hover = true, onClick, glass = false }) => (
  <motion.div
    onClick={onClick}
    whileHover={hover ? { y: -4, scale: 1.005 } : undefined}
    className={`
      rounded-2xl border border-[var(--color-border)] transition-all duration-300
      ${glass
        ? 'bg-[var(--color-surface)]/95 backdrop-blur-xl shadow-[var(--shadow-card)]'
        : 'bg-[var(--color-surface)] shadow-[var(--shadow-card)]'
      }
      ${hover ? 'cursor-pointer hover:border-[var(--color-secondary)] hover:shadow-[var(--shadow-hover)]' : ''}
      ${className}
    `}
  >
    {children}
  </motion.div>
);

export default Card;
