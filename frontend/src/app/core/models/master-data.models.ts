/** Master data contracts (Ihi.Cbt.Application.MasterData). */

export interface Engine {
  id: number;
  name: string;
  isEnabled: boolean;
}

export interface PartFamily {
  id: number;
  name: string;
  engineId: number;
  engineName: string;
  isEnabled: boolean;
}

export interface Part {
  id: number;
  name: string;
  familyId: number;
  familyName: string;
  engineId: number;
  engineName: string;
  isEnabled: boolean;
}

export type MasterDataKind = 'engines' | 'part-families' | 'parts';
