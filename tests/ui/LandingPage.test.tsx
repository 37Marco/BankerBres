import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LandingPage } from '../../src/pages/LandingPage';

const brand = { beerName: 'Alpengold', breweryName: 'Alpengold Brauerei', ticker: 'AGB' };

describe('LandingPage', () => {
  it('erstellt eine Partie und normalisiert den Beitrittscode', () => {
    const create = vi.fn();
    const join = vi.fn();
    render(<LandingPage brand={brand} onCreateGame={create} onJoinGame={join} onStartDemo={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /Spiel erstellen/i }));
    expect(create).toHaveBeenCalledOnce();

    fireEvent.change(screen.getByLabelText('Spielcode'), { target: { value: 'ab-12xy!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Beitreten' }));
    expect(join).toHaveBeenCalledWith('AB12XY');
  });
});
