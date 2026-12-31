import React, { useState, useCallback } from 'react';
import { X, Upload, FileText, Loader2, AlertCircle, CheckCircle, Download, HelpCircle } from 'lucide-react';
import type { CreateInvestmentData, InvestmentCategory } from '../../types/investment';

// Extended type for import with sell data
interface ImportRowData extends CreateInvestmentData {
  sell_date?: string;
  sell_price?: number;
  sell_fees?: number;
}

interface ImportCsvModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (rows: ImportRowData[]) => Promise<{ success: boolean; imported: number; updated?: number; errors: string[] }>;
}

interface ParsedRow {
  row: number;
  data: ImportRowData | null;
  error: string | null;
  hasSellData?: boolean;
}

const CATEGORY_MAP: Record<string, InvestmentCategory> = {
  // Azioni
  'azioni': 'azioni',
  'azione': 'azioni',
  'stocks': 'azioni',
  'stock': 'azioni',
  // ETF
  'etf': 'etf',
  // ETN
  'etn': 'etn',
  // Obbligazioni
  'obbligazioni': 'obbligazioni',
  'obbligazione': 'obbligazioni',
  'bonds': 'obbligazioni',
  'bond': 'obbligazioni',
  // Crypto
  'crypto': 'crypto',
  'cryptocurrency': 'crypto',
  'criptovalute': 'crypto',
  'criptovaluta': 'crypto',
  // Fondo Pensione
  'fondo_pensione': 'fondo_pensione',
  'fondo pensione': 'fondo_pensione',
  'fondopensione': 'fondo_pensione',
  'pension': 'fondo_pensione',
  'pension fund': 'fondo_pensione',
  // Materie Prime
  'materie_prime': 'materie_prime',
  'materie prime': 'materie_prime',
  'materieprime': 'materie_prime',
  'commodities': 'materie_prime',
  'commodity': 'materie_prime',
  // Fondi Comuni
  'fondi_comuni': 'fondi_comuni',
  'fondi comuni': 'fondi_comuni',
  'fondicomuni': 'fondi_comuni',
  'fondo comune': 'fondi_comuni',
  'mutual_funds': 'fondi_comuni',
  'mutual funds': 'fondi_comuni',
  'mutual fund': 'fondi_comuni',
  // REIT
  'reit': 'reit',
};

export const ImportCsvModal: React.FC<ImportCsvModalProps> = ({
  isOpen,
  onClose,
  onImport,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<{ success?: boolean; imported: number; updated?: number; errors: string[] } | null>(null);

  const parseCategory = (value: string): InvestmentCategory | null => {
    const normalized = value.toLowerCase().trim();
    return CATEGORY_MAP[normalized] || null;
  };

  const parseDate = (value: string): string | null => {
    // Try YYYY-MM-DD format
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return value;
    }
    // Try DD/MM/YYYY format
    const ddmmyyyy = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (ddmmyyyy) {
      return `${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`;
    }
    return null;
  };

  const parseNumber = (value: string): number | null => {
    // Replace comma with dot for decimal (Italian format)
    const cleaned = value.replace(/,/g, '.').trim();
    const num = parseFloat(cleaned);
    return isNaN(num) ? null : num;
  };

  // Parse a CSV line handling quoted values with commas inside
  const parseCsvLine = (line: string, separator: ',' | ';'): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];

      if (char === '"') {
        // Check for escaped quote ("")
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++; // Skip next quote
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

    // Add last field
    result.push(current.trim());

    return result;
  };

  // Detect CSV separator (comma or semicolon)
  const detectSeparator = (headerLine: string): ',' | ';' => {
    const commaCount = (headerLine.match(/,/g) || []).length;
    const semicolonCount = (headerLine.match(/;/g) || []).length;
    return semicolonCount > commaCount ? ';' : ',';
  };

  const parseCsv = useCallback((content: string): ParsedRow[] => {
    const lines = content.split(/\r?\n/).filter(line => line.trim());
    if (lines.length < 2) {
      throw new Error('Il file CSV deve contenere almeno un header e una riga di dati');
    }

    // Detect separator from header
    const separator = detectSeparator(lines[0]);

    // Parse header with proper CSV handling
    const header = parseCsvLine(lines[0], separator).map(h => h.toUpperCase().replace(/"/g, ''));

    // Required columns
    const requiredColumns = ['ISIN_TICKER', 'NOME_ASSET', 'CATEGORIA', 'DATA_APERTURA', 'QUANTITA', 'PREZZO_APERTURA', 'COMMISSIONI_ACQUISTO'];
    const missingColumns = requiredColumns.filter(col => !header.includes(col));
    if (missingColumns.length > 0) {
      throw new Error(`Colonne mancanti: ${missingColumns.join(', ')}`);
    }

    // Get column indexes
    const getIndex = (name: string) => header.indexOf(name);
    const indexes = {
      isin_ticker: getIndex('ISIN_TICKER'),
      nome_asset: getIndex('NOME_ASSET'),
      categoria: getIndex('CATEGORIA'),
      data_apertura: getIndex('DATA_APERTURA'),
      quantita: getIndex('QUANTITA'),
      prezzo_apertura: getIndex('PREZZO_APERTURA'),
      commissioni_acquisto: getIndex('COMMISSIONI_ACQUISTO'),
      data_vendita: getIndex('DATA_VENDITA'),
      prezzo_vendita: getIndex('PREZZO_VENDITA'),
      commissioni_vendita: getIndex('COMMISSIONI_VENDITA'),
      broker: getIndex('BROKER'),
      note: getIndex('NOTE'),
    };

    // Parse data rows
    const rows: ParsedRow[] = [];
    for (let i = 1; i < lines.length; i++) {
      // Parse line handling quoted values
      const values = parseCsvLine(lines[i], separator).map(v => v.replace(/^"|"$/g, ''));

      const getValue = (index: number): string => index >= 0 ? values[index] || '' : '';

      // Validate required fields
      const errors: string[] = [];

      const isinTicker = getValue(indexes.isin_ticker);
      if (!isinTicker) errors.push('ISIN_TICKER mancante');

      const nomeAsset = getValue(indexes.nome_asset);
      if (!nomeAsset) errors.push('NOME_ASSET mancante');

      const categoria = parseCategory(getValue(indexes.categoria));
      if (!categoria) errors.push('CATEGORIA non valida');

      const dataApertura = parseDate(getValue(indexes.data_apertura));
      if (!dataApertura) errors.push('DATA_APERTURA non valida');

      const quantita = parseNumber(getValue(indexes.quantita));
      if (quantita === null || quantita <= 0) errors.push('QUANTITA non valida');

      const prezzoApertura = parseNumber(getValue(indexes.prezzo_apertura));
      if (prezzoApertura === null || prezzoApertura <= 0) errors.push('PREZZO_APERTURA non valido');

      const commissioniAcquisto = parseNumber(getValue(indexes.commissioni_acquisto)) || 0;
      if (commissioniAcquisto < 0) errors.push('COMMISSIONI_ACQUISTO negative');

      // Optional sell fields
      const dataVenditaRaw = getValue(indexes.data_vendita);
      const prezzoVenditaRaw = getValue(indexes.prezzo_vendita);
      const commissioniVenditaRaw = getValue(indexes.commissioni_vendita);

      let dataVendita: string | undefined;
      let prezzoVendita: number | undefined;
      let commissioniVendita: number | undefined;
      let hasSellData = false;

      if (dataVenditaRaw || prezzoVenditaRaw) {
        hasSellData = true;
        if (dataVenditaRaw) {
          dataVendita = parseDate(dataVenditaRaw) || undefined;
          if (!dataVendita) errors.push('DATA_VENDITA non valida');
        }
        if (prezzoVenditaRaw) {
          prezzoVendita = parseNumber(prezzoVenditaRaw) ?? undefined;
          if (prezzoVendita !== undefined && prezzoVendita <= 0) errors.push('PREZZO_VENDITA non valido');
        }
        if (commissioniVenditaRaw) {
          commissioniVendita = parseNumber(commissioniVenditaRaw) ?? undefined;
          if (commissioniVendita !== undefined && commissioniVendita < 0) errors.push('COMMISSIONI_VENDITA negative');
        }

        // If sell data is provided, both date and price are required
        if (hasSellData && (!dataVendita || prezzoVendita === undefined)) {
          errors.push('DATA_VENDITA e PREZZO_VENDITA sono entrambi richiesti per la vendita');
        }
      }

      if (errors.length > 0) {
        rows.push({
          row: i + 1,
          data: null,
          error: errors.join(', '),
        });
        continue;
      }

      rows.push({
        row: i + 1,
        data: {
          asset_name: nomeAsset,
          isin_ticker: isinTicker,
          category: categoria!,
          transaction_date: dataApertura!,
          quantity: quantita!,
          price_per_unit: prezzoApertura!,
          fees: commissioniAcquisto,
          broker: getValue(indexes.broker) || undefined,
          notes: getValue(indexes.note) || undefined,
          sell_date: dataVendita,
          sell_price: prezzoVendita,
          sell_fees: commissioniVendita || 0,
        },
        error: null,
        hasSellData,
      });
    }

    return rows;
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setError(null);
    setImportResult(null);
    setLoading(true);

    try {
      const content = await selectedFile.text();
      const parsed = parseCsv(content);
      setParsedRows(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel parsing del file');
      setParsedRows([]);
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    const validRows = parsedRows.filter(r => r.data !== null).map(r => r.data!);
    if (validRows.length === 0) {
      setError('Nessuna riga valida da importare');
      return;
    }

    setImporting(true);
    setError(null);

    try {
      const result = await onImport(validRows);
      setImportResult(result);

      if (result.success && result.errors.length === 0) {
        setTimeout(() => {
          onClose();
        }, 2000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante l\'importazione');
    } finally {
      setImporting(false);
    }
  };

  const validCount = parsedRows.filter(r => r.data !== null).length;
  const errorCount = parsedRows.filter(r => r.error !== null).length;

  const handleClose = () => {
    setFile(null);
    setParsedRows([]);
    setError(null);
    setImportResult(null);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />

      <div className="relative bg-[#111] border border-gray-800 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <h2 className="text-lg font-semibold text-white">Importa da CSV</h2>
          <button
            onClick={handleClose}
            className="p-1 text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              {error}
            </div>
          )}

          {importResult && (
            <div className={`p-3 rounded-lg text-sm flex items-start gap-2 ${
              importResult.errors.length === 0
                ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400'
                : 'bg-amber-500/10 border border-amber-500/30 text-amber-400'
            }`}>
              <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <div>
                <p>
                  {importResult.imported > 0 && `Creati ${importResult.imported} nuovi investimenti`}
                  {importResult.imported > 0 && importResult.updated && importResult.updated > 0 && ', '}
                  {importResult.updated && importResult.updated > 0 && `Aggiornati ${importResult.updated} investimenti esistenti`}
                </p>
                {importResult.errors.length > 0 && (
                  <ul className="mt-2 text-xs space-y-1">
                    {importResult.errors.slice(0, 5).map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                    {importResult.errors.length > 5 && (
                      <li>...e altri {importResult.errors.length - 5} errori</li>
                    )}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* File Upload */}
          {!file && (
            <div className="space-y-4">
              <label className="block">
                <div className="border-2 border-dashed border-gray-700 rounded-xl p-8 text-center hover:border-gray-600 transition-colors cursor-pointer">
                  <Upload className="w-10 h-10 text-gray-500 mx-auto mb-4" />
                  <p className="text-gray-400 mb-2">Trascina qui il file CSV o clicca per selezionare</p>
                  <p className="text-gray-500 text-sm">Formato supportato: .csv</p>
                  <input
                    type="file"
                    accept=".csv"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>
              </label>

              {/* Tutorial Section */}
              <div className="p-4 bg-[#0a0a0a] rounded-lg space-y-4">
                <div className="flex items-center gap-2 mb-2">
                  <HelpCircle className="w-4 h-4 text-blue-400" />
                  <h3 className="text-sm font-medium text-white">Guida all'Importazione</h3>
                </div>

                {/* Step 1: Create file */}
                <div className="space-y-2">
                  <p className="text-xs font-medium text-emerald-400">1. Crea il file CSV</p>
                  <p className="text-xs text-gray-400">
                    Apri Excel o Google Fogli e crea un nuovo foglio con le colonne indicate sotto.
                    La prima riga deve contenere i nomi delle colonne esattamente come indicato.
                  </p>
                </div>

                {/* Step 2: Required columns */}
                <div className="space-y-2">
                  <p className="text-xs font-medium text-emerald-400">2. Colonne Obbligatorie</p>
                  <div className="bg-[#1a1a1a] rounded-lg p-3 space-y-1.5">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-white font-mono">ISIN_TICKER</span>
                        <span className="text-gray-500 ml-2">Es: AAPL, VWCE.DE</span>
                      </div>
                      <div>
                        <span className="text-white font-mono">NOME_ASSET</span>
                        <span className="text-gray-500 ml-2">Es: Apple Inc.</span>
                      </div>
                      <div>
                        <span className="text-white font-mono">CATEGORIA</span>
                        <span className="text-gray-500 ml-2">Es: azioni, etf</span>
                      </div>
                      <div>
                        <span className="text-white font-mono">DATA_APERTURA</span>
                        <span className="text-gray-500 ml-2">Es: 2024-01-15</span>
                      </div>
                      <div>
                        <span className="text-white font-mono">QUANTITA</span>
                        <span className="text-gray-500 ml-2">Es: 10</span>
                      </div>
                      <div>
                        <span className="text-white font-mono">PREZZO_APERTURA</span>
                        <span className="text-gray-500 ml-2">Es: 150.50</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-white font-mono">COMMISSIONI_ACQUISTO</span>
                        <span className="text-gray-500 ml-2">Es: 2.50 (0 se nessuna)</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Step 3: Optional sell columns */}
                <div className="space-y-2">
                  <p className="text-xs font-medium text-amber-400">3. Colonne per Posizioni Chiuse (opzionali)</p>
                  <p className="text-xs text-gray-400">
                    Se hai già venduto l'asset, aggiungi queste colonne per registrare la vendita:
                  </p>
                  <div className="bg-[#1a1a1a] rounded-lg p-3 space-y-1.5">
                    <div className="grid grid-cols-1 gap-1.5 text-xs">
                      <div>
                        <span className="text-white font-mono">DATA_VENDITA</span>
                        <span className="text-gray-500 ml-2">Data di vendita (Es: 2024-06-20)</span>
                      </div>
                      <div>
                        <span className="text-white font-mono">PREZZO_VENDITA</span>
                        <span className="text-gray-500 ml-2">Prezzo unitario di vendita (Es: 175.00)</span>
                      </div>
                      <div>
                        <span className="text-white font-mono">COMMISSIONI_VENDITA</span>
                        <span className="text-gray-500 ml-2">Commissioni di vendita (Es: 2.50)</span>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 italic">
                    Il guadagno viene calcolato: (QUANTITA × PREZZO_VENDITA) - (QUANTITA × PREZZO_APERTURA) - COMMISSIONI
                  </p>
                </div>

                {/* Step 4: Other optional */}
                <div className="space-y-2">
                  <p className="text-xs font-medium text-gray-400">4. Altre Colonne Opzionali</p>
                  <div className="bg-[#1a1a1a] rounded-lg p-3">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-white font-mono">BROKER</span>
                        <span className="text-gray-500 ml-2">Es: Degiro, Fineco</span>
                      </div>
                      <div>
                        <span className="text-white font-mono">NOTE</span>
                        <span className="text-gray-500 ml-2">Note aggiuntive</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Step 5: Save and upload */}
                <div className="space-y-2">
                  <p className="text-xs font-medium text-emerald-400">5. Salva e Carica</p>
                  <p className="text-xs text-gray-400">
                    <strong>Excel:</strong> File → Salva con nome → Seleziona "CSV (delimitato da virgola)"<br />
                    <strong>Google Fogli:</strong> File → Scarica → Comma-separated values (.csv)
                  </p>
                </div>

                {/* Categories reference */}
                <div className="pt-2 border-t border-gray-800">
                  <p className="text-xs text-gray-500">
                    <strong>Categorie valide:</strong> Azioni, ETF, ETN, Obbligazioni, Crypto, Fondo Pensione, Materie Prime, Fondi Comuni, REIT
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    (puoi usare spazi o underscore: "Fondo Pensione" o "fondo_pensione")
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    <strong>Formato date:</strong> AAAA-MM-GG (Es: 2024-01-15) oppure GG/MM/AAAA (Es: 15/01/2024)
                  </p>
                </div>

                {/* Smart import notice */}
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg">
                  <p className="text-xs text-emerald-400">
                    <strong>Importazione intelligente:</strong> Se il ticker esiste già nel tuo portafoglio,
                    verrà aggiunta una nuova transazione invece di creare un duplicato.
                  </p>
                </div>

                {/* Download template button */}
                <button
                  onClick={() => {
                    const template = 'ISIN_TICKER;NOME_ASSET;CATEGORIA;DATA_APERTURA;QUANTITA;PREZZO_APERTURA;COMMISSIONI_ACQUISTO;DATA_VENDITA;PREZZO_VENDITA;COMMISSIONI_VENDITA;BROKER;NOTE\nAAPL;Apple Inc.;azioni;2024-01-15;10;150.50;2.50;;;;Degiro;Primo acquisto\nVWCE.DE;Vanguard FTSE All-World;etf;2024-02-01;50;100.00;0;2024-06-15;110.00;0;Fineco;Posizione chiusa';
                    const blob = new Blob([template], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = 'template_investimenti.csv';
                    link.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-500/10 border border-blue-500/30 text-blue-400 rounded-lg hover:bg-blue-500/20 transition-colors text-sm"
                >
                  <Download className="w-4 h-4" />
                  Scarica Template CSV di Esempio
                </button>
              </div>
            </div>
          )}

          {/* Loading */}
          {loading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
            </div>
          )}

          {/* File Selected - Preview */}
          {file && !loading && parsedRows.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-3 bg-[#0a0a0a] rounded-lg">
                <FileText className="w-5 h-5 text-emerald-500" />
                <div className="flex-1">
                  <p className="text-white text-sm font-medium">{file.name}</p>
                  <p className="text-gray-500 text-xs">
                    {validCount} righe valide, {errorCount} con errori
                  </p>
                </div>
                <button
                  onClick={() => {
                    setFile(null);
                    setParsedRows([]);
                  }}
                  className="text-gray-400 hover:text-white text-sm"
                >
                  Cambia file
                </button>
              </div>

              {/* Error Summary */}
              {errorCount > 0 && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                  <p className="text-red-400 text-sm font-medium mb-2">
                    {errorCount} {errorCount === 1 ? 'riga con errore' : 'righe con errori'}:
                  </p>
                  <div className="space-y-2 max-h-32 overflow-y-auto">
                    {parsedRows.filter(r => r.error).map((row) => (
                      <div key={row.row} className="text-xs bg-red-500/5 p-2 rounded">
                        <span className="text-red-300 font-medium">Riga {row.row}:</span>
                        <span className="text-red-400 ml-2">{row.error}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Preview Table - Only valid rows */}
              {validCount > 0 && (
                <div className="border border-gray-800 rounded-lg overflow-hidden">
                  <div className="px-3 py-2 bg-emerald-500/10 border-b border-gray-800">
                    <span className="text-emerald-400 text-sm font-medium">
                      {validCount} {validCount === 1 ? 'riga valida' : 'righe valide'} pronte per l'importazione
                    </span>
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-[#0a0a0a] sticky top-0">
                        <tr>
                          <th className="px-3 py-2 text-left text-gray-400 font-medium">#</th>
                          <th className="px-3 py-2 text-left text-gray-400 font-medium">Ticker</th>
                          <th className="px-3 py-2 text-left text-gray-400 font-medium">Nome</th>
                          <th className="px-3 py-2 text-left text-gray-400 font-medium">Cat.</th>
                          <th className="px-3 py-2 text-left text-gray-400 font-medium">Qtà</th>
                          <th className="px-3 py-2 text-left text-gray-400 font-medium">Prezzo</th>
                          <th className="px-3 py-2 text-left text-gray-400 font-medium">Stato</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parsedRows.filter(r => r.data !== null).slice(0, 10).map((row) => (
                          <tr key={row.row} className="border-t border-gray-800">
                            <td className="px-3 py-2 text-gray-500">{row.row}</td>
                            <td className="px-3 py-2 text-white font-mono text-xs">{row.data?.isin_ticker}</td>
                            <td className="px-3 py-2 text-white truncate max-w-[120px]" title={row.data?.asset_name}>{row.data?.asset_name}</td>
                            <td className="px-3 py-2 text-gray-400 text-xs">{row.data?.category}</td>
                            <td className="px-3 py-2 text-gray-300">{row.data?.quantity}</td>
                            <td className="px-3 py-2 text-gray-300">€{row.data?.price_per_unit.toFixed(2)}</td>
                            <td className="px-3 py-2">
                              {row.hasSellData ? (
                                <span className="px-1.5 py-0.5 bg-amber-500/20 text-amber-400 text-xs rounded">Chiusa</span>
                              ) : (
                                <span className="px-1.5 py-0.5 bg-emerald-500/20 text-emerald-400 text-xs rounded">Aperta</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {parsedRows.filter(r => r.data !== null).length > 10 && (
                    <div className="px-3 py-2 text-center text-gray-500 text-xs border-t border-gray-800">
                      ...e altre {parsedRows.filter(r => r.data !== null).length - 10} righe
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        {file && !loading && parsedRows.length > 0 && !importResult?.success && (
          <div className="flex gap-3 p-4 border-t border-gray-800">
            <button
              onClick={handleClose}
              className="flex-1 px-4 py-3 bg-gray-800 hover:bg-gray-700 text-white font-medium rounded-lg transition-colors"
            >
              Annulla
            </button>
            <button
              onClick={handleImport}
              disabled={importing || validCount === 0}
              className="flex-1 px-4 py-3 bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/50 text-black font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              {importing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Importazione...
                </>
              ) : (
                `Importa ${validCount} Investimenti`
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
