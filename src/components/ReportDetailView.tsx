import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  MinusCircle,
  Pencil,
  Share2,
  Trash2,
  X,
  XOctagon,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { itemStatusLabel, outcomeLabel } from '../lib/inspection.ts';
import { downloadReportPdf, shareReportPdf } from '../lib/report-pdf.ts';
import { InspectionWizard } from './InspectionWizard.tsx';
import type { ReportDetail, ReportItemDetail, UserProfile } from '../types.ts';

interface ReportDetailViewProps {
  reportId: number;
  profile: UserProfile;
  onBack: () => void;
  onUpdated: () => Promise<void>;
  onDeleted: () => void;
  onNotify: (message: string) => void;
}

function formatFullDateFr(iso: string) {
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export function ReportDetailView({
  reportId,
  profile,
  onBack,
  onUpdated,
  onDeleted,
  onNotify,
}: ReportDetailViewProps) {
  const [report, setReport] = useState<ReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<ReportDetail>(`/api/reports/${reportId}`);
      setReport(data);
    } catch (err) {
      setError((err as Error).message || 'Impossible de charger ce rapport.');
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const groupedItems = useMemo(() => {
    if (!report) return [];
    const groups: Array<{ category: string; items: ReportItemDetail[] }> = [];
    for (const item of report.items) {
      let group = groups.find((g) => g.category === item.category);
      if (!group) {
        group = { category: item.category, items: [] };
        groups.push(group);
      }
      group.items.push(item);
    }
    return groups;
  }, [report]);

  const handleDownloadPdf = () => {
    if (!report) return;
    setExporting(true);
    try {
      const name = downloadReportPdf(report);
      onNotify(`PDF téléchargé : ${name}`);
    } catch {
      onNotify('Erreur lors de la génération du PDF.');
    } finally {
      setExporting(false);
    }
  };

  const handleSharePdf = async () => {
    if (!report) return;
    setExporting(true);
    try {
      const mode = await shareReportPdf(report);
      onNotify(
        mode === 'shared'
          ? 'Rapport PDF partagé avec succès.'
          : 'PDF complet téléchargé — vous pouvez le joindre à votre e-mail.',
      );
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        onNotify('Impossible de partager le PDF.');
      }
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    if (!report) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/reports/${report.id}`, { method: 'DELETE' });
      setConfirmDeleteOpen(false);
      onNotify(`Rapport #${report.id} et ses photos supprimés.`);
      onDeleted();
    } catch (err) {
      setError((err as Error).message || 'Suppression refusée.');
      setConfirmDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="h-12 w-48 bg-slate-200 rounded-lg animate-pulse" />
        <div className="h-44 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="max-w-4xl mx-auto bg-white border border-slate-200 rounded-xl p-8 text-center">
        <p className="text-base font-semibold text-slate-900">
          {error || 'Rapport introuvable.'}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
        >
          Retour aux rapports
        </button>
      </div>
    );
  }

  if (isEditing) {
    return (
      <InspectionWizard
        editingReport={report}
        onCancel={() => setIsEditing(false)}
        onCompleted={async () => {
          setIsEditing(false);
          await Promise.all([loadReport(), onUpdated()]);
          onNotify(`Rapport #${report.id} mis à jour.`);
        }}
      />
    );
  }

  const canEdit = profile.isAdmin || report.createdBy === profile.uid;
  const isCritical = report.outcome === 'non_conforme';
  const isMinor = report.outcome === 'anomalie_mineure';

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20 lg:pb-8">
      {/* Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
            aria-label="Retour"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <p className="text-xs text-slate-500">
              Tour de parc · Rapport <span className="font-mono-tabular">#{report.id}</span> ·{' '}
              {formatFullDateFr(report.createdAt)}
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2 flex-wrap">
              <span className="font-mono-tabular">{report.vehiclePlateSnapshot}</span>
              <span className="text-slate-300 font-normal">·</span>
              <span>{report.vehicleNameSnapshot}</span>
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exporting}
            onClick={handleDownloadPdf}
            className="min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Télécharger PDF</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={handleSharePdf}
            className="min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-lg flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>Envoyer PDF</span>
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="min-h-[44px] px-3.5 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
              <span>Modifier</span>
            </button>
          )}

          {profile.isAdmin && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="min-h-[44px] px-3.5 py-2 text-sm font-semibold text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              title="Suppression réservée au gestionnaire"
            >
              <Trash2 className="w-4 h-4" />
              <span>Supprimer</span>
            </button>
          )}
        </div>
      </div>

      {/* Verdict & Vehicle Summary */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div
          className={`px-5 py-4 flex items-center justify-between gap-3 flex-wrap ${
            isCritical
              ? 'bg-red-700 text-white'
              : isMinor
                ? 'bg-amber-600 text-white'
                : 'bg-emerald-700 text-white'
          }`}
        >
          <div className="flex items-center gap-2.5 font-bold text-sm sm:text-base">
            {isCritical ? (
              <XOctagon className="w-5 h-5 shrink-0" />
            ) : isMinor ? (
              <AlertTriangle className="w-5 h-5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            )}
            <span>{outcomeLabel(report.outcome)}</span>
          </div>
          <div className="text-xs sm:text-sm font-mono-tabular text-white/90">
            {report.okCount} OK · {report.minorCount} mineure(s) · {report.criticalCount} critique(s)
          </div>
        </div>

        <div className="p-5 sm:p-6 grid grid-cols-2 sm:grid-cols-4 gap-5">
          <div>
            <p className="text-xs text-slate-500">Type de véhicule</p>
            <p className="text-sm font-semibold text-slate-900 mt-1">
              {report.vehicleTypeSnapshot}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Chauffeur</p>
            <p className="text-sm font-semibold text-slate-900 mt-1">
              {report.driverNameSnapshot}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Kilométrage</p>
            <p className="text-sm font-semibold text-slate-900 font-mono-tabular mt-1">
              {report.odometer !== null
                ? `${report.odometer.toLocaleString('fr-FR')} km`
                : 'Non applicable'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Attelage associé</p>
            <p className="text-sm font-semibold text-slate-900 font-mono-tabular mt-1">
              {report.coupledPlate || 'Aucun'}
            </p>
          </div>
        </div>

        {report.generalNotes && (
          <div className="px-5 sm:px-6 pb-5 pt-3 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 mb-1">Observations générales</p>
            <p className="text-sm text-slate-800 whitespace-pre-wrap">{report.generalNotes}</p>
          </div>
        )}
      </section>

      {/* Complete Checked Points List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            Tous les points contrôlés ({report.items.length})
          </h2>
          <p className="text-xs text-slate-500">Inclus intégralement dans le PDF</p>
        </div>

        {groupedItems.map((group) => (
          <div
            key={group.category}
            className="bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-800">{group.category}</h3>
            </div>

            <div className="divide-y divide-slate-100">
              {group.items.map((item) => {
                const stColor =
                  item.status === 'critical'
                    ? 'text-red-700'
                    : item.status === 'minor'
                      ? 'text-amber-700'
                      : item.status === 'ok'
                        ? 'text-emerald-700'
                        : 'text-slate-500';

                return (
                  <div key={item.id} className="p-4 sm:px-5 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <p className="text-sm font-medium text-slate-900">
                        <span className="font-mono-tabular text-slate-400 mr-2">
                          {item.sortOrder + 1}.
                        </span>
                        {item.label}
                      </p>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${stColor}`}
                      >
                        {item.status === 'critical' ? (
                          <XOctagon className="w-4 h-4" />
                        ) : item.status === 'minor' ? (
                          <AlertTriangle className="w-4 h-4" />
                        ) : item.status === 'ok' ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <MinusCircle className="w-4 h-4" />
                        )}
                        {itemStatusLabel(item.status)}
                      </span>
                    </div>

                    {item.note && (
                      <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3">
                        {item.note}
                      </p>
                    )}

                    {item.photos.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                        {item.photos.map((photo) => (
                          <button
                            key={photo.id}
                            type="button"
                            onClick={() => setLightboxSrc(photo.dataBase64)}
                            className="rounded-lg overflow-hidden border border-slate-200 bg-slate-100 aspect-[4/3] hover:opacity-90 transition-opacity cursor-pointer"
                          >
                            <img
                              src={photo.dataBase64}
                              alt={`Photo anomalie — ${item.label}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </section>

      {/* Delete Confirmation Modal (Admin only) */}
      {confirmDeleteOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Supprimer ce rapport ?</h3>
            <p className="text-sm text-slate-600">
              Le rapport <span className="font-mono-tabular font-semibold">#{report.id}</span> ({report.vehiclePlateSnapshot}) ainsi que toutes les photos d’anomalies associées seront définitivement supprimés.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteOpen(false)}
                className="min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {deleting ? 'Suppression…' : 'Confirmer la suppression'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Lightbox */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4"
          onClick={() => setLightboxSrc(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            className="absolute top-4 right-4 min-w-[44px] min-h-[44px] rounded-lg bg-white/10 text-white hover:bg-white/20 flex items-center justify-center cursor-pointer"
            aria-label="Fermer l’image"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxSrc}
            alt="Photo anomalie agrandie"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[88vh] rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
