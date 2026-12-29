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
