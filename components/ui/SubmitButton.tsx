'use client';

import { useFormStatus } from 'react-dom';

type Props = {
  children: React.ReactNode;
  pendingLabel?: string;
  variant?: 'primary' | 'secondary' | 'danger';
  className?: string;
  formAction?: (formData: FormData) => void | Promise<void>;
  name?: string;
  value?: string;
};

const VARIANTS = {
  primary: 'bg-brand text-white hover:opacity-90',
  secondary: 'border border-line bg-surface text-ink hover:bg-surface-alt',
  danger: 'border border-danger bg-danger-soft text-danger hover:opacity-90',
} as const;

export function SubmitButton({
  children,
  pendingLabel = 'Salvando…',
  variant = 'primary',
  className = '',
  ...rest
}: Props) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className={`inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold transition disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
