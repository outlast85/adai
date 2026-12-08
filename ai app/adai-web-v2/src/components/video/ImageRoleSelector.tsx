'use client';

import type { ImageRole } from '@/lib/types';

interface ImageRoleSelectorProps {
  value: ImageRole;
  onChange: (role: ImageRole) => void;
  disabled?: boolean;
  disabledRoles: ImageRole[];
}

const IMAGE_ROLES: { value: ImageRole; label: string; description: string }[] = [
  { value: 'reference', label: 'Reference', description: 'General reference for the AI' },
  { value: 'first_frame', label: 'First Frame', description: 'Use as the starting frame' },
  { value: 'end_frame', label: 'End Frame', description: 'Use as the ending frame' },
];

export function ImageRoleSelector({
  value,
  onChange,
  disabled,
  disabledRoles,
}: ImageRoleSelectorProps) {
  return (
    <div role="group" aria-label="Video placement options">
      <label className="text-xs font-medium text-gray-700 mb-1 block">Video placement</label>
      <div className="flex gap-1">
        {IMAGE_ROLES.map((role) => {
          const isRoleDisabled = disabled || disabledRoles.includes(role.value);
          const isSelected = value === role.value;

          return (
            <button
              key={role.value}
              type="button"
              onClick={() => onChange(role.value)}
              disabled={isRoleDisabled}
              title={role.description}
              aria-pressed={isSelected}
              aria-label={`${role.label}: ${role.description}`}
              className={`flex-1 px-2 py-1 text-xs rounded transition-colors ${
                isSelected
                  ? 'bg-purple-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              } ${isRoleDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {role.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
