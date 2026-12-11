import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Search,
  XOctagon,
} from 'lucide-react';
import { isTrailerType } from '../lib/control-points.ts';
import { outcomeShortLabel } from '../lib/inspection.ts';
import type { ReportSummary, UserProfile } from '../types.ts';

interface ReportsListViewProps {
  profile: UserProfile;
  reports: ReportSummary[];
  loading: boolean;
  onOpenReport: (reportId: number) => void;
  onStartNewRound: () => void;
}

function formatDateTimeFr(iso: string) {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function ReportsListView({
  profile,
  reports,
  loading,
  onOpenReport,
  onStartNewRound,
}: ReportsListViewProps) {
  const [search, setSearch] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | 'conforme' | 'anomalie_mineure' | 'non_conforme'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'trucks' | 'trailers'>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (outcomeFilter !== 'all' && r.outcome !== outcomeFilter) return false;
      if (categoryFilter === 'trucks' && isTrailerType(r.vehicleTypeSnapshot)) return false;
      if (categoryFilter === 'trailers' && !isTrailerType(r.vehicleTypeSnapshot)) return false;
      if (!q) return true;
      return (
        r.vehiclePlateSnapshot.toLowerCase().includes(q) ||
        r.vehicleNameSnapshot.toLowerCase().includes(q) ||
        r.driverNameSnapshot.toLowerCase().includes(q) ||
        String(r.id).includes(q)
      );
    });
  }, [reports, search, outcomeFilter, categoryFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">
            {profile.isAdmin
              ? 'Vue gestionnaire · Toutes les rondes de la flotte'
              : 'Vue chauffeur · Uniquement vos rondes enregistrées'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            Rapports de ronde
          </h1>
        </div>

        <button
          type="button"
          onClick={onStartNewRound}
          className="min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          Nouvelle ronde
        </button>
      </div>

      {/* Filters bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par immatriculation, véhicule, chauffeur ou n°…"
              className="w-full min-h-[44px] pl-10 pr-4 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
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
                onClick={() => setCategoryFilter(tab.id)}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto w-fit max-w-full">
          {(
            [
              { id: 'all', label: 'Tous les statuts' },
              { id: 'conforme', label: 'Conformes' },
              { id: 'anomalie_mineure', label: 'Anomalies mineures' },
              { id: 'non_conforme', label: 'Immobilisations' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setOutcomeFilter(tab.id)}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                outcomeFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Reports list / table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4].map((k) => (
              <div key={k} className="h-14 bg-slate-100 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-14 px-6 text-center">
            <ClipboardList className="w-9 h-9 text-slate-400 mx-auto mb-3" />
            <p className="text-base font-semibold text-slate-900">Aucun rapport correspondant</p>
            <p className="text-sm text-slate-500 mt-1">
              {reports.length === 0
                ? 'Les rondes d’inspection terminées apparaîtront ici avec leur export PDF.'
                : 'Modifiez vos filtres ou votre recherche pour afficher les autres rapports.'}
            </p>
            {reports.length === 0 && (
              <button
                type="button"
                onClick={onStartNewRound}
                className="mt-5 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                Effectuer une première ronde
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                    <th className="py-3 px-4">Date & heure</th>
                    <th className="py-3 px-4">Véhicule</th>
                    <th className="py-3 px-4">Chauffeur</th>
                    <th className="py-3 px-4">Verdict</th>
                    <th className="py-3 px-4 text-right">Points</th>
                    <th className="py-3 px-4 text-right">Kilométrage</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((report) => {
                    const isCritical = report.outcome === 'non_conforme';
                    const isMinor = report.outcome === 'anomalie_mineure';

                    return (
                      <tr
                        key={report.id}
                        onClick={() => onOpenReport(report.id)}
                        className="hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                          {formatDateTimeFr(report.createdAt)}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900 flex items-center gap-2">
                            <span className="font-mono-tabular">{report.vehiclePlateSnapshot}</span>
                            <span className="text-slate-300 font-normal">·</span>
                            <span>{report.vehicleNameSnapshot}</span>
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {report.vehicleTypeSnapshot}
                            {report.coupledPlate ? ` · Attelé : ${report.coupledPlate}` : ''}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700">{report.driverNameSnapshot}</td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
                              isCritical
                                ? 'text-red-700'
                                : isMinor
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {isCritical ? (
                              <XOctagon className="w-4 h-4 shrink-0" />
                            ) : isMinor ? (
                              <AlertTriangle className="w-4 h-4 shrink-0" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                            )}
                            {outcomeShortLabel(report.outcome)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                          {report.okCount}/{report.totalPoints} OK
                          {(report.photoCount ?? 0) > 0 && (
                            <span className="ml-2 inline-flex items-center gap-1 text-slate-500">
                              <Camera className="w-3.5 h-3.5" />
                              {report.photoCount}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                          {report.odometer !== null
                            ? `${report.odometer.toLocaleString('fr-FR')} km`
                            : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
                            Ouvrir
                            <ChevronRight className="w-4 h-4" />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile tap list */}
            <div className="md:hidden divide-y divide-slate-100">
              {filtered.map((report) => {
                const isCritical = report.outcome === 'non_conforme';
                const isMinor = report.outcome === 'anomalie_mineure';

                return (
                  <button
                    key={report.id}
                    type="button"
                    onClick={() => onOpenReport(report.id)}
                    className="w-full p-4 text-left hover:bg-slate-50 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-mono-tabular font-bold text-slate-900">
                          {report.vehiclePlateSnapshot}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="font-medium text-slate-700 truncate">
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
                            <XOctagon className="w-3.5 h-3.5" />
                          ) : isMinor ? (
                            <AlertTriangle className="w-3.5 h-3.5" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          {outcomeShortLabel(report.outcome)}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-500 font-mono-tabular">
                          {formatDateTimeFr(report.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {report.driverNameSnapshot} · {report.vehicleTypeSnapshot}
                        {(report.photoCount ?? 0) > 0 ? ` · ${report.photoCount} photo(s)` : ''}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
