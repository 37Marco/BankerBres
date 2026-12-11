import { describe, expect, it } from 'vitest';
import {
  DomainError,
  marketPriceCents,
  maximumBuyQuantity,
  quoteBuy,
  quoteSell,
  roundedPrimitiveCents,
} from '../../src/domain';

describe('exponentielle Handelskurve', () => {
  it('berechnet P(A) = B * exp(-kA/N) in Rappen', () => {
    expect(marketPriceCents(100_000, 8_000, 0, 0.5)).toBe(100_000);
    expect(marketPriceCents(100_000, 8_000, 4_000, 0.5)).toBe(Math.round(100_000 * Math.exp(-0.25)));
    expect(marketPriceCents(100_000, 8_000, 8_000, 0.5)).toBe(Math.round(100_000 * Math.exp(-0.5)));
    expect(marketPriceCents(100_000, 8_000, 4_000, 0)).toBe(100_000);
  });

  it('rundet zuerst beide Stammfunktionswerte und bildet erst dann die Differenz', () => {
    const before = roundedPrimitiveCents(100_000, 8_000, 2_345, 0.5);
    const after = roundedPrimitiveCents(100_000, 8_000, 2_222, 0.5);
    expect(quoteBuy(123, 100_000, 8_000, 2_345, 0.5).totalCents).toBe(before - after);
  });

  it('macht unmittelbaren Verkauf und Rückkauf exakt verlust- und gewinnfrei', () => {
    for (let total = 2; total <= 80; total += 3) {
      for (let available = 0; available < total; available += 2) {
        const quantity = Math.min(total - available, Math.max(1, Math.floor(total / 4)));
        const sale = quoteSell(quantity, 93_721, total, available, 0.5);
        const buyBack = quoteBuy(quantity, 93_721, total, available + quantity, 0.5);
        expect(buyBack.totalCents).toBe(sale.totalCents);
      }
    }
  });

  it('ist auch bei k=0 symmetrisch', () => {
    expect(quoteSell(37, 123_456, 100, 0, 0).totalCents).toBe(37 * 123_456);
    expect(quoteBuy(37, 123_456, 100, 37, 0).totalCents).toBe(37 * 123_456);
  });

  it('findet die wirklich finanzierbare Kaufmenge per Binärsuche', () => {
    const cash = quoteBuy(417, 100_000, 5_000, 1_000, 0.5).totalCents;
    expect(maximumBuyQuantity(cash, 100_000, 5_000, 1_000, 0.5)).toBe(417);
    expect(maximumBuyQuantity(cash - 1, 100_000, 5_000, 1_000, 0.5)).toBe(416);
    expect(maximumBuyQuantity(Number.MAX_SAFE_INTEGER, 100_000, 5_000, 1_000, 0.5)).toBe(1_000);
  });

  it('weist ungültige Mengen und Bestände ab', () => {
    expect(() => quoteBuy(0, 100_000, 2_000, 100, 0.5)).toThrow(DomainError);
    expect(() => quoteBuy(101, 100_000, 2_000, 100, 0.5)).toThrowError(/Nicht genügend/);
    expect(() => quoteSell(2_001, 100_000, 2_000, 0, 0.5)).toThrowError(/Gesamtbestand/);
    expect(() => marketPriceCents(100_000, 2_000, -1, 0.5)).toThrow(DomainError);
  });
});
