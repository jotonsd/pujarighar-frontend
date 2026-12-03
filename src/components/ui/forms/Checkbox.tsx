'use client'

import { ReactNode } from 'react'

type Variant = 'amber' | 'red'

const variants: Record<Variant, { active: string; input: string; ring: string }> = {
  amber: {
    active: 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400',
    input:  'text-amber-500',
    ring:   'focus:ring-amber-400',
  },
  red: {
    active: 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400',
    input:  'text-red-500',
    ring:   'focus:ring-red-400',
  },
}

interface CheckboxProps {
  checked: boolean
  onChange: () => void
  label: ReactNode
  variant?: Variant
  bold?: boolean
  className?: string
  disabled?: boolean
}

export default function Checkbox({
  checked,
  onChange,
  label,
  variant = 'amber',
  bold = false,
  className = '',
  disabled = false,
}: CheckboxProps) {
  const v = variants[variant]

  return (
    <label
      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg transition-colors text-sm ${
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
      } ${checked ? v.active : 'text-muted hover:bg-surface-alt'} ${className}`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className={`w-4 h-4 rounded border-border shrink-0 ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'} ${v.input} ${v.ring}`}
      />
      <span className={`leading-snug ${bold ? 'font-medium' : ''}`}>{label}</span>
    </label>
  )
}
