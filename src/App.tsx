import { useCallback, useEffect, useState } from 'react';
import {
  ClipboardCheck,
  FileText,
  Home,
  LogOut,
  Settings,
  Truck,
} from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { AuthScreen } from './components/AuthScreen.tsx';
import { HomeView } from './components/HomeView.tsx';
import { InspectionWizard } from './components/InspectionWizard.tsx';
import { ReportsListView } from './components/ReportsListView.tsx';
import { ReportDetailView } from './components/ReportDetailView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { apiRequest } from './lib/api.ts';
import type { DashboardData, ReportSummary, Vehicle } from './types.ts';

type ViewRoute =
  | { name: 'home' }
  | { name: 'inspect'; vehicle: Vehicle | null }
  | { name: 'reports' }
  | { name: 'report-detail'; reportId: number }
  | { name: 'settings' };

function AuthenticatedShell() {
  const { profile, logout, refreshProfile } = useAuth();
  const [route, setRoute] = useState<ViewRoute>({ name: 'home' });
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [loadingReports, setLoadingReports] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 4000);
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoadingDashboard(true);
    try {
      const data = await apiRequest<DashboardData>('/api/dashboard');
      setDashboard(data);
    } catch (err) {
      notify((err as Error).message || 'Impossible de charger les données de la flotte.');
    } finally {
      setLoadingDashboard(false);
    }
  }, [notify]);

  const loadReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const data = await apiRequest<ReportSummary[]>('/api/reports');
      setReports(data);
    } catch (err) {
      notify((err as Error).message || 'Impossible de charger la liste des rapports.');
    } finally {
      setLoadingReports(false);
    }
  }, [notify]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (route.name === 'reports') {
      loadReports();
    }
  }, [route.name, loadReports]);

  if (!profile) return null;

  const navItems = [
    { id: 'home' as const, label: 'Accueil', icon: Home },
    { id: 'inspect' as const, label: 'Ronde', icon: ClipboardCheck },
    { id: 'reports' as const, label: 'Rapports', icon: FileText },
    { id: 'settings' as const, label: 'Paramètres', icon: Settings },
  ];

  const activeNavId = route.name === 'report-detail' ? 'reports' : route.name;

  const navigateTab = (id: 'home' | 'inspect' | 'reports' | 'settings') => {
    if (id === 'inspect') {
      setRoute({ name: 'inspect', vehicle: null });
    } else if (id === 'home') {
      setRoute({ name: 'home' });
    } else if (id === 'reports') {
      setRoute({ name: 'reports' });
    } else {
      setRoute({ name: 'settings' });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-slate-200">
          <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Truck className="w-4 h-4" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            RondePL
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeNavId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-lg text-sm font-semibold flex items-center gap-3 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200">
          <div className="mb-3 px-2">
            <p className="text-sm font-semibold text-slate-900 truncate">{profile.displayName}</p>
            <p className="text-xs text-slate-500 truncate">
              {profile.isAdmin ? 'Gestionnaire' : 'Chauffeur'} · {profile.email}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full min-h-[40px] px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Se déconnecter</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Mobile compact top bar (52px) */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] px-4 bg-white/95 backdrop-blur-md border-b border-slate-200 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigateTab('home')}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-md bg-slate-900 text-white flex items-center justify-center">
              <Truck className="w-4 h-4" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">RondePL</span>
          </button>

          <button
            type="button"
            onClick={logout}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 hover:text-slate-900 cursor-pointer"
            aria-label="Se déconnecter"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </header>

        {/* Viewport content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-8 pb-24 lg:pb-10">
          {route.name === 'home' && (
            <HomeView
              profile={profile}
              dashboard={dashboard}
              loading={loadingDashboard}
              onStartInspection={(vehicle) => setRoute({ name: 'inspect', vehicle })}
              onOpenReport={(reportId) => setRoute({ name: 'report-detail', reportId })}
              onViewAllReports={() => navigateTab('reports')}
              onOpenSettings={() => navigateTab('settings')}
            />
          )}

          {route.name === 'inspect' &&
            (route.vehicle ? (
              <InspectionWizard
                vehicle={route.vehicle}
                onCancel={() => navigateTab('home')}
                onCompleted={async (reportId) => {
                  notify('Ronde enregistrée avec succès.');
                  await loadDashboard();
                  setRoute({ name: 'report-detail', reportId });
                }}
              />
            ) : (
              <div className="max-w-3xl mx-auto space-y-5">
                <div>
                  <p className="text-sm text-slate-500">Nouvelle ronde avant départ</p>
                  <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                    Sélectionnez un véhicule
                  </h1>
                </div>

                {!dashboard || dashboard.vehicles.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
                    <p className="text-sm font-semibold text-slate-900">
                      Aucun véhicule actif disponible.
                    </p>
                    {profile.isAdmin && (
                      <button
                        type="button"
                        onClick={() => navigateTab('settings')}
                        className="mt-4 min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg cursor-pointer"
                      >
                        Ajouter un véhicule dans Paramètres
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
                    {dashboard.vehicles.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setRoute({ name: 'inspect', vehicle: v })}
                        className="w-full p-4 sm:px-5 text-left hover:bg-slate-50 transition-colors flex items-center justify-between gap-4 cursor-pointer"
                      >
                        <div>
                          <div className="flex items-center gap-2 text-sm">
                            <span className="font-mono-tabular font-bold text-slate-900">
                              {v.plate}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="font-semibold text-slate-800">{v.name}</span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {v.vehicleType}
                            {v.brand ? ` · ${v.brand}` : ''}
                          </p>
                        </div>
                        <span className="text-sm font-semibold text-blue-700 whitespace-nowrap">
                          Choisir
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

          {route.name === 'reports' && (
            <ReportsListView
              profile={profile}
              reports={reports}
              loading={loadingReports}
              onOpenReport={(reportId) => setRoute({ name: 'report-detail', reportId })}
              onStartNewRound={() => navigateTab('inspect')}
            />
          )}

          {route.name === 'report-detail' && (
            <ReportDetailView
              reportId={route.reportId}
              profile={profile}
              onBack={() => navigateTab('reports')}
              onUpdated={async () => {
                await Promise.all([loadDashboard(), loadReports()]);
              }}
              onDeleted={async () => {
                await Promise.all([loadDashboard(), loadReports()]);
                navigateTab('reports');
              }}
              onNotify={notify}
            />
          )}

          {route.name === 'settings' && (
            <SettingsView
              profile={profile}
              onProfileUpdated={refreshProfile}
              onFleetUpdated={loadDashboard}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation (56px) */}
      <nav
        aria-label="Navigation principale"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeNavId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active ? 'text-blue-700' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Subtle feedback toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-18 lg:bottom-6 right-4 left-4 sm:left-auto sm:max-w-sm z-50 px-4 py-3 rounded-lg bg-slate-900 text-white text-sm font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

function AppGate() {
  const { firebaseUser, profile, loading, authError, logout } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center">
          <Truck className="w-5 h-5" />
        </div>
        <p className="text-sm font-medium text-slate-600">Chargement de RondePL…</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return <AuthScreen />;
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center space-y-4">
          <p className="text-base font-bold text-slate-900">Synchronisation du compte impossible</p>
          <p className="text-sm text-slate-600">
            {authError || 'Une erreur temporaire est survenue lors de l’accès à la base de données.'}
          </p>
          <button
            type="button"
            onClick={logout}
            className="min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Se reconnecter
          </button>
        </div>
      </div>
    );
  }

  return <AuthenticatedShell />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppGate />
    </AuthProvider>
  );
}
