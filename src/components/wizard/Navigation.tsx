'use client';

import { useRouter } from 'next/navigation';
import { useWizardStore } from '@/store/wizard-store';

interface NavigationProps {
  showBack?: boolean;
  showNext?: boolean;
  nextLabel?: string;
  onNext?: () => void | Promise<void>;
  nextDisabled?: boolean;
}

export function Navigation({
  showBack = true,
  showNext = true,
  nextLabel = 'Continue',
  onNext,
  nextDisabled = false,
}: NavigationProps) {
  const router = useRouter();
  const { currentStep, canProceedToStep, setCurrentStep } = useWizardStore();

  const handleBack = () => {
    if (currentStep > 1) {
      const prevStep = currentStep - 1;
      setCurrentStep(prevStep);
      router.replace(`/step/${prevStep}`);
    }
  };

  const handleNext = async () => {
    if (onNext) {
      await onNext();
    }

    const nextStep = currentStep + 1;
    if (nextStep <= 7 && canProceedToStep(nextStep)) {
      setCurrentStep(nextStep);
      router.replace(`/step/${nextStep}`);
    }
  };

  return (
    <div className="flex items-center justify-between pt-6 border-t border-white/10">
      <div>
        {showBack && currentStep > 1 && (
          <button
            onClick={handleBack}
            aria-label="Go back to previous step"
            className="flex items-center gap-2 px-4 py-2 text-gray-400 hover:text-white transition-colors focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2 focus:ring-offset-[#0f0f1a] rounded-lg"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back
          </button>
        )}
      </div>

      <div>
        {showNext && currentStep < 7 && (
          <button
            onClick={handleNext}
            disabled={nextDisabled || !canProceedToStep(currentStep + 1)}
            aria-label={`${nextLabel} to next step`}
            aria-disabled={nextDisabled || !canProceedToStep(currentStep + 1)}
            className={`
              flex items-center gap-2 px-6 py-2.5 rounded-lg font-medium transition-all focus:outline-none focus:ring-2 focus:ring-pink-500 focus:ring-offset-2 focus:ring-offset-[#0f0f1a]
              ${nextDisabled || !canProceedToStep(currentStep + 1)
                ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                : 'bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white hover:from-pink-600 hover:to-fuchsia-600 shadow-sm hover:shadow'
              }
            `}
          >
            {nextLabel}
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
