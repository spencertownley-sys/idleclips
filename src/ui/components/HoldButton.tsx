import type { ButtonHTMLAttributes } from 'react';
import { useHoldRepeat } from '../hooks';

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'type'> & {
  onPress(): void;
};

/** A button that repeats while held. */
export function HoldButton({ onPress, className, children, ...rest }: Props) {
  const hold = useHoldRepeat(() => {
    if (!rest.disabled && !rest['aria-disabled']) onPress();
  });
  return (
    <button
      {...rest}
      {...hold}
      type="button"
      className={`touch-manipulation select-none ${className ?? ''}`}
    >
      {children}
    </button>
  );
}
