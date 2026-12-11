import { describe, expect, it } from 'vitest';
import { cleanEscapedJson, parseEventsJson } from '../../src/app/gameContent';

describe('Ereignis-JSON', () => {
  it('erkennt aus HTML kopierten Text mit Backslashes verständlich', () => {
    const escaped = `[\\
&#x20; { "id": "test" }\\
]`;
    expect(() => parseEventsJson(escaped)).toThrow(/Eingabe bereinigen/);
    expect(cleanEscapedJson(escaped)).toBe('[\n  { "id": "test" }\n]');
  });
});
