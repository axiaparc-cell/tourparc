import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  ImagePlus,
  MinusCircle,
  Send,
  Trash2,
  XOctagon,
} from 'lucide-react';
import { controlPointsFor, isTrailerType } from '../lib/control-points.ts';
import {
  computeInspectionSummary,
  itemStatusLabel,
  outcomeLabel,
  type ItemStatus,
} from '../lib/inspection.ts';
import { compressImageFile } from '../lib/image-compress.ts';
import { apiRequest } from '../lib/api.ts';
import type { ReportDetail, Vehicle } from '../types.ts';

interface DraftPhoto {
  id: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  dataBase64: string;
  caption: string;
}

interface DraftPointState {
  status: ItemStatus | null;
  note: string;
  photos: DraftPhoto[];
}

interface InspectionWizardProps {
  vehicle?: Vehicle;
  editingReport?: ReportDetail;
  onCancel: () => void;
  onCompleted: (reportId: number) => void;
}

export function InspectionWizard({
  vehicle,
  editingReport,
  onCancel,
  onCompleted,
}: InspectionWizardProps) {
  const isEditing = Boolean(editingReport);
  const vehicleMeta = editingReport
    ? {
        id: editingReport.vehicleId,
        name: editingReport.vehicleNameSnapshot,
        plate: editingReport.vehiclePlateSnapshot,
        vehicleType: editingReport.vehicleTypeSnapshot,
        lastOdometer: editingReport.odometer,
      }
    : {
        id: vehicle!.id,
        name: vehicle!.name,
        plate: vehicle!.plate,
        vehicleType: vehicle!.vehicleType,
        lastOdometer: vehicle!.lastOdometer,
      };

  const points = useMemo(() => {
    const basePoints = controlPointsFor(vehicleMeta.vehicleType);
    if (!editingReport) return basePoints;

    const baseByKey = new Map(basePoints.map((p) => [p.key, p]));
    return editingReport.items.map((item) => {
      const ref = baseByKey.get(item.pointKey);
      return {
        key: item.pointKey,
        category: item.category,
        label: item.label,
        guidance: ref?.guidance || 'Vérifiez l’état de ce point de contrôle.',
        criticalByDefault: ref?.criticalByDefault,
      };
    });
  }, [vehicleMeta.vehicleType, editingReport]);

  const isTrailer = isTrailerType(vehicleMeta.vehicleType);

  const [stepIndex, setStepIndex] = useState(editingReport ? points.length : 0);
  const [odometerInput, setOdometerInput] = useState(
    editingReport
      ? editingReport.odometer !== null
        ? String(editingReport.odometer)
        : ''
      : vehicleMeta.lastOdometer !== null
        ? String(vehicleMeta.lastOdometer)
        : '',
  );
  const [coupledPlate, setCoupledPlate] = useState(editingReport?.coupledPlate || '');
  const [generalNotes, setGeneralNotes] = useState(editingReport?.generalNotes || '');
  const [answers, setAnswers] = useState<Record<string, DraftPointState>>(() => {
    const init: Record<string, DraftPointState> = {};
    if (editingReport) {
      for (const item of editingReport.items) {
        init[item.pointKey] = {
          status: item.status,
          note: item.note || '',
          photos: item.photos.map((ph) => ({
            id: `existing-${ph.id}`,
            mimeType:
              ph.mimeType === 'image/png' || ph.mimeType === 'image/webp'
                ? ph.mimeType
                : 'image/jpeg',
            dataBase64: ph.dataBase64,
            caption: ph.caption || '',
          })),
        };
      }
    } else {
      for (const p of points) {
        init[p.key] = { status: null, note: '', photos: [] };
      }
    }
    return init;
  });

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const isSummaryStep = stepIndex === points.length;
  const currentPoint = !isSummaryStep ? points[stepIndex] : null;
  const currentAnswer = currentPoint ? answers[currentPoint.key] : null;

  const answeredCount = useMemo(
    () => points.filter((p) => answers[p.key]?.status !== null).length,
    [points, answers],
  );

  const summary = useMemo(() => {
    const items = points.map((p) => ({
      status: (answers[p.key]?.status || 'ok') as ItemStatus,
    }));
    return computeInspectionSummary(items);
  }, [points, answers]);

  const setPointStatus = (key: string, status: ItemStatus) => {
    setPhotoError(null);
    setAnswers((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        status,
      },
    }));
  };

  const setPointNote = (key: string, note: string) => {
    setAnswers((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        note,
      },
    }));
  };

  const handlePhotoFiles = async (key: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setPhotoError(null);
    const existingCount = answers[key]?.photos.length || 0;
    const remainingSlots = Math.max(0, 3 - existingCount);
    if (remainingSlots === 0) {
      setPhotoError('Maximum 3 photos par point de contrôle.');
      return;
    }

    setUploadingPhoto(true);
    try {
      const selected = Array.from(files).slice(0, remainingSlots);
      const processed: DraftPhoto[] = [];
      for (const file of selected) {
        const compressed = await compressImageFile(file);
        processed.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          mimeType: compressed.mimeType,
          dataBase64: compressed.dataBase64,
          caption: '',
        });
      }

      setAnswers((prev) => ({
        ...prev,
        [key]: {
          ...prev[key],
          photos: [...(prev[key]?.photos || []), ...processed],
        },
      }));
    } catch (error) {
      setPhotoError((error as Error).message || 'Impossible de traiter la photo.');
    } finally {
      setUploadingPhoto(false);
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const removePhoto = (key: string, photoId: string) => {
    setAnswers((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        photos: prev[key].photos.filter((p) => p.id !== photoId),
      },
    }));
  };

  const markRemainingConforme = () => {
    setAnswers((prev) => {
      const next = { ...prev };
      for (const p of points) {
        if (!next[p.key]?.status) {
          next[p.key] = { ...next[p.key], status: 'ok' };
        }
      }
      return next;
    });
    setStepIndex(points.length);
  };

  const handleSubmit = async () => {
    const missingIndex = points.findIndex((p) => !answers[p.key]?.status);
    if (missingIndex !== -1) {
      setSubmitError('Veuillez évaluer tous les points avant de valider la ronde.');
      setStepIndex(missingIndex);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const parsedOdometer =
        !isTrailer && odometerInput.trim() !== '' ? Number(odometerInput.replace(/\s+/g, '')) : null;

      if (parsedOdometer !== null && (!Number.isFinite(parsedOdometer) || parsedOdometer < 0)) {
        setSubmitError('Le kilométrage saisi est invalide.');
        setSubmitting(false);
        return;
      }

      const itemsPayload = points.map((p) => {
        const state = answers[p.key];
        return {
          pointKey: p.key,
          category: p.category,
          label: p.label,
          status: state.status || 'ok',
          note: state.note.trim(),
          photos: state.photos.map((ph) => ({
            mimeType: ph.mimeType,
            dataBase64: ph.dataBase64,
            caption: ph.caption,
          })),
        };
      });

      if (editingReport) {
        await apiRequest<{ id: number }>(`/api/reports/${editingReport.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            odometer: parsedOdometer !== null ? Math.round(parsedOdometer) : null,
            coupledPlate: coupledPlate.trim(),
            generalNotes: generalNotes.trim(),
            items: itemsPayload,
          }),
        });
        onCompleted(editingReport.id);
      } else {
        const created = await apiRequest<{ id: number }>('/api/reports', {
          method: 'POST',
          body: JSON.stringify({
            vehicleId: vehicleMeta.id,
            odometer: parsedOdometer !== null ? Math.round(parsedOdometer) : null,
            coupledPlate: coupledPlate.trim(),
            generalNotes: generalNotes.trim(),
            items: itemsPayload,
          }),
        });
        onCompleted(created.id);
      }
    } catch (error) {
      setSubmitError((error as Error).message || 'Erreur lors de l’enregistrement de la ronde.');
    } finally {
      setSubmitting(false);
    }
  };

  const progressPercent = Math.round((answeredCount / points.length) * 100);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-24 lg:pb-8">
      {/* Top context bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
            aria-label="Quitter la ronde"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>
                {isEditing ? `Modification du rapport #${editingReport!.id}` : 'Tour de parc'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{vehicleMeta.vehicleType}</span>
            </div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2 flex-wrap">
              <span className="font-mono-tabular">{vehicleMeta.plate}</span>
              <span className="text-slate-300 font-normal" aria-hidden="true">·</span>
              <span>{vehicleMeta.name}</span>
            </h1>
          </div>
        </div>

        {!isEditing && (
          <button
            type="button"
            onClick={markRemainingConforme}
            className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
          >
            Marquer les restants conformes
          </button>
        )}
      </div>

      {/* Odometer & Coupled vehicle row */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {!isTrailer ? (
          <div>
            <label htmlFor="odometer-input" className="block text-xs font-semibold text-slate-600 mb-1.5">
              Kilométrage au compteur (km)
            </label>
            <input
              id="odometer-input"
              type="number"
              inputMode="numeric"
              min={0}
              value={odometerInput}
              onChange={(e) => setOdometerInput(e.target.value)}
              placeholder="Ex. 184500"
              className="w-full min-h-[44px] px-3.5 text-sm font-mono-tabular bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        ) : (
          <div>
            <p className="text-xs font-semibold text-slate-600 mb-1.5">Grille appliquée</p>
            <p className="min-h-[44px] px-3.5 flex items-center text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg">
              Contrôle spécifique {vehicleMeta.vehicleType.toLowerCase()} ({points.length} points)
            </p>
          </div>
        )}

        <div>
          <label htmlFor="coupled-input" className="block text-xs font-semibold text-slate-600 mb-1.5">
            {isTrailer ? 'Tracteur attelé (optionnel)' : 'Remorque / Semi attelée (optionnel)'}
          </label>
          <input
            id="coupled-input"
            type="text"
            value={coupledPlate}
            onChange={(e) => setCoupledPlate(e.target.value.toUpperCase())}
            placeholder="Immatriculation ex. EQ-305-MP"
            className="w-full min-h-[44px] px-3.5 text-sm font-mono-tabular uppercase bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>
      </div>

      {/* Progress bar & step map */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700">
            {isSummaryStep
              ? 'Étape finale · Récapitulatif et validation'
              : `Point ${stepIndex + 1} sur ${points.length}`}
          </span>
          <span className="font-mono-tabular text-slate-500">
            {answeredCount}/{points.length} évalués ({progressPercent}%)
          </span>
        </div>

        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-700 transition-all duration-200"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1">
          {points.map((p, idx) => {
            const st = answers[p.key]?.status;
            const active = idx === stepIndex;
            let tone = 'bg-slate-100 text-slate-600 border-transparent';
            if (st === 'ok') tone = 'bg-emerald-50 text-emerald-800 border-emerald-200';
            else if (st === 'minor') tone = 'bg-amber-50 text-amber-800 border-amber-300';
            else if (st === 'critical') tone = 'bg-red-50 text-red-800 border-red-300';
            else if (st === 'na') tone = 'bg-slate-200 text-slate-700 border-slate-300';

            return (
              <button
                key={p.key}
                type="button"
                onClick={() => setStepIndex(idx)}
                title={`${idx + 1}. ${p.label}`}
                className={`min-w-[36px] min-h-[36px] px-2 text-xs font-mono-tabular font-semibold rounded-md border transition-colors shrink-0 cursor-pointer ${tone} ${
                  active ? 'ring-2 ring-slate-900 ring-offset-1' : ''
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setStepIndex(points.length)}
            className={`min-h-[36px] px-3 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isSummaryStep
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Bilan
          </button>
        </div>
      </div>

      {/* Main Step Card */}
      {!isSummaryStep && currentPoint && currentAnswer ? (
        <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-7 space-y-6">
          <div>
            <p className="text-xs font-semibold text-blue-700 mb-1.5">
              {currentPoint.category}
              {currentPoint.criticalByDefault ? ' · Point de sécurité majeur' : ''}
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
              {stepIndex + 1}. {currentPoint.label}
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">{currentPoint.guidance}</p>
          </div>

          {/* 4 tactile status buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(
              [
                {
                  status: 'ok' as ItemStatus,
                  label: 'Conforme',
                  desc: 'RAS — Bon état vérifié',
                  icon: CheckCircle2,
                  activeClass: 'bg-emerald-700 text-white border-emerald-700',
                  idleClass: 'bg-white text-slate-800 border-slate-200 hover:border-emerald-400',
                },
                {
                  status: 'minor' as ItemStatus,
                  label: 'Anomalie mineure',
                  desc: 'À signaler à l’atelier, départ possible',
                  icon: AlertTriangle,
                  activeClass: 'bg-amber-600 text-white border-amber-600',
                  idleClass: 'bg-white text-slate-800 border-slate-200 hover:border-amber-400',
                },
                {
                  status: 'critical' as ItemStatus,
                  label: 'Défaut critique',
                  desc: 'Danger sécurité — Immobilisation',
                  icon: XOctagon,
                  activeClass: 'bg-red-700 text-white border-red-700',
                  idleClass: 'bg-white text-slate-800 border-slate-200 hover:border-red-400',
                },
                {
                  status: 'na' as ItemStatus,
                  label: 'Sans objet',
                  desc: 'Équipement absent sur ce véhicule',
                  icon: MinusCircle,
                  activeClass: 'bg-slate-800 text-white border-slate-800',
                  idleClass: 'bg-white text-slate-800 border-slate-200 hover:border-slate-400',
                },
              ] as const
            ).map((option) => {
              const Icon = option.icon;
              const selected = currentAnswer.status === option.status;
              return (
                <button
                  key={option.status}
                  type="button"
                  onClick={() => setPointStatus(currentPoint.key, option.status)}
                  className={`min-h-[60px] p-4 rounded-xl border text-left transition-colors flex items-start gap-3 cursor-pointer ${
                    selected ? option.activeClass : option.idleClass
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold leading-tight">{option.label}</p>
                    <p
                      className={`text-xs mt-0.5 ${
                        selected ? 'text-white/85' : 'text-slate-500'
                      }`}
                    >
                      {option.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Anomaly Note & Camera / Gallery Photos */}
          <div className="pt-5 border-t border-slate-200 space-y-4">
            <div>
              <label
                htmlFor="point-note"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                {currentAnswer.status === 'minor' || currentAnswer.status === 'critical'
                  ? 'Description de l’anomalie (recommandé)'
                  : 'Observation complémentaire (optionnel)'}
              </label>
              <textarea
                id="point-note"
                rows={2}
                value={currentAnswer.note}
                onChange={(e) => setPointNote(currentPoint.key, e.target.value)}
                placeholder="Ex. Coupure sur flanc pneu arrière droit, feu de gabarit cassé…"
                className="w-full p-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-700">
                  Photos sur ce point ({currentAnswer.photos.length}/3)
                </span>
                {uploadingPhoto && (
                  <span className="text-xs text-blue-700 font-medium">Compression…</span>
                )}
              </div>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handlePhotoFiles(currentPoint.key, e.target.files)}
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => handlePhotoFiles(currentPoint.key, e.target.files)}
              />

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={uploadingPhoto || currentAnswer.photos.length >= 3}
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Appareil photo</span>
                </button>
                <button
                  type="button"
                  disabled={uploadingPhoto || currentAnswer.photos.length >= 3}
                  onClick={() => galleryInputRef.current?.click()}
                  className="min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>Galerie</span>
                </button>
              </div>

              {photoError && (
                <p className="text-xs text-red-600 mt-2 font-medium">{photoError}</p>
              )}

              {currentAnswer.photos.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
                  {currentAnswer.photos.map((photo) => (
                    <div
                      key={photo.id}
                      className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-100 aspect-[4/3]"
                    >
                      <img
                        src={photo.dataBase64}
                        alt={`Anomalie ${currentPoint.label}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removePhoto(currentPoint.key, photo.id)}
                        className="absolute top-2 right-2 min-w-[32px] min-h-[32px] rounded-md bg-slate-900/80 text-white hover:bg-red-700 flex items-center justify-center cursor-pointer"
                        aria-label="Supprimer cette photo"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Step navigation footer */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={stepIndex === 0}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Précédent</span>
            </button>

            <button
              type="button"
              onClick={() => setStepIndex((i) => Math.min(points.length, i + 1))}
              className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <span>{stepIndex === points.length - 1 ? 'Voir le bilan' : 'Point suivant'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        /* Summary & Submit Step */
        <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-7 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Bilan de la ronde</h2>
              <p className="text-sm text-slate-500 mt-0.5">
                Vérifiez les résultats ci-dessous avant d’enregistrer le rapport définitif.
              </p>
            </div>
            <div
              className={`text-sm font-bold flex items-center gap-2 ${
                summary.outcome === 'non_conforme'
                  ? 'text-red-700'
                  : summary.outcome === 'anomalie_mineure'
                    ? 'text-amber-700'
                    : 'text-emerald-700'
              }`}
            >
              {summary.outcome === 'non_conforme' ? (
                <XOctagon className="w-5 h-5 shrink-0" />
              ) : summary.outcome === 'anomalie_mineure' ? (
                <AlertTriangle className="w-5 h-5 shrink-0" />
              ) : (
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              )}
              <span>{outcomeLabel(summary.outcome)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Conformes</p>
              <p className="text-2xl font-bold text-emerald-700 font-mono-tabular mt-1">
                {summary.okCount}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Anomalies mineures</p>
              <p className="text-2xl font-bold text-amber-700 font-mono-tabular mt-1">
                {summary.minorCount}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Défauts critiques</p>
              <p className="text-2xl font-bold text-red-700 font-mono-tabular mt-1">
                {summary.criticalCount}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Sans objet</p>
              <p className="text-2xl font-bold text-slate-700 font-mono-tabular mt-1">
                {summary.naCount}
              </p>
            </div>
          </div>

          {/* Complete checklist recap */}
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {points.map((p, idx) => {
              const st = answers[p.key];
              const missing = !st?.status;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setStepIndex(idx)}
                  className="w-full p-3.5 text-left hover:bg-slate-50 flex items-start justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">
                      <span className="font-mono-tabular text-slate-400 mr-1.5">{idx + 1}.</span>
                      {p.label}
                    </p>
                    {st?.note && (
                      <p className="text-xs text-slate-600 mt-1 italic">{st.note}</p>
                    )}
                    {st?.photos.length > 0 && (
                      <p className="text-xs text-blue-700 mt-1 flex items-center gap-1">
                        <Camera className="w-3.5 h-3.5" />
                        {st.photos.length} photo{st.photos.length > 1 ? 's' : ''} jointe
                        {st.photos.length > 1 ? 's' : ''}
                      </p>
                    )}
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                      missing
                        ? 'text-red-600'
                        : st.status === 'critical'
                          ? 'text-red-700'
                          : st.status === 'minor'
                            ? 'text-amber-700'
                            : st.status === 'ok'
                              ? 'text-emerald-700'
                              : 'text-slate-500'
                    }`}
                  >
                    {missing ? 'À compléter' : itemStatusLabel(st.status!)}
                  </span>
                </button>
              );
            })}
          </div>

          <div>
            <label htmlFor="general-notes" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Observations générales du chauffeur (optionnel)
            </label>
            <textarea
              id="general-notes"
              rows={3}
              value={generalNotes}
              onChange={(e) => setGeneralNotes(e.target.value)}
              placeholder="Remarques complémentaires sur la prise de poste ou le véhicule…"
              className="w-full p-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          {submitError && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 font-medium">
              {submitError}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStepIndex(points.length - 1)}
              className="min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Revenir aux points</span>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="min-h-[48px] px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <span>Enregistrement…</span>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>
                    {isEditing
                      ? 'Enregistrer les modifications'
                      : 'Valider et enregistrer la ronde'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
