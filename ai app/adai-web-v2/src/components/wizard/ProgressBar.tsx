'use client';

import { useEffect, useState } from 'react';
import { useWizardStore } from '@/store/wizard-store';

const STEPS = [
  { number: 1, label: 'Discovery' },
  { number: 2, label: 'Brief' },
  { number: 3, label: 'Images' },
  { number: 4, label: 'Scenarios' },
  { number: 5, label: 'Storyboard' },
  { number: 6, label: 'Production' },
  { number: 7, label: 'Video' },
];

export function ProgressBar() {
  const { currentStep, canProceedToStep } = useWizardStore();
  const [hasMounted, setHasMounted] = useState(false);

  // Prevent hydration mismatch by only rendering dynamic content after mount
  useEffect(() => {
    setHasMounted(true);
  }, []);

  // Use step 1 as default during SSR to avoid hydration mismatch
  const displayStep = hasMounted ? currentStep : 1;
  const progressPercentage = Math.round(((displayStep - 1) / (STEPS.length - 1)) * 100);

  return (
    <nav aria-label="Wizard progress" className="flex flex-col gap-2">
      <div className="sr-only">
        Step {displayStep} of {STEPS.length}: {STEPS[displayStep - 1]?.label}. Progress: {progressPercentage}% complete.
      </div>
      <ol role="list" className="flex flex-col gap-2">
      {STEPS.map((step, index) => {
        const isActive = displayStep === step.number;
        const isCompleted = displayStep > step.number;
        const isAccessible = hasMounted && (canProceedToStep(step.number) || step.number <= displayStep);

        return (
          <li key={step.number} className="flex flex-col items-center">
            {/* Step row */}
            <div
              className="flex items-center gap-3 w-full"
              aria-current={isActive ? 'step' : undefined}
            >
              <div
                className={`
                  w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm
                  transition-all duration-200 shrink-0
                  ${isActive
                    ? 'bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white ring-4 ring-pink-500/30'
                    : isCompleted
                      ? 'bg-pink-500 text-white'
                      : isAccessible
                        ? 'bg-white/10 text-gray-400'
                        : 'bg-white/5 text-gray-600'
                  }
                `}
                aria-hidden="true"
              >
                {isCompleted ? (
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                ) : (
                  step.number
                )}
              </div>
              <span
                className={`
                  text-sm font-medium
                  ${isActive
                    ? 'text-pink-400'
                    : isCompleted
                      ? 'text-white'
                      : 'text-gray-500'
                  }
                `}
              >
                <span className="sr-only">
                  {isCompleted ? 'Completed: ' : isActive ? 'Current: ' : ''}
                </span>
                {step.label}
              </span>
            </div>

            {/* Vertical connector line */}
            {index < STEPS.length - 1 && (
              <div className="flex justify-start w-full pl-[18px] py-1" aria-hidden="true">
                <div
                  className={`
                    w-1 h-4 rounded
                    ${displayStep > step.number
                      ? 'bg-pink-500'
                      : 'bg-white/10'
                    }
                  `}
                />
              </div>
            )}
          </li>
        );
      })}
      </ol>
    </nav>
  );
}
