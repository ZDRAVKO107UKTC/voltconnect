import { describe, expect, it } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { Checkbox } from '@/components/ui/form';

// Regression: without forwardRef react-hook-form stored the string "on" instead of a boolean.
function Probe({ onSubmit }: { onSubmit: (v: { accept: unknown }) => void }) {
  const { register, handleSubmit } = useForm<{ accept: boolean }>({ defaultValues: { accept: false } });
  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Checkbox label="accept" {...register('accept')} />
      <button type="submit">go</button>
    </form>
  );
}

describe('Checkbox with react-hook-form', () => {
  it('produces a boolean value', async () => {
    let value: unknown;
    render(<Probe onSubmit={(v) => { value = v.accept; }} />);
    fireEvent.click(screen.getByLabelText('accept'));
    fireEvent.click(screen.getByRole('button', { name: 'go' }));
    await waitFor(() => expect(value).toBe(true));
  });
});

describe('Field', () => {
  it('links the control to its error message for screen readers', async () => {
    const { Field, Input } = await import('@/components/ui/form');
    render(<Field label="Имейл" htmlFor="em" error="Невалиден имейл"><Input id="em" /></Field>);
    const input = screen.getByLabelText('Имейл');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Невалиден имейл');
  });
});
