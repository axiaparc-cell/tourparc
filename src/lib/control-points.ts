export type VehicleType = 'Tracteur' | 'Porteur' | 'Remorque' | 'Semi-remorque';

export const VEHICLE_TYPES: VehicleType[] = [
  'Tracteur',
  'Porteur',
  'Remorque',
  'Semi-remorque',
];

export const HEAVY_TRUCK_TYPES: VehicleType[] = ['Tracteur', 'Porteur'];
export const TRAILER_TYPES: VehicleType[] = ['Remorque', 'Semi-remorque'];

export function isTrailerType(type: string): boolean {
  return type === 'Remorque' || type === 'Semi-remorque';
}

export interface ControlPoint {
  key: string;
  category: string;
  label: string;
  guidance: string;
  criticalByDefault?: boolean;
}

const TRUCK_POINTS: ControlPoint[] = [
  {
    key: 'cab_documents',
    category: 'Cabine & Documents',
    label: 'Documents de bord & carte grise',
    guidance: 'Certificat d’immatriculation, attestation d’assurance, contrôle technique à jour, lettre de voiture.',
  },
  {
    key: 'cab_chrono',
    category: 'Cabine & Documents',
    label: 'Chronotachygraphe & carte conducteur',
    guidance: 'Carte conducteur insérée, vignette de vérification périodique valide, rouleaux papier disponibles.',
  },
  {
    key: 'cab_mirrors_glass',
    category: 'Cabine & Documents',
    label: 'Pare-brise, essuie-glaces & rétroviseurs',
    guidance: 'Absence de fissure dans le champ de vision, balais opérationnels, rétroviseurs propres et intacts.',
  },
  {
    key: 'cab_dashboard',
    category: 'Cabine & Documents',
    label: 'Tableau de bord & témoins d’alerte',
    guidance: 'Aucun voyant rouge ou défaut critique moteur / ABS / EBS après mise sous contact.',
    criticalByDefault: true,
  },
  {
    key: 'lights_front',
    category: 'Éclairage & Signalisation',
    label: 'Feux avant (croisement, route, clignotants)',
    guidance: 'Fonctionnement complet des optiques avant, feux de gabarit et répétiteurs latéraux.',
  },
  {
    key: 'lights_rear',
    category: 'Éclairage & Signalisation',
    label: 'Feux arrière, stop, recul & plaques',
    guidance: 'Feux stop, clignotants, feux de position, feu antibrouillard et éclairage de plaque lisibles.',
    criticalByDefault: true,
  },
  {
    key: 'tires_front',
    category: 'Pneumatiques & Roues',
    label: 'Pneus avant — usure, pression & flancs',
    guidance: 'Profondeur de sculptures conforme (> 1,6 mm), absence d’hernie, coupure ou corps étranger.',
    criticalByDefault: true,
  },
  {
    key: 'tires_rear',
    category: 'Pneumatiques & Roues',
    label: 'Pneus essieux moteurs — jumelage & écrous',
    guidance: 'Vérification des pneus jumelés, absence de cailloux coincés, indicateurs d’écrous alignés.',
    criticalByDefault: true,
  },
  {
    key: 'brakes_air',
    category: 'Freinage & Liaisons',
    label: 'Pression d’air & étanchéité circuit freinage',
    guidance: 'Montée en pression normale, absence de fuite audible, fonctionnement du frein de parc.',
    criticalByDefault: true,
  },
  {
    key: 'coupling_fifthwheel',
    category: 'Freinage & Liaisons',
    label: 'Sellette d’attelage / flexibles air & électricité',
    guidance: 'Verrouillage sellette ou crochet, flexibles rouge/jaune et prises électriques en bon état sans frottement.',
    criticalByDefault: true,
  },
  {
    key: 'engine_fluids',
    category: 'Moteur & Niveaux',
    label: 'Niveaux huile, liquide de refroidissement & AdBlue',
    guidance: 'Niveaux dans les repères, bouchons fermés, niveau lave-glace suffisant.',
  },
  {
    key: 'engine_leaks',
    category: 'Moteur & Niveaux',
    label: 'Absence de fuites sous châssis',
    guidance: 'Contrôle visuel sous moteur, boîte, pont et réservoirs de carburant (gazole / huile / eau).',
    criticalByDefault: true,
  },
  {
    key: 'body_cargo',
    category: 'Carrosserie & Arrimage',
    label: 'Carrosserie, coffres, hayon & arrimage',
    guidance: 'Portes et coffres latéraux verrouillés, pare-cyclistes intacts, hayon ou bâche sécurisé.',
  },
  {
    key: 'safety_kit',
    category: 'Sécurité & Équipements',
    label: 'Extincteur, gilet haute visibilité & triangles',
    guidance: 'Extincteur plombé et contrôlé, gilet accessible en cabine, triangles et cales de roue présents.',
  },
];

const PORTEUR_EXTRA_POINTS: ControlPoint[] = [
  {
    key: 'porteur_tailgate',
    category: 'Carrosserie & Arrimage',
    label: 'Hayon élévateur & commande sécurisée',
    guidance: 'Vérification verrouillage route, absence de fuite hydraulique, fanions et sécurité de commande.',
  },
];

const TRAILER_POINTS: ControlPoint[] = [
  {
    key: 'trl_documents',
    category: 'Documents & Signalétique',
    label: 'Carte grise remorque, contrôle technique & disques',
    guidance: 'Certificat d’immatriculation, contrôle technique valide, disques de limitation et bandes réfléchissantes lisibles.',
  },
  {
    key: 'trl_coupling',
    category: 'Attelage & Béquilles',
    label: 'Pivot d’attelage / anneau & verrouillage',
    guidance: 'Verrouillage complet dans la sellette ou chape, goupille de sécurité en place, absence de jeu anormal.',
    criticalByDefault: true,
  },
  {
    key: 'trl_landing_gear',
    category: 'Attelage & Béquilles',
    label: 'Béquilles relevées & manivelle rangée',
    guidance: 'Béquilles complètement remontées, manivelle verrouillée dans son logement, garde au sol vérifiée.',
    criticalByDefault: true,
  },
  {
    key: 'trl_lines',
    category: 'Liaisons Pneumatiques & Électriques',
    label: 'Têtes d’accouplement (rouge/jaune) & prise EBS',
    guidance: 'Connexions fermes, joints intacts, absence de fuite d’air, câbles suspendus hors frottement.',
    criticalByDefault: true,
  },
  {
    key: 'trl_brakes_suspension',
    category: 'Freinage & Suspension',
    label: 'Frein de parc remorque & coussins de suspension',
    guidance: 'Coussins pneumatiques gonflés uniformément, absence de fuite, frein d’urgence opérationnel.',
    criticalByDefault: true,
  },
  {
    key: 'trl_tires_axles',
    category: 'Pneumatiques & Essieux',
    label: 'Pneus tous essieux — usure, pression & serrage',
    guidance: 'Sculptures conformes sur tous les essieux, flancs intacts, indicateurs de desserrage d’écrous OK.',
    criticalByDefault: true,
  },
  {
    key: 'trl_lights',
    category: 'Éclairage & Signalisation',
    label: 'Feux arrière, stop, clignotants & feux de gabarit',
    guidance: 'Tous les feux latéraux, gabarits arrière, clignotants, feux stop et éclairage de plaque fonctionnels.',
    criticalByDefault: true,
  },
  {
    key: 'trl_body_curtains',
    category: 'Carrosserie, Bâche & Arrimage',
    label: 'Bâches, sangles, ridelles & toiture',
    guidance: 'Bâches tendues sans déchirure, boucles et sangles fermées, absence d’eau/glace sur le toit.',
  },
  {
    key: 'trl_doors_seals',
    category: 'Carrosserie, Bâche & Arrimage',
    label: 'Portes arrière, crémones & plombage',
    guidance: 'Portes fermées, crémones verrouillées, plomb intact si transport sous scellé.',
  },
  {
    key: 'trl_underrun',
    category: 'Sécurité & Châssis',
    label: 'Barre anti-encastrement, pare-cyclistes & cales',
    guidance: 'Protections latérales et arrière bien fixées, bavettes présentes, cales de roue dans leur support.',
  },
];

export function controlPointsFor(vehicleType: VehicleType | string): ControlPoint[] {
  if (vehicleType === 'Remorque' || vehicleType === 'Semi-remorque') {
    return TRAILER_POINTS;
  }
  if (vehicleType === 'Porteur') {
    return [...TRUCK_POINTS, ...PORTEUR_EXTRA_POINTS];
  }
  return TRUCK_POINTS;
}
