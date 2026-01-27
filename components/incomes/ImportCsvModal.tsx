import React, { useState, useRef } from 'react';
import { X, Upload, FileText, AlertCircle, CheckCircle, Info, Download } from 'lucide-react';
import type { Bank } from '../../types/bank';
import type { CsvImportRow, ImportResult } from '../../types/income';

interface ImportCsvModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (rows: CsvImportRow[], bankId?: string) => Promise<ImportResult>;
  parseCsv: (content: string) => { rows: CsvImportRow[]; errors: string[] };
  banks: Bank[];
}

export const ImportCsvModal: React.FC<ImportCsvModalProps> = ({
  isOpen,
  onClose,
  onImport,
  parseCsv,
  banks,
}) => {
  const [step, setStep] = useState<'upload' | 'preview' | 'result'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [parsedRows, setParsedRows] = useState<CsvImportRow[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [selectedBankId, setSelectedBankId] = useState<string>('');
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetModal = () => {
    setStep('upload');
    setFile(null);
    setParsedRows([]);
    setParseErrors([]);
    setSelectedBankId('');
    setImporting(false);
    setResult(null);
  };

  const handleClose = () => {
    resetModal();
    onClose();
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setFile(selectedFile);

    // Read and parse file
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const { rows, errors } = parseCsv(content);
      setParsedRows(rows);
      setParseErrors(errors);
      setStep('preview');
    };
    reader.onerror = () => {
      setParseErrors(['Errore nella lettura del file']);
    };
    reader.readAsText(selectedFile);
  };

  const handleImport = async () => {
    if (parsedRows.length === 0) return;

    setImporting(true);
    const importResult = await onImport(parsedRows, selectedBankId || undefined);
    setResult(importResult);
    setImporting(false);
    setStep('result');
  };

  const handleDownloadTemplate = () => {
    // Use semicolon as separator and European number format for Italian users
    const template = 'DATA;TOTALE;ENTRATA\n2024-01-15;1500,00;Stipendio\n2024-01-20;50,00;Regalo\n15/01/2024;2500,50;Bonus';
    const blob = new Blob([template], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template_entrate.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  const activeBanks = banks.filter(b => !b.is_archived);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />

      <div className="relative bg-[#111] border border-gray-800 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-800">
          <div className="flex items-center gap-3">
            <Upload className="w-5 h-5 text-emerald-500" />
            <h2 className="text-lg font-semibold text-white">Importa Entrate da CSV</h2>
          </div>
          <button onClick={handleClose} className="p-1 text-gray-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4">
          {step === 'upload' && (
            <div className="space-y-6">
              {/* Tutorial Section */}
              <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-blue-300">
                    <p className="font-medium mb-2">Come preparare il file CSV:</p>
                    <ol className="list-decimal list-inside space-y-1 text-blue-300/80">
                      <li>Il file deve avere <strong>3 colonne</strong>: DATA, TOTALE, ENTRATA</li>
                      <li>La <strong>DATA</strong> può essere in formato: YYYY-MM-DD, DD/MM/YYYY o DD-MM-YYYY</li>
                      <li>Il <strong>TOTALE</strong> supporta formato europeo (1.234,56) o americano (1,234.56)</li>
                      <li>L'<strong>ENTRATA</strong> è il nome della categoria (es. "Stipendio", "Regalo")</li>
                      <li><strong>Consigliato:</strong> usa punto e virgola (;) come separatore colonne</li>
                      <li>Se una categoria non esiste, verrà creata automaticamente</li>
                    </ol>
                    <div className="mt-3 p-2 bg-black/30 rounded font-mono text-xs">
                      <p className="text-gray-400">Esempio di file (separatore ;):</p>
                      <p>DATA;TOTALE;ENTRATA</p>
                      <p>2024-01-15;1500,00;Stipendio</p>
                      <p>15/01/2024;2.500,50;Bonus</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Download Template */}
              <button
                onClick={handleDownloadTemplate}
                className="flex items-center gap-2 text-sm text-emerald-400 hover:text-emerald-300 transition-colors"
              >
                <Download className="w-4 h-4" />
                Scarica template CSV di esempio
              </button>

              {/* File Upload Area */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-700 rounded-xl p-8 text-center cursor-pointer hover:border-emerald-500/50 transition-colors"
              >
                <FileText className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                <p className="text-white font-medium mb-2">
                  Clicca per selezionare un file CSV
                </p>
                <p className="text-gray-500 text-sm">
                  oppure trascina il file qui
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </div>

              {/* Info about imported transactions */}
              <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-yellow-300/80">
                    <strong>Nota:</strong> Le transazioni importate da CSV non aggiornano il saldo delle banche.
                    Verranno contrassegnate come "importate" per distinguerle da quelle inserite manualmente.
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 'preview' && (
            <div className="space-y-4">
              {/* File Info */}
              <div className="flex items-center gap-3 p-3 bg-[#1a1a1a] rounded-lg">
                <FileText className="w-5 h-5 text-emerald-500" />
                <div>
                  <p className="text-white text-sm font-medium">{file?.name}</p>
                  <p className="text-gray-500 text-xs">{parsedRows.length} entrate rilevate</p>
                </div>
              </div>

              {/* Parse Errors */}
              {parseErrors.length > 0 && (
                <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
                  <p className="text-yellow-400 text-sm font-medium mb-2">Avvisi durante la lettura:</p>
                  <ul className="text-xs text-yellow-300/80 space-y-1 max-h-24 overflow-y-auto">
                    {parseErrors.map((err, i) => (
                      <li key={i}>• {err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Preview Table */}
              {parsedRows.length > 0 && (
                <div className="border border-gray-800 rounded-lg overflow-hidden">
                  <div className="max-h-60 overflow-y-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-[#1a1a1a] sticky top-0">
                        <tr>
                          <th className="text-left p-3 text-gray-400 font-medium">Data</th>
                          <th className="text-right p-3 text-gray-400 font-medium">Importo</th>
                          <th className="text-left p-3 text-gray-400 font-medium">Categoria</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-800">
                        {parsedRows.slice(0, 50).map((row, i) => (
                          <tr key={i} className="hover:bg-zinc-900/50">
                            <td className="p-3 text-white">{row.date}</td>
                            <td className="p-3 text-emerald-400 text-right">
                              € {row.amount.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="p-3 text-white">{row.categoryName}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {parsedRows.length > 50 && (
                    <p className="p-2 text-center text-xs text-gray-500 bg-[#1a1a1a]">
                      Mostrate 50 di {parsedRows.length} righe
                    </p>
                  )}
                </div>
              )}

              {/* Bank Selection (Optional) */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Banca di riferimento <span className="text-gray-500">(opzionale)</span>
                </label>
                <select
                  value={selectedBankId}
                  onChange={(e) => setSelectedBankId(e.target.value)}
                  className="w-full px-4 py-3 bg-[#1a1a1a] border border-gray-700 rounded-lg text-white focus:outline-none focus:border-emerald-500 transition-colors"
                >
                  <option value="">Nessuna banca</option>
                  {activeBanks.map((bank) => (
                    <option key={bank.id} value={bank.id}>
                      {bank.icon} {bank.name}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">
                  La banca è opzionale. Il saldo non verrà aggiornato.
                </p>
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setStep('upload')}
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
                      <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                      Importazione...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      Importa {parsedRows.length} entrate
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {step === 'result' && result && (
            <div className="space-y-4">
              {/* Result Summary */}
              <div className={`p-4 rounded-lg ${result.imported > 0 ? 'bg-emerald-500/10 border border-emerald-500/30' : 'bg-red-500/10 border border-red-500/30'}`}>
                <div className="flex items-center gap-3 mb-2">
                  {result.imported > 0 ? (
                    <CheckCircle className="w-6 h-6 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-6 h-6 text-red-400" />
                  )}
                  <h3 className={`text-lg font-semibold ${result.imported > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                    {result.imported > 0 ? 'Importazione completata' : 'Importazione fallita'}
                  </h3>
                </div>
                <p className="text-white">
                  {result.imported} {result.imported === 1 ? 'entrata importata' : 'entrate importate'} con successo
                </p>
              </div>

              {/* Categories Created */}
              {result.categoriesCreated.length > 0 && (
                <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3">
                  <p className="text-blue-400 text-sm font-medium mb-2">
                    Nuove categorie create ({result.categoriesCreated.length}):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {result.categoriesCreated.map((cat, i) => (
                      <span key={i} className="px-2 py-1 bg-blue-500/20 rounded text-xs text-blue-300">
                        📁 {cat}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-blue-300/70 mt-2">
                    Puoi modificare le icone nella gestione categorie
                  </p>
                </div>
              )}

              {/* Errors */}
              {result.errors.length > 0 && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3">
                  <p className="text-red-400 text-sm font-medium mb-2">
                    Errori ({result.errors.length}):
                  </p>
                  <ul className="text-xs text-red-300/80 space-y-1 max-h-32 overflow-y-auto">
                    {result.errors.map((err, i) => (
                      <li key={i}>• {err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Close Button */}
              <button
                onClick={handleClose}
                className="w-full px-4 py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-medium rounded-lg transition-colors"
              >
                Chiudi
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
