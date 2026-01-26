import React from 'react';
import {
  TrendingUp,
  PieChart,
  Wallet,
  CreditCard,
  Building2,
  Shield,
  Smartphone,
  BarChart3,
  ArrowRight,
  CheckCircle,
  Lock,
  RefreshCw,
  FileText,
  Eye,
  EyeOff,
  Clock,
} from 'lucide-react';

interface LandingPageProps {
  onGoToLogin: () => void;
  onGoToRegister: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onGoToLogin, onGoToRegister }) => {
  const features = [
    {
      icon: <BarChart3 className="w-6 h-6" />,
      title: 'Dashboard Completa',
      description: 'Visualizza il tuo patrimonio netto, l\'andamento nel tempo e la ripartizione degli asset in un\'unica schermata.',
    },
    {
      icon: <Wallet className="w-6 h-6" />,
      title: 'Gestione Entrate e Uscite',
      description: 'Traccia ogni transazione con categorie personalizzabili, allegati e grafici dettagliati per capire dove vanno i tuoi soldi.',
    },
    {
      icon: <Building2 className="w-6 h-6" />,
      title: 'Conti Bancari',
      description: 'Gestisci tutti i tuoi conti correnti, effettua trasferimenti virtuali e monitora il saldo con alert personalizzati.',
    },
    {
      icon: <CreditCard className="w-6 h-6" />,
      title: 'Gestione Prestiti',
      description: 'Piano di ammortamento completo, calcolo interessi, simulazione estinzione anticipata e tracciamento rate.',
    },
    {
      icon: <TrendingUp className="w-6 h-6" />,
      title: 'Asset Alternativi',
      description: 'Tieni traccia di orologi, oro fisico, immobili e altri investimenti alternativi con calcolo performance.',
    },
    {
      icon: <PieChart className="w-6 h-6" />,
      title: 'Grafici e Report',
      description: 'Analizza le tue finanze con grafici interattivi: trend spese, confronti mensili, heatmap e molto altro.',
    },
  ];

  const securityFeatures = [
    {
      icon: <Lock className="w-5 h-5" />,
      title: 'Crittografia Dati',
      description: 'I tuoi dati finanziari sono protetti con crittografia avanzata.',
    },
    {
      icon: <Clock className="w-5 h-5" />,
      title: 'Logout Automatico',
      description: 'Sessione chiusa automaticamente dopo 20 minuti di inattività.',
    },
    {
      icon: <RefreshCw className="w-5 h-5" />,
      title: 'Backup Automatici',
      description: 'I tuoi dati sono salvati in cloud e sempre recuperabili.',
    },
    {
      icon: <FileText className="w-5 h-5" />,
      title: 'GDPR Compliant',
      description: 'Esporta o cancella i tuoi dati in qualsiasi momento.',
    },
  ];

  const categories = [
    'Netflix', 'Spotify', 'Amazon', 'Benzina', 'Cibo', 'Viaggi',
    'Stipendio', 'Dividendi', 'Cashback', 'Affitto', 'Bollette', 'Abbonamenti'
  ];

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-[#0a0a0a]/80 backdrop-blur-lg border-b border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-black" />
              </div>
              <span className="text-xl font-bold">
                MyFinance <span className="text-emerald-500">Tracker</span>
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={onGoToLogin}
                className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-white transition-colors"
              >
                Accedi
              </button>
              <button
                onClick={onGoToRegister}
                className="px-4 py-2 text-sm font-medium bg-emerald-500 hover:bg-emerald-400 text-black rounded-lg transition-colors"
              >
                Registrati Gratis
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-4xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/30 rounded-full text-emerald-400 text-sm mb-6">
              <Shield className="w-4 h-4" />
              <span>Sicuro, privato e completamente gratuito</span>
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold mb-6 leading-tight">
              Tutte le tue finanze in{' '}
              <span className="text-emerald-500">un'unica app</span>
            </h1>
            <p className="text-lg sm:text-xl text-gray-400 mb-8 max-w-2xl mx-auto">
              Monitora il tuo patrimonio, traccia entrate e uscite, gestisci prestiti e asset alternativi.
              Prendi il controllo delle tue finanze personali.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={onGoToRegister}
                className="px-8 py-4 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                Inizia Gratis
                <ArrowRight className="w-5 h-5" />
              </button>
              <button
                onClick={onGoToLogin}
                className="px-8 py-4 bg-white/5 hover:bg-white/10 border border-gray-700 text-white font-semibold rounded-xl transition-colors"
              >
                Ho già un account
              </button>
            </div>
          </div>

          {/* Dashboard Preview */}
          <div className="mt-16 relative">
            <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-transparent to-transparent z-10 pointer-events-none" />
            <div className="bg-[#111] border border-gray-800 rounded-2xl p-6 shadow-2xl">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Net Worth Card */}
                <div className="lg:col-span-2 bg-[#0a0a0a] rounded-xl p-6 border border-gray-800">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-gray-400 text-sm">Patrimonio Netto</h3>
                    <span className="text-emerald-500 text-sm flex items-center gap-1">
                      <TrendingUp className="w-4 h-4" />
                      +12.5%
                    </span>
                  </div>
                  <p className="text-3xl font-bold text-white mb-6">€ 47.850,00</p>
                  <div className="h-32 flex items-end gap-2">
                    {[40, 45, 42, 50, 48, 55, 52, 60, 58, 65, 70, 75].map((h, i) => (
                      <div
                        key={i}
                        className="flex-1 bg-emerald-500/20 rounded-t"
                        style={{ height: `${h}%` }}
                      >
                        <div
                          className="w-full bg-emerald-500 rounded-t"
                          style={{ height: '40%' }}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Quick Stats */}
                <div className="space-y-4">
                  <div className="bg-[#0a0a0a] rounded-xl p-4 border border-gray-800">
                    <p className="text-gray-400 text-sm mb-1">Entrate Mese</p>
                    <p className="text-xl font-bold text-emerald-500">+ € 2.450,00</p>
                  </div>
                  <div className="bg-[#0a0a0a] rounded-xl p-4 border border-gray-800">
                    <p className="text-gray-400 text-sm mb-1">Uscite Mese</p>
                    <p className="text-xl font-bold text-red-400">- € 1.230,00</p>
                  </div>
                  <div className="bg-[#0a0a0a] rounded-xl p-4 border border-gray-800">
                    <p className="text-gray-400 text-sm mb-1">Risparmio</p>
                    <p className="text-xl font-bold text-white">€ 1.220,00</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-[#080808]">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Tutto ciò che ti serve per gestire le tue{' '}
              <span className="text-emerald-500">finanze</span>
            </h2>
            <p className="text-gray-400 max-w-2xl mx-auto">
              Un'applicazione completa per avere sempre sotto controllo la tua situazione finanziaria
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <div
                key={index}
                className="bg-[#111] border border-gray-800 rounded-xl p-6 hover:border-emerald-500/50 transition-colors group"
              >
                <div className="w-12 h-12 bg-emerald-500/10 rounded-xl flex items-center justify-center text-emerald-500 mb-4 group-hover:bg-emerald-500 group-hover:text-black transition-colors">
                  {feature.icon}
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">{feature.title}</h3>
                <p className="text-gray-400 text-sm">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              <span className="text-emerald-500">50+ categorie</span> predefinite
            </h2>
            <p className="text-gray-400 max-w-2xl mx-auto">
              Categorie per ogni tipo di spesa ed entrata, personalizzabili secondo le tue esigenze
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            {categories.map((category, index) => (
              <span
                key={index}
                className="px-4 py-2 bg-[#111] border border-gray-800 rounded-full text-sm text-gray-300"
              >
                {category}
              </span>
            ))}
            <span className="px-4 py-2 bg-emerald-500/10 border border-emerald-500/30 rounded-full text-sm text-emerald-400">
              + altre 40 categorie
            </span>
          </div>
        </div>
      </section>

      {/* Privacy Features */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-[#080808]">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/30 rounded-full text-emerald-400 text-sm mb-4">
                <Shield className="w-4 h-4" />
                Privacy & Sicurezza
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold mb-4">
                I tuoi dati sono al{' '}
                <span className="text-emerald-500">sicuro</span>
              </h2>
              <p className="text-gray-400 mb-8">
                La sicurezza dei tuoi dati finanziari è la nostra priorità. Utilizziamo le migliori pratiche di sicurezza per proteggere le tue informazioni.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {securityFeatures.map((feature, index) => (
                  <div key={index} className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-emerald-500/10 rounded-lg flex items-center justify-center text-emerald-500 flex-shrink-0">
                      {feature.icon}
                    </div>
                    <div>
                      <h4 className="font-medium text-white text-sm">{feature.title}</h4>
                      <p className="text-gray-500 text-xs">{feature.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#111] border border-gray-800 rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-emerald-500 rounded-full flex items-center justify-center">
                  <Eye className="w-5 h-5 text-black" />
                </div>
                <div>
                  <p className="font-medium text-white">Modalità Privacy</p>
                  <p className="text-sm text-gray-500">Nascondi i valori sensibili</p>
                </div>
                <div className="ml-auto w-12 h-6 bg-emerald-500 rounded-full relative">
                  <div className="absolute right-1 top-1 w-4 h-4 bg-black rounded-full" />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-[#0a0a0a] rounded-lg border border-gray-800">
                  <div className="flex items-center gap-3">
                    <span className="text-xl">🏦</span>
                    <span className="text-white">Conto Principale</span>
                  </div>
                  <span className="text-gray-500">€ ••••••</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-[#0a0a0a] rounded-lg border border-gray-800">
                  <div className="flex items-center gap-3">
                    <span className="text-xl">💳</span>
                    <span className="text-white">Carta Credito</span>
                  </div>
                  <span className="text-gray-500">€ ••••••</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-[#0a0a0a] rounded-lg border border-gray-800">
                  <div className="flex items-center gap-3">
                    <span className="text-xl">📈</span>
                    <span className="text-white">Investimenti</span>
                  </div>
                  <span className="text-gray-500">€ ••••••</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Responsive Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/30 rounded-full text-emerald-400 text-sm mb-4">
            <Smartphone className="w-4 h-4" />
            Responsive Design
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold mb-4">
            Accedi da{' '}
            <span className="text-emerald-500">qualsiasi dispositivo</span>
          </h2>
          <p className="text-gray-400 max-w-2xl mx-auto mb-8">
            Design ottimizzato per desktop, tablet e smartphone. Le tue finanze sempre a portata di mano.
          </p>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-gradient-to-br from-emerald-500/20 to-emerald-500/5 border border-emerald-500/30 rounded-2xl p-8 sm:p-12 text-center">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Pronto a prendere il controllo delle tue finanze?
            </h2>
            <p className="text-gray-400 mb-8 max-w-xl mx-auto">
              Inizia oggi stesso a tracciare le tue entrate, uscite e investimenti. È completamente gratuito.
            </p>
            <button
              onClick={onGoToRegister}
              className="px-8 py-4 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-xl transition-colors inline-flex items-center gap-2"
            >
              Crea il tuo account gratuito
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 sm:px-6 lg:px-8 border-t border-gray-800">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-emerald-500 rounded flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-black" />
            </div>
            <span className="font-semibold">
              MyFinance <span className="text-emerald-500">Tracker</span>
            </span>
          </div>
          <p className="text-gray-500 text-sm">
            Gestisci le tue finanze in modo semplice e sicuro
          </p>
        </div>
      </footer>
    </div>
  );
};
