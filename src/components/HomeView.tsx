import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Search,
  Truck,
  XOctagon,
} from 'lucide-react';
import { isTrailerType } from '../lib/control-points.ts';
import { outcomeShortLabel } from '../lib/inspection.ts';
import type { DashboardData, UserProfile, Vehicle } from '../types.ts';

interface HomeViewProps {
  profile: UserProfile;
  dashboard: DashboardData | null;
  loading: boolean;
  onStartInspection: (vehicle: Vehicle) => void;
  onOpenReport: (reportId: number) => void;
  onViewAllReports: () => void;
  onOpenSettings: () => void;
}

function formatShortDate(iso: string) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function HomeView({
  profile,
  dashboard,
  loading,
  onStartInspection,
  onOpenReport,
  onViewAllReports,
  onOpenSettings,
}: HomeViewProps) {
  const [vehicleFilter, setVehicleFilter] = useState<'all' | 'trucks' | 'trailers'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredVehicles = useMemo(() => {
    const list = dashboard?.vehicles || [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((v) => {
      if (vehicleFilter === 'trucks' && isTrailerType(v.vehicleType)) return false;
      if (vehicleFilter === 'trailers' && !isTrailerType(v.vehicleType)) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.plate.toLowerCase().includes(q) ||
        v.brand.toLowerCase().includes(q) ||
        v.vehicleType.toLowerCase().includes(q)
      );
    });
  }, [dashboard, vehicleFilter, searchQuery]);

  const stats = dashboard?.stats;

  return (
    <div className="space-y-8">
      {/* Greeting & Driver Context */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            {profile.isAdmin ? 'Gestionnaire de flotte · Chauffeur' : 'Chauffeur'}
            {profile.depot ? ` · ${profile.depot}` : ''}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            Bonjour, {profile.displayName}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onViewAllReports}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Tous les rapports
          </button>
        </div>
      </div>

      {/* 4-column KPI strip */}
      <section aria-label="Indicateurs de rondes" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Rondes enregistrées</p>
          {loading ? (
            <div className="h-8 w-16 bg-slate-100 rounded mt-2 animate-pulse" />
          ) : (
            <p className="text-3xl font-bold text-slate-900 font-mono-tabular mt-1.5">
              {stats?.total ?? 0}
            </p>
          )}
          <p className="text-xs text-slate-500 mt-1">
            {stats?.todayCount ?? 0} aujourd’hui
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Conformes</p>
          {loading ? (
            <div className="h-8 w-16 bg-slate-100 rounded mt-2 animate-pulse" />
          ) : (
            <p className="text-3xl font-bold text-emerald-700 font-mono-tabular mt-1.5">
              {stats?.conforme ?? 0}
            </p>
          )}
          <p className="text-xs text-slate-500 mt-1">Départ autorisé</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Anomalies relevées</p>
          {loading ? (
            <div className="h-8 w-16 bg-slate-100 rounded mt-2 animate-pulse" />
          ) : (
            <p className="text-3xl font-bold text-amber-700 font-mono-tabular mt-1.5">
              {stats?.anomalies ?? 0}
            </p>
          )}
          <p className="text-xs text-slate-500 mt-1">
            {stats?.critical ?? 0} critique{(stats?.critical ?? 0) > 1 ? 's' : ''}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Taux de conformité</p>
          {loading ? (
            <div className="h-8 w-16 bg-slate-100 rounded mt-2 animate-pulse" />
          ) : (
            <p className="text-3xl font-bold text-slate-900 font-mono-tabular mt-1.5">
              {stats?.complianceRate ?? 100}%
            </p>
          )}
          <p className="text-xs text-slate-500 mt-1">
            {profile.isAdmin ? 'Ensemble de la flotte' : 'Vos rondes'}
          </p>
        </div>
      </section>

      {/* Main 2-column content: Vehicle selector + Latest rounds */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Choix du véhicule */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Démarrer une ronde</h2>
              <p className="text-sm text-slate-500">
                Sélectionnez un poids lourd ou une remorque pour ouvrir la grille adaptée.
              </p>
            </div>
            {profile.isAdmin && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
              >
                Gérer la flotte
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 mb-5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher une immatriculation, un nom…"
                className="w-full min-h-[44px] pl-10 pr-4 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
              {(
                [
                  { id: 'all', label: 'Tous' },
                  { id: 'trucks', label: 'Poids lourds' },
                  { id: 'trailers', label: 'Remorques' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setVehicleFilter(tab.id)}
                  className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    vehicleFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((k) => (
                <div key={k} className="h-[72px] rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : filteredVehicles.length === 0 ? (
            <div className="py-10 px-4 text-center border border-dashed border-slate-200 rounded-xl">
              <Truck className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-900">Aucun véhicule trouvé</p>
              <p className="text-xs text-slate-500 mt-1">
                {searchQuery
                  ? 'Essayez une autre immatriculation ou réinitialisez le filtre.'
                  : 'Ajoutez vos tracteurs, porteurs et remorques dans les paramètres.'}
              </p>
              {profile.isAdmin && !searchQuery && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="mt-4 min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  Ajouter un véhicule
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {filteredVehicles.map((vehicle) => (
                <div
                  key={vehicle.id}
                  className="p-4 bg-white hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-mono-tabular text-sm font-bold text-slate-900 tracking-wide">
                        {vehicle.plate}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-sm font-semibold text-slate-800 truncate">
                        {vehicle.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                      <span>{vehicle.vehicleType}</span>
                      {vehicle.brand && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{vehicle.brand}</span>
                        </>
                      )}
                      {vehicle.lastOdometer !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">
                            {vehicle.lastOdometer.toLocaleString('fr-FR')} km
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartInspection(vehicle)}
                    className="min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Démarrer</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Dernières rondes */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Dernières rondes</h2>
              <p className="text-sm text-slate-500">
                {profile.isAdmin ? 'Historique récent de la flotte' : 'Vos derniers contrôles'}
              </p>
            </div>
            <button
              type="button"
              onClick={onViewAllReports}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Voir tout
            </button>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((k) => (
                <div key={k} className="h-[68px] rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : !stats || stats.recentReports.length === 0 ? (
            <div className="py-10 px-4 text-center border border-dashed border-slate-200 rounded-xl">
              <ClipboardCheck className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-900">Aucune ronde enregistrée</p>
              <p className="text-xs text-slate-500 mt-1">
                Choisissez un véhicule à gauche pour réaliser votre premier contrôle avant départ.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {stats.recentReports.map((report) => {
                const isCritical = report.outcome === 'non_conforme';
                const isMinor = report.outcome === 'anomalie_mineure';

                return (
                  <button
                    key={report.id}
                    type="button"
                    onClick={() => onOpenReport(report.id)}
                    className="w-full py-3.5 text-left hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-mono-tabular font-bold text-slate-900">
                          {report.vehiclePlateSnapshot}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-slate-700 font-medium truncate">
                          {report.vehicleNameSnapshot}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs mt-1 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            isCritical
                              ? 'text-red-700'
                              : isMinor
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {isCritical ? (
                            <XOctagon className="w-3.5 h-3.5 shrink-0" />
                          ) : isMinor ? (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          )}
                          {outcomeShortLabel(report.outcome)}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-slate-500">{report.driverNameSnapshot}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-slate-500 font-mono-tabular">
                          {formatShortDate(report.createdAt)}
                        </span>
                        {(report.photoCount ?? 0) > 0 && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-slate-600 font-mono-tabular">
                              <Camera className="w-3 h-3" />
                              {report.photoCount}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
