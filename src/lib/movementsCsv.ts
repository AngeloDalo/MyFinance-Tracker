export interface MovementCsvRow {
  date: string;
  amount: number;
  categoryName: string;
}

// Helper to parse date in multiple formats
export const parseDate = (dateStr: string): string | null => {
  if (!dateStr) return null;

  const cleaned = dateStr.trim().replace(/"/g, '');

  // Try ISO format first: YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    const d = new Date(cleaned);
    if (!isNaN(d.getTime())) return cleaned;
  }

  // Try DD/MM/YYYY or DD-MM-YYYY
  const match = cleaned.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (match) {
    const [, day, month, year] = match;
    const isoDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    const d = new Date(isoDate);
    if (!isNaN(d.getTime())) return isoDate;
  }

  // Try other common formats
  const d = new Date(cleaned);
  if (!isNaN(d.getTime())) {
    return d.toISOString().split('T')[0];
  }

  return null;
};

// Helper function to parse a CSV line respecting quoted values
const parseCsvLine = (line: string, separator: string): string[] => {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        // Escaped quote
        current += '"';
        i++;
      } else {
        // Toggle quote mode
        inQuotes = !inQuotes;
      }
    } else if (char === separator && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current.trim());

  return cells;
};

// Helper to parse amount with European or US format
export const parseAmount = (amountStr: string): number | null => {
  if (!amountStr) return null;

  // Remove quotes and spaces
  let cleaned = amountStr.replace(/"/g, '').trim();

  // Handle European format: 1.234,56 or 1234,56
  // Handle US format: 1,234.56 or 1234.56

  // Check if it's European format (comma as decimal separator)
  // Pattern: digits, optional dots as thousand separators, comma, digits
  const europeanPattern = /^-?\d{1,3}(\.\d{3})*,\d{1,2}$/;
  // Also match simple European: 1234,56
  const simpleEuropeanPattern = /^-?\d+,\d{1,2}$/;

  if (europeanPattern.test(cleaned) || simpleEuropeanPattern.test(cleaned)) {
    // European format: remove dots (thousand sep), replace comma with dot
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else {
    // Assume US/standard format or just comma as thousand separator
    // Remove commas if they're thousand separators (1,234.56 -> 1234.56)
    // If there's no dot, comma might be decimal separator
    if (cleaned.includes('.')) {
      // Has dot, so commas are thousand separators
      cleaned = cleaned.replace(/,/g, '');
    } else if (cleaned.includes(',')) {
      // No dot, comma might be decimal separator
      const parts = cleaned.split(',');
      if (parts.length === 2 && parts[1].length <= 2) {
        // Likely decimal separator
        cleaned = cleaned.replace(',', '.');
      } else {
        // Likely thousand separator
        cleaned = cleaned.replace(/,/g, '');
      }
    }
  }

  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
};

// Parse CSV content
export const parseMovementsCsv = (content: string, kind: 'income' | 'expense'): { rows: MovementCsvRow[]; errors: string[] } => {
  const column = kind === 'income' ? 'entrata' : 'uscita';
  const lines = content.trim().split(/\r?\n/);
  const rows: MovementCsvRow[] = [];
  const errors: string[] = [];

  if (lines.length < 2) {
    return { rows: [], errors: ['Il file deve contenere almeno una riga di intestazione e una di dati'] };
  }

  // Detect separator: count semicolons vs commas in header
  const headerLine = lines[0];
  const semicolonCount = (headerLine.match(/;/g) || []).length;
  const commaCount = (headerLine.match(/,/g) || []).length;
  const separator = semicolonCount >= commaCount ? ';' : ',';

  // Check header
  const header = parseCsvLine(headerLine.toLowerCase(), separator);
  const hasValidHeader = header.some(h => h.includes('data')) &&
                        header.some(h => h.includes('totale') || h.includes('importo') || h.includes('amount')) &&
                        header.some(h => h.includes(column) || h.includes('categoria') || h.includes('category'));

  const startIndex = hasValidHeader ? 1 : 0;

  if (!hasValidHeader) {
    errors.push('Intestazione non riconosciuta. Assumendo ordine: DATA, TOTALE, ' + column.toUpperCase());
  }

  // Find column indices
  let dateIdx = 0, amountIdx = 1, categoryIdx = 2;
  if (hasValidHeader) {
    dateIdx = header.findIndex(h => h.includes('data'));
    amountIdx = header.findIndex(h => h.includes('totale') || h.includes('importo') || h.includes('amount'));
    categoryIdx = header.findIndex(h => h.includes(column) || h.includes('categoria') || h.includes('category'));
  }

  for (let i = startIndex; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Parse line respecting quotes
    const cells = parseCsvLine(line, separator);

    if (cells.length < 3) {
      errors.push(`Riga ${i + 1}: formato non valido (${cells.length} colonne, richieste 3)`);
      continue;
    }

    const dateStr = cells[dateIdx]?.replace(/"/g, '').trim();
    const amountStr = cells[amountIdx];
    const categoryName = cells[categoryIdx]?.replace(/"/g, '').trim();

    if (!dateStr || !amountStr || !categoryName) {
      errors.push(`Riga ${i + 1}: valori mancanti`);
      continue;
    }

    const amount = parseAmount(amountStr);
    if (amount === null || amount <= 0) {
      errors.push(`Riga ${i + 1}: importo non valido "${amountStr}"`);
      continue;
    }

    rows.push({
      date: dateStr,
      amount: Math.abs(amount),
      categoryName,
    });
  }

  return { rows, errors };
};
