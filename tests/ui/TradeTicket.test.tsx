import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TradeTicket } from '../../src/components/TradeTicket';

const quote = { side: 'buy' as const, quantity: 0, maxQuantity: 400, averagePrice: 995, total: 0, projectedPrice: 1_000 };

describe('TradeTicket', () => {
  it('berechnet die Schnellauswahl aus der maximalen Menge', () => {
    const quantityChange = vi.fn();
    render(<TradeTicket quote={quote} onSideChange={vi.fn()} onQuantityChange={quantityChange} onConfirm={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: '75 %' }));
    expect(quantityChange).toHaveBeenCalledWith(300);
  });

  it('verlangt bei veraltetem Kurs eine Aktualisierung', () => {
    const refresh = vi.fn();
    render(<TradeTicket quote={{ ...quote, quantity: 100, isStale: true, message: 'Der Markt hat sich bewegt.' }} onSideChange={vi.fn()} onQuantityChange={vi.fn()} onConfirm={vi.fn()} onRefreshQuote={refresh} />);
    fireEvent.click(screen.getByRole('button', { name: 'Kurs aktualisieren' }));
    expect(refresh).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: /Aktien kaufen/ })).not.toBeInTheDocument();
  });
});
