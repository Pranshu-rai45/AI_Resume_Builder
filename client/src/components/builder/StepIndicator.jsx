import { Check } from 'lucide-react';

const StepIndicator = ({ steps, currentStep, onStepClick }) => {
  return (
    <div className="flex items-center gap-0 overflow-x-auto scrollbar-hide pb-2">
      {steps.map((step, i) => {
        const isCurrent = i === currentStep;
        const isDone = i < currentStep;
        return (
          <div key={step.id} className="flex items-center flex-shrink-0">
            <button
              onClick={() => onStepClick(i)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                isCurrent
                  ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)] dark:text-[#F8F3EB] border border-[var(--color-primary-border)] font-semibold'
                  : isDone
                  ? 'text-[var(--color-success)] hover:bg-[var(--color-success-soft)]'
                  : 'text-[var(--color-body)] hover:text-[var(--color-heading)] hover:bg-[var(--color-beige)]/60'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-xs flex-shrink-0 ${
                  isDone
                    ? 'bg-[var(--color-secondary)] text-[#292321] font-bold'
                    : isCurrent
                    ? 'bg-[var(--color-primary)] text-white font-semibold'
                    : 'bg-[var(--color-beige)] text-[var(--color-body)] border border-[var(--color-border)]'
                }`}
              >
                {isDone ? <Check size={10} /> : i + 1}
              </span>
              <span className="hidden sm:inline">{step.label}</span>
            </button>
            {i < steps.length - 1 && (
              <div
                className={`w-4 h-px mx-0.5 ${
                  isDone ? 'bg-[var(--color-secondary)]' : 'bg-[var(--color-border)]'
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};

export default StepIndicator;
