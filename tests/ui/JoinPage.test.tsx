import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { JoinPage } from '../../src/pages/JoinPage';

describe('JoinPage', () => {
  it('entfernt Randabstände aus dem Namen vor dem Beitritt', () => {
    const join = vi.fn();
    render(<JoinPage brand={{ beerName: 'Bier', breweryName: 'Brauerei', ticker: 'BBR' }} gameCode="ABC123" players={[]} minPlayers={2} maxPlayers={20} connection="online" onJoin={join} />);
    fireEvent.change(screen.getByLabelText('Anzeigename'), { target: { value: '  Marco  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Partie beitreten' }));
    expect(join).toHaveBeenCalledWith('Marco');
  });
});
