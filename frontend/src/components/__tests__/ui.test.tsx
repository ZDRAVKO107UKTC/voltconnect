import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ConnectorStatusBadge } from '@/components/ui/status';
import { Pagination, EmptyState } from '@/components/ui/feedback';
import i18n from '@/i18n';

describe('UI components', () => {
  it('renders the localized connector status', async () => {
    await i18n.changeLanguage('bg');
    render(<ConnectorStatusBadge status="FAULTED" />);
    expect(screen.getByText('Неизправен')).toBeInTheDocument();
  });

  it('switches to English', async () => {
    await i18n.changeLanguage('en');
    render(<ConnectorStatusBadge status="AVAILABLE" />);
    expect(screen.getByText(/available/i)).toBeInTheDocument();
    await i18n.changeLanguage('bg');
  });

  it('pagination calls back with the next page', () => {
    const onChange = vi.fn();
    render(<Pagination page={0} totalPages={3} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: /следваща/i }));
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('empty state shows its title', () => {
    render(<EmptyState title="Нищо тук" />);
    expect(screen.getByText('Нищо тук')).toBeInTheDocument();
  });
});
