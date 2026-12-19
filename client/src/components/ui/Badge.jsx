const Badge = ({ children, variant = 'default', size = 'sm', className = '' }) => {
  const variants = {
    default: 'bg-[var(--color-beige)] text-[var(--color-heading)] border border-[var(--color-border)]',
    primary: 'bg-[var(--color-primary-soft)] text-[var(--color-primary)] dark:text-[var(--color-secondary-soft)] border border-[var(--color-primary-border)]',
    success: 'bg-[var(--color-success-soft)] text-[var(--color-success)] border border-[var(--color-success)]/30',
    warning: 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border border-[var(--color-warning)]/30',
    danger: 'bg-[var(--color-danger-soft)] text-[var(--color-danger)] border border-[var(--color-danger)]/30',
    purple: 'bg-[var(--color-secondary-tint)] text-[#7A591F] dark:text-[var(--color-secondary-soft)] border border-[var(--color-secondary-border)]',
    gradient: 'bg-[var(--gradient-primary)] text-[var(--color-on-primary)]',
  };
  const sizes = { xs: 'px-1.5 py-0.5 text-xs', sm: 'px-2.5 py-1 text-xs', md: 'px-3 py-1.5 text-sm' };

  return (
    <span className={`inline-flex items-center gap-1 rounded-full font-medium ${variants[variant]} ${sizes[size]} ${className}`}>
      {children}
    </span>
  );
};

export default Badge;
