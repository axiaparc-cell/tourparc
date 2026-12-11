import React, { useEffect, useState } from 'react';
import {
  Check,
  Pencil,
  Plus,
  Shield,
  Trash2,
  Truck,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  HEAVY_TRUCK_TYPES,
  TRAILER_TYPES,
  VEHICLE_TYPES,
  type VehicleType,
} from '../lib/control-points.ts';
import type { UserProfile, Vehicle } from '../types.ts';

interface SettingsViewProps {
  profile: UserProfile;
  onProfileUpdated: () => Promise<void>;
  onFleetUpdated: () => Promise<void>;
  onNotify: (message: string) => void;
}

export function SettingsView({
  profile,
  onProfileUpdated,
  onFleetUpdated,
  onNotify,
}: SettingsViewProps) {
  const [activeTab, setActiveTab] = useState<'fleet' | 'driver' | 'team'>('fleet');

  // Fleet state
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loadingFleet, setLoadingFleet] = useState(true);
  const [fleetError, setFleetError] = useState<string | null>(null);

  // Add vehicle form
  const [vName, setVName] = useState('');
  const [vPlate, setVPlate] = useState('');
  const [vType, setVType] = useState<VehicleType>('Tracteur');
  const [vBrand, setVBrand] = useState('');
  const [vYear, setVYear] = useState('');
  const [vOdometer, setVOdometer] = useState('');
  const [savingVehicle, setSavingVehicle] = useState(false);

  // Edit vehicle modal state
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [editName, setEditName] = useState('');
  const [editPlate, setEditPlate] = useState('');
  const [editType, setEditType] = useState<VehicleType>('Tracteur');
  const [editBrand, setEditBrand] = useState('');
  const [editYear, setEditYear] = useState('');
  const [editOdometer, setEditOdometer] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // CSV Import state
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importingCsv, setImportingCsv] = useState(false);

  // Driver profile state
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [phone, setPhone] = useState(profile.phone);
  const [licenseNumber, setLicenseNumber] = useState(profile.licenseNumber);
  const [depot, setDepot] = useState(profile.depot);
  const [savingProfile, setSavingProfile] = useState(false);

  // Team state (admin only)
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [loadingTeam, setLoadingTeam] = useState(false);
  const [updatingRoleUid, setUpdatingRoleUid] = useState<string | null>(null);

  const loadFleet = async () => {
    setLoadingFleet(true);
    setFleetError(null);
    try {
      const data = await apiRequest<Vehicle[]>(
        `/api/vehicles${profile.isAdmin ? '?includeInactive=true' : ''}`,
      );
      setVehicles(data);
    } catch (err) {
      setFleetError((err as Error).message || 'Impossible de charger la flotte.');
    } finally {
      setLoadingFleet(false);
    }
  };

  const loadTeam = async () => {
    if (!profile.isAdmin) return;
    setLoadingTeam(true);
    try {
      const data = await apiRequest<UserProfile[]>('/api/users');
      setMembers(data);
    } catch (err) {
      onNotify((err as Error).message || 'Impossible de charger l’équipe.');
    } finally {
      setLoadingTeam(false);
    }
  };

  useEffect(() => {
    loadFleet();
    if (profile.isAdmin) {
      loadTeam();
    }
  }, [profile.isAdmin]);

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vName.trim() || !vPlate.trim()) return;
    setSavingVehicle(true);
    setFleetError(null);
    try {
      await apiRequest('/api/vehicles', {
        method: 'POST',
        body: JSON.stringify({
          name: vName.trim(),
          plate: vPlate.trim().toUpperCase(),
          vehicleType: vType,
          brand: vBrand.trim(),
          year: vYear.trim() ? Number(vYear) : null,
          lastOdometer:
            HEAVY_TRUCK_TYPES.includes(vType) && vOdometer.trim() ? Number(vOdometer) : null,
        }),
      });
      setVName('');
      setVPlate('');
      setVBrand('');
      setVYear('');
      setVOdometer('');
      await Promise.all([loadFleet(), onFleetUpdated()]);
      onNotify(`Véhicule ${vPlate.trim().toUpperCase()} ajouté à la flotte.`);
    } catch (err) {
      setFleetError((err as Error).message || 'Erreur lors de l’ajout du véhicule.');
    } finally {
      setSavingVehicle(false);
    }
  };

  const handleToggleActive = async (vehicle: Vehicle) => {
    try {
      await apiRequest(`/api/vehicles/${vehicle.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !vehicle.active }),
      });
      await Promise.all([loadFleet(), onFleetUpdated()]);
      onNotify(
        vehicle.active
          ? `${vehicle.plate} mis hors service.`
          : `${vehicle.plate} réactivé sur le parc.`,
      );
    } catch (err) {
      onNotify((err as Error).message || 'Modification impossible.');
    }
  };

  const openEditVehicle = (vehicle: Vehicle) => {
    setEditingVehicle(vehicle);
    setEditName(vehicle.name);
    setEditPlate(vehicle.plate);
    setEditType(vehicle.vehicleType);
    setEditBrand(vehicle.brand || '');
    setEditYear(vehicle.year !== null ? String(vehicle.year) : '');
    setEditOdometer(vehicle.lastOdometer !== null ? String(vehicle.lastOdometer) : '');
    setEditActive(vehicle.active);
    setEditError(null);
  };

  const handleSaveEditVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVehicle || !editName.trim() || !editPlate.trim()) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      const normalizedPlate = editPlate.trim().toUpperCase();
      await apiRequest(`/api/vehicles/${editingVehicle.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editName.trim(),
          plate: normalizedPlate,
          vehicleType: editType,
          brand: editBrand.trim(),
          year: editYear.trim() ? Number(editYear) : null,
          lastOdometer:
            HEAVY_TRUCK_TYPES.includes(editType) && editOdometer.trim()
              ? Number(editOdometer)
              : null,
          active: editActive,
        }),
      });
      setEditingVehicle(null);
      await Promise.all([loadFleet(), onFleetUpdated()]);
      onNotify(`Véhicule ${normalizedPlate} mis à jour.`);
    } catch (err) {
      setEditError((err as Error).message || 'Impossible de modifier ce véhicule.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteVehicle = async (vehicle: Vehicle) => {
    try {
      await apiRequest(`/api/vehicles/${vehicle.id}`, { method: 'DELETE' });
      await Promise.all([loadFleet(), onFleetUpdated()]);
      onNotify(`Véhicule ${vehicle.plate} supprimé.`);
    } catch (err) {
      onNotify((err as Error).message || 'Suppression impossible.');
    }
  };

  const handleImportCsv = async () => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const parsedVehicles: Array<{
      name: string;
      plate: string;
      vehicleType: VehicleType;
      brand: string;
      year: number | null;
      lastOdometer: number | null;
    }> = [];

    for (const line of lines) {
      const cols = line.split(/[;,]/).map((c) => c.trim());
      if (cols.length < 2) continue;
      const firstLower = cols[0].toLowerCase();
      if (firstLower === 'nom' || firstLower === 'name' || firstLower === 'immatriculation') {
        continue;
      }
      const rawType = cols[2] || 'Tracteur';
      const normalizedType =
        VEHICLE_TYPES.find((t) => t.toLowerCase() === rawType.toLowerCase()) || 'Tracteur';
      parsedVehicles.push({
        name: cols[0],
        plate: cols[1].toUpperCase(),
        vehicleType: normalizedType,
        brand: cols[3] || '',
        year: cols[4] && Number.isFinite(Number(cols[4])) ? Number(cols[4]) : null,
        lastOdometer: cols[5] && Number.isFinite(Number(cols[5])) ? Number(cols[5]) : null,
      });
    }

    if (parsedVehicles.length === 0) {
      setFleetError('Aucune ligne valide trouvée. Format attendu : Nom;Immatriculation;Type;Marque');
      return;
    }

    setImportingCsv(true);
    setFleetError(null);
    try {
      const res = await apiRequest<{ importedCount: number; skippedCount: number }>(
        '/api/vehicles/import',
        {
          method: 'POST',
          body: JSON.stringify({ vehicles: parsedVehicles }),
        },
      );
      setCsvText('');
      setCsvOpen(false);
      await Promise.all([loadFleet(), onFleetUpdated()]);
      onNotify(
        `Import terminé : ${res.importedCount} ajouté(s), ${res.skippedCount} déjà présent(s).`,
      );
    } catch (err) {
      setFleetError((err as Error).message || 'Erreur lors de l’import CSV.');
    } finally {
      setImportingCsv(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiRequest('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName,
          phone,
          licenseNumber,
          depot,
        }),
      });
      await onProfileUpdated();
      onNotify('Profil chauffeur mis à jour.');
    } catch (err) {
      onNotify((err as Error).message || 'Impossible de sauvegarder le profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleAdmin = async (member: UserProfile) => {
    setUpdatingRoleUid(member.uid);
    try {
      await apiRequest(`/api/users/${encodeURIComponent(member.uid)}/admin`, {
        method: 'PATCH',
        body: JSON.stringify({ isAdmin: !member.isAdmin }),
      });
      await Promise.all([loadTeam(), onProfileUpdated()]);
      onNotify(
        !member.isAdmin
          ? `${member.displayName} est maintenant Gestionnaire.`
          : `Droits gestionnaire retirés pour ${member.displayName}.`,
      );
    } catch (err) {
      onNotify((err as Error).message || 'Modification du rôle refusée.');
    } finally {
      setUpdatingRoleUid(null);
    }
  };

  const trucks = vehicles.filter((v) => HEAVY_TRUCK_TYPES.includes(v.vehicleType));
  const trailers = vehicles.filter((v) => TRAILER_TYPES.includes(v.vehicleType));

  return (
    <div className="space-y-6 pb-20 lg:pb-8">
      <div>
        <p className="text-sm text-slate-500">Configuration de la flotte et du compte</p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
          Paramètres
        </h1>
      </div>

      {/* Segmented tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit max-w-full overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('fleet')}
          className={`min-h-[40px] px-4 py-2 text-sm font-semibold rounded-md transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'fleet'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>Flotte ({vehicles.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('driver')}
          className={`min-h-[40px] px-4 py-2 text-sm font-semibold rounded-md transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'driver'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <User className="w-4 h-4" />
          <span>Profil chauffeur</span>
        </button>

        {profile.isAdmin && (
          <button
            type="button"
            onClick={() => setActiveTab('team')}
            className={`min-h-[40px] px-4 py-2 text-sm font-semibold rounded-md transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'team'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Équipe & rôles</span>
          </button>
        )}
      </div>

      {/* TAB 1: FLEET */}
      {activeTab === 'fleet' && (
        <div className="space-y-6">
          {profile.isAdmin && (
            <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Ajouter un poids lourd ou une remorque
                  </h2>
                  <p className="text-sm text-slate-500">
                    Les remorques et semi-remorques reçoivent automatiquement leur propre grille de contrôle.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCsvOpen((o) => !o)}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Importer CSV</span>
                </button>
              </div>

              {csvOpen && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <p className="text-xs font-semibold text-slate-700">
                    Import rapide CSV (une ligne par véhicule : Nom ; Immatriculation ; Type ; Marque ; Année ; Kilométrage)
                  </p>
                  <textarea
                    rows={4}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    placeholder={`Tracteur R500 #19;GK-220-AB;Tracteur;Scania;2024;45000\nSemi Frigo #11;FR-901-ZZ;Semi-remorque;Chereau;2023;`}
                    className="w-full p-3 text-xs font-mono-tabular bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setCsvOpen(false)}
                      className="min-h-[40px] px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Fermer
                    </button>
                    <button
                      type="button"
                      disabled={importingCsv || !csvText.trim()}
                      onClick={handleImportCsv}
                      className="min-h-[40px] px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg cursor-pointer"
                    >
                      {importingCsv ? 'Import…' : 'Lancer l’import'}
                    </button>
                  </div>
                </div>
              )}

              {fleetError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                  {fleetError}
                </div>
              )}

              <form onSubmit={handleAddVehicle} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
                <div className="lg:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Nom / Numéro de parc *
                  </label>
                  <input
                    type="text"
                    required
                    value={vName}
                    onChange={(e) => setVName(e.target.value)}
                    placeholder="Ex. Tracteur FH 500 #18"
                    className="w-full min-h-[44px] px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Immatriculation *
                  </label>
                  <input
                    type="text"
                    required
                    value={vPlate}
                    onChange={(e) => setVPlate(e.target.value.toUpperCase())}
                    placeholder="AA-123-BB"
                    className="w-full min-h-[44px] px-3 text-sm font-mono-tabular uppercase bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Catégorie *
                  </label>
                  <select
                    value={vType}
                    onChange={(e) => setVType(e.target.value as VehicleType)}
                    className="w-full min-h-[44px] px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  >
                    <optgroup label="Poids lourds">
                      <option value="Tracteur">Tracteur</option>
                      <option value="Porteur">Porteur</option>
                    </optgroup>
                    <optgroup label="Remorques">
                      <option value="Semi-remorque">Semi-remorque</option>
                      <option value="Remorque">Remorque</option>
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Marque
                  </label>
                  <input
                    type="text"
                    value={vBrand}
                    onChange={(e) => setVBrand(e.target.value)}
                    placeholder="Volvo, Krone…"
                    className="w-full min-h-[44px] px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={savingVehicle}
                    className="w-full min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{savingVehicle ? 'Ajout…' : 'Ajouter'}</span>
                  </button>
                </div>

                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Année (optionnel)
                  </label>
                  <input
                    type="number"
                    min={1985}
                    max={2035}
                    value={vYear}
                    onChange={(e) => setVYear(e.target.value)}
                    placeholder="2024"
                    className="w-full min-h-[44px] px-3 text-sm font-mono-tabular bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                {HEAVY_TRUCK_TYPES.includes(vType) && (
                  <div className="sm:col-span-1">
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Kilométrage initial
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={vOdometer}
                      onChange={(e) => setVOdometer(e.target.value)}
                      placeholder="120000"
                      className="w-full min-h-[44px] px-3 text-sm font-mono-tabular bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>
                )}
              </form>
            </section>
          )}

          {/* Fleet lists split cleanly: Poids lourds + Remorques */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[
              { title: 'Poids lourds (Tracteurs & Porteurs)', items: trucks },
              { title: 'Remorques & Semi-remorques', items: trailers },
            ].map((group) => (
              <section
                key={group.title}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900">{group.title}</h3>
                  <span className="text-xs font-mono-tabular text-slate-500">
                    {group.items.length}
                  </span>
                </div>

                {loadingFleet ? (
                  <div className="p-5 space-y-3">
                    <div className="h-12 bg-slate-100 rounded-lg animate-pulse" />
                    <div className="h-12 bg-slate-100 rounded-lg animate-pulse" />
                  </div>
                ) : group.items.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Aucun véhicule dans cette catégorie.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {group.items.map((v) => (
                      <div
                        key={v.id}
                        className={`p-4 flex items-center justify-between gap-3 ${
                          !v.active ? 'opacity-60 bg-slate-50/70' : ''
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm flex-wrap">
                            <span className="font-mono-tabular font-bold text-slate-900">
                              {v.plate}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="font-semibold text-slate-800 truncate">{v.name}</span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {v.vehicleType}
                            {v.brand ? ` · ${v.brand}` : ''}
                            {v.year ? ` · ${v.year}` : ''}
                            {!v.active ? ' · Hors service' : ''}
                          </p>
                        </div>

                        {profile.isAdmin && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditVehicle(v)}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-600 hover:text-blue-700 hover:bg-blue-50 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                              aria-label={`Modifier ${v.plate}`}
                              title="Modifier"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(v)}
                              className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                            >
                              {v.active ? 'Désactiver' : 'Réactiver'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteVehicle(v)}
                              className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                              aria-label={`Supprimer ${v.plate}`}
                              title="Supprimer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: DRIVER PROFILE */}
      {activeTab === 'driver' && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 max-w-2xl">
          <h2 className="text-lg font-bold text-slate-900">Informations chauffeur</h2>
          <p className="text-sm text-slate-500 mt-1 mb-6">
            Votre nom apparaît sur chaque rapport de ronde et dans les exports PDF.
          </p>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Nom et prénom *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Téléphone professionnel
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="06 12 34 56 78"
                  className="w-full min-h-[44px] px-3.5 text-sm font-mono-tabular bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  N° Permis / Carte FIMO
                </label>
                <input
                  type="text"
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  placeholder="CE / FCO"
                  className="w-full min-h-[44px] px-3.5 text-sm font-mono-tabular bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Dépôt de rattachement
              </label>
              <input
                type="text"
                value={depot}
                onChange={(e) => setDepot(e.target.value)}
                placeholder="Ex. Agence Lyon Nord"
                className="w-full min-h-[44px] px-3.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="pt-2 flex items-center justify-between gap-4 border-t border-slate-100">
              <div className="text-xs text-slate-500">
                Compte connecté : <span className="font-medium text-slate-700">{profile.email}</span>
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{savingProfile ? 'Enregistrement…' : 'Enregistrer'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* TAB 3: TEAM & ROLES (ADMIN ONLY) */}
      {activeTab === 'team' && profile.isAdmin && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden max-w-3xl">
          <div className="p-5 sm:p-6 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-900">Équipe et contrôle d’accès</h2>
            <p className="text-sm text-slate-500 mt-1">
              Les chauffeurs voient uniquement leurs propres rondes. Les gestionnaires (admin) accèdent à l’ensemble des rapports, à la gestion de flotte et à la suppression.
            </p>
          </div>

          {loadingTeam ? (
            <div className="p-5 space-y-3">
              <div className="h-14 bg-slate-100 rounded-lg animate-pulse" />
              <div className="h-14 bg-slate-100 rounded-lg animate-pulse" />
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {members.map((member) => (
                <div
                  key={member.uid}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <span>{member.displayName}</span>
                      {member.uid === profile.uid && (
                        <span className="text-xs font-normal text-slate-500">(Vous)</span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {member.email} · {member.isAdmin ? 'Gestionnaire + Chauffeur' : 'Chauffeur'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={updatingRoleUid === member.uid}
                    onClick={() => handleToggleAdmin(member)}
                    className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                      member.isAdmin
                        ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>
                      {member.isAdmin ? 'Retirer Gestionnaire' : 'Promouvoir Gestionnaire'}
                    </span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Edit Vehicle Modal (Admin only) */}
      {editingVehicle && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-vehicle-title"
          onClick={() => !savingEdit && setEditingVehicle(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-5 sm:p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="edit-vehicle-title" className="text-lg font-bold text-slate-900">
                  Modifier le véhicule
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono-tabular">
                  {editingVehicle.plate} · {editingVehicle.vehicleType}
                </p>
              </div>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditingVehicle(null)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEditVehicle} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Nom / Chauffeur / Numéro de parc *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Immatriculation *
                  </label>
                  <input
                    type="text"
                    required
                    value={editPlate}
                    onChange={(e) => setEditPlate(e.target.value.toUpperCase())}
                    className="w-full min-h-[44px] px-3.5 text-sm font-mono-tabular uppercase bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Catégorie *
                  </label>
                  <select
                    value={editType}
                    onChange={(e) => setEditType(e.target.value as VehicleType)}
                    className="w-full min-h-[44px] px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  >
                    <optgroup label="Poids lourds">
                      <option value="Tracteur">Tracteur</option>
                      <option value="Porteur">Porteur</option>
                    </optgroup>
                    <optgroup label="Remorques">
                      <option value="Semi-remorque">Semi-remorque</option>
                      <option value="Remorque">Remorque</option>
                    </optgroup>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Marque
                  </label>
                  <input
                    type="text"
                    value={editBrand}
                    onChange={(e) => setEditBrand(e.target.value)}
                    placeholder="Volvo, Scania, Krone…"
                    className="w-full min-h-[44px] px-3.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Année
                  </label>
                  <input
                    type="number"
                    min={1985}
                    max={2035}
                    value={editYear}
                    onChange={(e) => setEditYear(e.target.value)}
                    placeholder="2024"
                    className="w-full min-h-[44px] px-3.5 text-sm font-mono-tabular bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>

              {HEAVY_TRUCK_TYPES.includes(editType) && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Kilométrage (km)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editOdometer}
                    onChange={(e) => setEditOdometer(e.target.value)}
                    placeholder="185000"
                    className="w-full min-h-[44px] px-3.5 text-sm font-mono-tabular bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              )}

              <label className="flex items-center gap-3 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={editActive}
                  onChange={(e) => setEditActive(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                <span className="text-sm text-slate-700">
                  Véhicule actif et disponible pour les rondes
                </span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => setEditingVehicle(null)}
                  className="min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg flex items-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{savingEdit ? 'Enregistrement…' : 'Enregistrer'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
