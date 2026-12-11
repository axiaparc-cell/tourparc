import { ShieldCheck, FileText, Camera, Truck, AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';

export function AuthScreen() {
  const { signInWithGoogle, authError } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  const handleSignIn = async () => {
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 grid grid-cols-1 lg:grid-cols-12">
      {/* Left sign-in panel */}
      <div className="lg:col-span-5 flex flex-col justify-between p-6 sm:p-10 lg:p-14 bg-white border-b lg:border-b-0 lg:border-r border-slate-200">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">RondePL</span>
          </div>
        </div>

        <div className="my-12 max-w-md w-full mx-auto lg:mx-0">
          <p className="text-sm font-medium text-blue-700 mb-2">
            Accès équipe flotte — Espace privé
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight mb-4">
            Contrôles avant départ poids lourds et remorques
          </h1>
          <p className="text-slate-600 text-base leading-relaxed mb-8">
            Réalisez vos rondes point par point sur le parc, documentez les anomalies en photo et générez instantanément des rapports PDF complets.
          </p>

          {authError && (
            <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-3">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
              <span>{authError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleSignIn}
            disabled={submitting}
            className="w-full min-h-[48px] px-5 py-3 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-3 cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#FFFFFF"
                d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.24-.92 2.29-1.96 3v2.49h3.17c1.85-1.71 2.92-4.22 2.92-7.2 0-.69-.06-1.35-.22-1.21z"
              />
              <path
                fill="#E2E8F0"
                d="M12.17 22c2.65 0 4.87-.88 6.49-2.38l-3.17-2.49c-.88.59-2 .94-3.32.94-2.55 0-4.71-1.72-5.48-4.04H3.4v2.56C5.01 19.79 8.33 22 12.17 22z"
              />
              <path
                fill="#CBD5E1"
                d="M6.69 14.03a5.83 5.83 0 0 1 0-4.06V7.41H3.4a9.82 9.82 0 0 0 0 9.18l3.29-2.56z"
              />
              <path
                fill="#FFFFFF"
                d="M12.17 5.93c1.44 0 2.73.5 3.75 1.47l2.81-2.81C17.03 3.01 14.82 2 12.17 2 8.33 2 5.01 4.21 3.4 7.41l3.29 2.56c.77-2.32 2.93-4.04 5.48-4.04z"
              />
            </svg>
            <span className="whitespace-nowrap">
              {submitting ? 'Connexion en cours…' : 'Se connecter avec Google'}
            </span>
          </button>

          <div className="mt-8 pt-6 border-t border-slate-200 space-y-3 text-xs text-slate-500">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
              <span>
                Les données de la flotte sont protégées par compte. Le premier compte inscrit reçoit automatiquement les droits Gestionnaire et Chauffeur ; les suivants reçoivent le rôle Chauffeur.
              </span>
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-400">
          RondePL · Gestion des contrôles réglementaires avant départ
        </div>
      </div>

      {/* Right editorial visual panel */}
      <div className="lg:col-span-7 relative min-h-[320px] lg:min-h-screen bg-slate-900 overflow-hidden flex items-end">
        <img
          src="/src/assets/images/hero_fleet_yard_1796245084699.jpg"
          alt="Tracteur routier et semi-remorque à quai lors d'une ronde de contrôle avant départ"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/15" />

        <div className="relative z-10 p-6 sm:p-10 lg:p-14 w-full max-w-2xl text-white">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-white/20 pt-6">
            <div>
              <div className="flex items-center gap-2 text-slate-200 text-sm font-semibold mb-1">
                <Truck className="w-4 h-4 text-blue-400 shrink-0" />
                <span>Checklists dédiées</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Grilles spécifiques pour tracteurs, porteurs, remorques et semi-remorques.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-200 text-sm font-semibold mb-1">
                <Camera className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Photos d’anomalies</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Prise de vue directe ou galerie sur chaque point défectueux pendant la ronde.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-200 text-sm font-semibold mb-1">
                <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>PDF complet</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Export PDF instantané incluant tous les points contrôlés, notes et photos.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
