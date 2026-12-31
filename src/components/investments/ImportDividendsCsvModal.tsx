import React, { useState, useCallback } from 'react';
import { X, Upload, FileText, AlertCircle, CheckCircle, Loader2, Download } from 'lucide-react';

interface ImportDividendsCsvModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (rows: DividendImportRow[]) => Promise<{ success: boolean; imported: number; errors: string[] }>;
}

export interface DividendImportRow {
  ticker: string;
  date: string;
  net_amount: number;
}

// Parse CSV line handling quoted values
const parseCsvLine = (line: string, separator: ',' | ';'): string[] => {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === separator && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
};

// Parse number handling both formats
const parseNumber = (value: string): number => {
  if (!value) return 0;
  // Remove quotes
  value = value.replace(/"/g, '').trim();
  // Check if it uses comma as decimal separator (European format)
  if (value.includes(',') && !value.includes('.')) {
    value = value.replace(',', '.');
  } else if (value.includes(',') && value.includes('.')) {
    // Format like 1.234,56 -> remove dots, replace comma
    value = value.replace(/\./g, '').replace(',', '.');
  }
  return parseFloat(value) || 0;
};

// Parse date from various formats
const parseDate = (value: string): string | null => {
  if (!value) return null;
  value = value.replace(/"/g, '').trim();

  // Try DD/MM/YYYY or DD-MM-YYYY
  const euMatch = value.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (euMatch) {
    const [, day, month, year] = euMatch;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  // Try YYYY-MM-DD
  const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return value;
  }

  // Try DD/MM/YY
  const shortMatch = value.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2})$/);
  if (shortMatch) {
    const [, day, month, year] = shortMatch;
    const fullYear = parseInt(year) > 50 ? `19${year}` : `20${year}`;
    return `${fullYear}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  return null;
};

export const ImportDividendsCsvModal: React.FC<ImportDividendsCsvModalProps> = ({
  isOpen,
  onClose,
  onImport,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<DividendImportRow[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ imported: number; errors: string[] } | null>(null);
  const [step, setStep] = useState<'upload' | 'preview' | 'result'>('upload');

  const resetState = () => {
    setFile(null);
    setParsedRows([]);
    setParseErrors([]);
    setImporting(false);
    setImportResult(null);
    setStep('upload');
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setParseErrors([]);
    setParsedRows([]);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;

      const lines = text.split(/\r?\n/).filter(line => line.trim());
      if (lines.length < 2) {
        setParseErrors(['Il file deve contenere almeno un\'intestazione e una riga di dati']);
        return;
      }

      // Detect separator
      const firstLine = lines[0];
      const separator = firstLine.includes(';') ? ';' : ',';

      // Parse header
      const headers = parseCsvLine(lines[0], separator).map(h => h.toLowerCase().trim());

      // Find column indices
      const tickerIdx = headers.findIndex(h => h === 'ticker' || h === 'symbol' || h === 'isin');
      const dateIdx = headers.findIndex(h => h === 'data' || h === 'date' || h === 'payment_date');
      const amountIdx = headers.findIndex(h => h === 'importo' || h === 'amount' || h === 'netto' || h === 'net');

      if (tickerIdx === -1) {
        setParseErrors(['Colonna TICKER non trovata. Usa: TICKER, SYMBOL o ISIN']);
        return;
      }
      if (dateIdx === -1) {
        setParseErrors(['Colonna DATA non trovata. Usa: DATA, DATE o PAYMENT_DATE']);
        return;
      }
      if (amountIdx === -1) {
        setParseErrors(['Colonna IMPORTO non trovata. Usa: IMPORTO, AMOUNT, NETTO o NET']);
        return;
      }

      const rows: DividendImportRow[] = [];
      const errors: string[] = [];

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        const values = parseCsvLine(line, separator);
        const ticker = (values[tickerIdx] || '').replace(/"/g, '').trim().toUpperCase();
        const dateStr = values[dateIdx] || '';
        const amountStr = values[amountIdx] || '';

        if (!ticker) {
          errors.push(`Riga ${i + 1}: Ticker mancante`);
          continue;
        }

        const date = parseDate(dateStr);
        if (!date) {
          errors.push(`Riga ${i + 1} (${ticker}): Data non valida "${dateStr}"`);
          continue;
        }

        const amount = parseNumber(amountStr);
        if (amount <= 0) {
          errors.push(`Riga ${i + 1} (${ticker}): Importo non valido "${amountStr}"`);
          continue;
        }

        rows.push({
          ticker,
          date,
          net_amount: amount,
        });
      }

      setParsedRows(rows);
      setParseErrors(errors);
      if (rows.length > 0) {
        setStep('preview');
      }
    };

    reader.readAsText(selectedFile);
  }, []);

  const handleImport = async () => {
    if (parsedRows.length === 0) return;

    setImporting(true);
    const result = await onImport(parsedRows);
    setImporting(false);
    setImportResult({ imported: result.imported, errors: result.errors });
    setStep('result');
  };

  const downloadTemplate = () => {
    const template = 'TICKER;DATA;IMPORTO\nAAPL;15/01/2024;25.50\nMSFT;20/02/2024;18.75\nVUSA.AS;01/03/2024;12.30';
    const blob = new Blob([template], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dividendi_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
    }).format(value);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('it-IT', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />

      <div className="relative bg-[#111] border border-gray-800 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <h2 className="text-lg font-semibold text-white">Importa Dividendi da CSV</h2>
          <button
            onClick={handleClose}
            className="p-1 text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto flex-1">
          {step === 'upload' && (
            <div className="space-y-4">
              {/* Instructions */}
              <div className="p-4 bg-[#0a0a0a] rounded-lg border border-gray-800">
                <h3 className="text-sm font-medium text-white mb-2">Formato richiesto</h3>
                <p className="text-xs text-gray-400 mb-3">
                  Il file CSV deve contenere le seguenti colonne:
                </p>
                <div className="grid grid-cols-3 gap-2 text-xs mb-3">
                  <div className="p-2 bg-gray-800/50 rounded">
                    <span className="text-emerald-400 font-medium">TICKER</span>
                    <p className="text-gray-500 mt-1">Simbolo asset</p>
                  </div>
                  <div className="p-2 bg-gray-800/50 rounded">
                    <span className="text-emerald-400 font-medium">DATA</span>
                    <p className="text-gray-500 mt-1">GG/MM/AAAA</p>
                  </div>
                  <div className="p-2 bg-gray-800/50 rounded">
                    <span className="text-emerald-400 font-medium">IMPORTO</span>
                    <p className="text-gray-500 mt-1">Netto in EUR</p>
                  </div>
                </div>
                <button
                  onClick={downloadTemplate}
                  className="flex items-center gap-2 text-xs text-blue-400 hover:text-blue-300 transition-colors"
                >
                  <Download className="w-3 h-3" />
                  Scarica template di esempio
                </button>
              </div>

              {/* File Upload */}
              <div>
                <label className="block">
                  <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-gray-700 rounded-lg hover:border-emerald-500 transition-colors cursor-pointer">
                    <Upload className="w-10 h-10 text-gray-500 mb-3" />
                    <p className="text-sm text-gray-400 mb-1">
                      Clicca o trascina il file CSV
                    </p>
                    <p className="text-xs text-gray-600">
                      Supporta separatori virgola (,) e punto e virgola (;)
                    </p>
                  </div>
                  <input
                    type="file"
                    accept=".csv,.txt"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              {parseErrors.length > 0 && parsedRows.length === 0 && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-red-400">
                      {parseErrors.map((error, i) => (
                        <p key={i}>{error}</p>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 'preview' && (
            <div className="space-y-4">
              {/* File info */}
              <div className="flex items-center gap-3 p-3 bg-[#0a0a0a] rounded-lg">
                <FileText className="w-5 h-5 text-emerald-400" />
                <div className="flex-1">
                  <p className="text-sm text-white">{file?.name}</p>
                  <p className="text-xs text-gray-500">
                    {parsedRows.length} dividendi da importare
                  </p>
                </div>
              </div>

              {/* Parse errors */}
              {parseErrors.length > 0 && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm text-amber-400 font-medium mb-1">
                        {parseErrors.length} righe con errori (saranno ignorate):
                      </p>
                      <div className="text-xs text-amber-400/80 max-h-20 overflow-y-auto">
                        {parseErrors.slice(0, 5).map((error, i) => (
                          <p key={i}>{error}</p>
                        ))}
                        {parseErrors.length > 5 && (
                          <p>...e altri {parseErrors.length - 5} errori</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Preview table */}
              <div className="border border-gray-800 rounded-lg overflow-hidden">
                <div className="max-h-64 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#0a0a0a] sticky top-0">
                      <tr>
                        <th className="px-3 py-2 text-left text-gray-400 font-medium">Ticker</th>
                        <th className="px-3 py-2 text-left text-gray-400 font-medium">Data</th>
                        <th className="px-3 py-2 text-right text-gray-400 font-medium">Importo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedRows.slice(0, 50).map((row, index) => (
                        <tr key={index} className="border-t border-gray-800">
                          <td className="px-3 py-2 text-white font-mono">{row.ticker}</td>
                          <td className="px-3 py-2 text-gray-400">{formatDate(row.date)}</td>
                          <td className="px-3 py-2 text-right text-emerald-400">{formatCurrency(row.net_amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {parsedRows.length > 50 && (
                    <p className="text-xs text-gray-500 p-2 text-center">
                      ...e altri {parsedRows.length - 50} dividendi
                    </p>
                  )}
                </div>
              </div>

              {/* Total */}
              <div className="flex justify-between items-center p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg">
                <span className="text-sm text-gray-400">Totale dividendi</span>
                <span className="text-lg font-semibold text-emerald-400">
                  {formatCurrency(parsedRows.reduce((sum, r) => sum + r.net_amount, 0))}
                </span>
              </div>
            </div>
          )}

          {step === 'result' && importResult && (
            <div className="space-y-4">
              {/* Success message */}
              <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-center">
                <CheckCircle className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
                <p className="text-lg font-medium text-emerald-400">
                  {importResult.imported} dividendi importati
                </p>
              </div>

              {/* Import errors */}
              {importResult.errors.length > 0 && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                  <p className="text-sm text-amber-400 font-medium mb-2">
                    {importResult.errors.length} errori durante l'importazione:
                  </p>
                  <div className="text-xs text-amber-400/80 max-h-40 overflow-y-auto space-y-1">
                    {importResult.errors.map((error, i) => (
                      <p key={i}>{error}</p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 p-4 border-t border-gray-800">
          {step === 'upload' && (
            <button
              onClick={handleClose}
              className="flex-1 px-4 py-3 bg-gray-800 hover:bg-gray-700 text-white font-medium rounded-lg transition-colors"
            >
              Annulla
            </button>
          )}

          {step === 'preview' && (
            <>
              <button
                onClick={resetState}
                className="flex-1 px-4 py-3 bg-gray-800 hover:bg-gray-700 text-white font-medium rounded-lg transition-colors"
              >
                Indietro
              </button>
              <button
                onClick={handleImport}
                disabled={importing || parsedRows.length === 0}
                className="flex-1 px-4 py-3 bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/50 text-black font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                {importing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Importazione...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    Importa {parsedRows.length} Dividendi
                  </>
                )}
              </button>
            </>
          )}

          {step === 'result' && (
            <button
              onClick={handleClose}
              className="flex-1 px-4 py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-medium rounded-lg transition-colors"
            >
              Chiudi
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
