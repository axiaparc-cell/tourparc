export type ItemStatus = 'ok' | 'minor' | 'critical' | 'na';

export type ReportOutcome = 'conforme' | 'anomalie_mineure' | 'non_conforme';

export interface InspectionItemInput {
  pointKey: string;
  category: string;
  label: string;
  status: ItemStatus;
  note?: string;
}

export interface InspectionSummary {
  outcome: ReportOutcome;
  okCount: number;
  minorCount: number;
  criticalCount: number;
  naCount: number;
  totalPoints: number;
}

export function computeInspectionSummary(items: Pick<InspectionItemInput, 'status'>[]): InspectionSummary {
  let okCount = 0;
  let minorCount = 0;
  let criticalCount = 0;
  let naCount = 0;

  for (const item of items) {
    if (item.status === 'ok') okCount += 1;
    else if (item.status === 'minor') minorCount += 1;
    else if (item.status === 'critical') criticalCount += 1;
    else if (item.status === 'na') naCount += 1;
  }

  let outcome: ReportOutcome = 'conforme';
  if (criticalCount > 0) {
    outcome = 'non_conforme';
  } else if (minorCount > 0) {
    outcome = 'anomalie_mineure';
  }

  return {
    outcome,
    okCount,
    minorCount,
    criticalCount,
    naCount,
    totalPoints: items.length,
  };
}

export function outcomeLabel(outcome: ReportOutcome | string): string {
  switch (outcome) {
    case 'conforme':
      return 'Conforme — Départ autorisé';
    case 'anomalie_mineure':
      return 'Anomalie mineure — À signaler';
    case 'non_conforme':
      return 'Non conforme — Immobilisation requise';
    default:
      return outcome;
  }
}

export function outcomeShortLabel(outcome: ReportOutcome | string): string {
  switch (outcome) {
    case 'conforme':
      return 'Conforme';
    case 'anomalie_mineure':
      return 'Anomalie mineure';
    case 'non_conforme':
      return 'Immobilisation';
    default:
      return outcome;
  }
}

export function itemStatusLabel(status: ItemStatus | string): string {
  switch (status) {
    case 'ok':
      return 'Conforme';
    case 'minor':
      return 'Anomalie mineure';
    case 'critical':
      return 'Défaut critique';
    case 'na':
      return 'Sans objet';
    default:
      return status;
  }
}
