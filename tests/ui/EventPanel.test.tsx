import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EventPanel } from '../../src/components/EventPanel';

const event = {
  id: 'sponsoring',
  title: 'Stadion-Sponsoring',
  description: 'Die Kurve verlangt einen Entscheid.',
  options: [
    { id: 'yes', title: 'Vertrag unterschreiben', selected: true },
    { id: 'no', title: 'Budget behalten' },
  ],
};

describe('EventPanel', () => {
  it('zeigt nur den Fortschritt und sendet die eigene Auswahl', () => {
    const select = vi.fn();
    render(<EventPanel event={event} round={3} totalRounds={10} votesCast={4} playerCount={8} interactive onSelectOption={select} />);
    expect(screen.getByLabelText('4 von 8 Stimmen eingegangen')).toBeInTheDocument();
    expect(screen.queryByText(/Stimmen$/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Budget behalten/ }));
    expect(select).toHaveBeenCalledWith('no');
  });
});
