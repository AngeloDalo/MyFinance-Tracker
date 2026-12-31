import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseDate, parseMovementsCsv } from '../src/lib/movementsCsv.ts';

test('CSV italiano con punto e virgola e importi con la virgola', () => {
  const { rows, errors } = parseMovementsCsv('DATA;TOTALE;USCITA\n01/02/2026;1.234,56;"Cibo; bar"\n02/02/2026;-;Cibo', 'expense');
  assert.deepEqual(rows, [{ date: '01/02/2026', amount: 1234.56, categoryName: 'Cibo; bar' }]);
  assert.equal(errors.length, 1);
  assert.equal(parseDate('1/2/2026'), '2026-02-01');
  assert.equal(parseDate('boh'), null);
});

test('l\'intestazione delle entrate viene riconosciuta', () => {
  assert.deepEqual(parseMovementsCsv('Data,Importo,Entrata\n2026-01-01,10.50,Stipendio', 'income'), {
    rows: [{ date: '2026-01-01', amount: 10.5, categoryName: 'Stipendio' }],
    errors: [],
  });
});
