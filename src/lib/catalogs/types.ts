export type ShotType = 'Hero' | 'General' | 'Ubicación' | 'Close-up' | 'OTS' | 'Aérea';
export type EnvironmentType = 'Interior' | 'Exterior';
export type LightingType = 'Luz natural' | 'Luz industrial' | 'Cálida / horno' | 'Luz controlada';
export type OrientationType = 'horizontal' | 'vertical';

export const SHOT_TYPES: ShotType[] = ['Hero', 'General', 'Ubicación', 'Close-up', 'OTS', 'Aérea'];
export const ENVIRONMENT_TYPES: EnvironmentType[] = ['Exterior', 'Interior'];
export const LIGHTING_TYPES: LightingType[] = [
  'Luz natural',
  'Luz industrial',
  'Cálida / horno',
  'Luz controlada',
];

export interface CatalogTier {
  id: string;
  label: string;
  shortLabel?: string;
  subtitle: string;
  badge: string;
  tone?: 'coral' | 'lime' | 'sky' | 'amber' | 'rose' | 'violet';
}

export interface CatalogGroup {
  id: string;
  tierId: string;
  label: string;
}

export interface CatalogShot {
  id: number;
  file: string;
  src: string;
  localSrc: string;
  clipName: string;
  durationSec: number;
  subfolder: string;
  defaultShotType: ShotType;
  orientation: OrientationType;
  environment: EnvironmentType;
  lighting: LightingType;
  tags: string[];
  subArea?: string | null;
}

export interface ShotMetaOverride {
  targetSectionId?: string;
  environment?: EnvironmentType;
  lighting?: LightingType;
  tags?: string[];
  subfolder?: string;
  driveUrl?: string;
  hidden?: boolean;
  doNotUse?: boolean;
  doNotUseBy?: string;
}

export interface CatalogLocation {
  index: number;
  id: string;
  tierId: string;
  groupId: string;
  folder: string;
  defaultTitle: string;
  defaultBlock: string;
  isSisterCompany: boolean;
  contextNote?: string | null;
  shotsNote: string;
  lightEpp: string;
  shots: CatalogShot[];
}

export type PeopleFilterType = 'all' | 'with_people' | 'without_people';

const PEOPLE_TAG_REGEX =
  /persona|colaborador|operari|ingenier|equipo|entrevista|rostro|mano|brazo|comunidad|niñ|familia|delfin|brigad|cliente|usuario|trabaj|epp completo/i;
const PEOPLE_CONTEXT_REGEX =
  /entrevista|homenaje|delfin|colaborador|operario|equipo|mano|escuela|comunidad|familia|voluntario|evento|brigad|personal/i;

/**
 * Classifies whether a catalog shot includes people (full body, faces, interviews, OR close-ups
 * of hands/arms working). Drone aerials and empty B-roll/product/machinery shots return false.
 */
export function shotHasPeople(
  shot: Pick<CatalogShot, 'defaultShotType' | 'tags' | 'file' | 'subfolder' | 'subArea'>,
  effectiveTags?: string[]
): boolean {
  const tags = effectiveTags || shot.tags || [];
  const hasExplicitPeopleTag = tags.some((t) => PEOPLE_TAG_REGEX.test(t));
  if (hasExplicitPeopleTag) return true;
  // Over-the-shoulder shots always include a person's shoulder/head/hands
  if (shot.defaultShotType === 'OTS') return true;
  // Drone aerials without explicit people/community tags count as without people
  if (shot.defaultShotType === 'Aérea') return false;
  const meta = `${shot.file || ''} ${shot.subfolder || ''} ${shot.subArea || ''}`;
  return PEOPLE_CONTEXT_REGEX.test(meta);
}
