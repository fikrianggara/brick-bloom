// Canonical schemas — TRD §3.
export type Vec3 = { x: number; y: number; z: number };

export type ColorId =
  | 'white' | 'yellow' | 'orange' | 'red' | 'pink' | 'magenta'
  | 'lavender' | 'leaf-green' | 'dark-green' | 'brown' | 'terracotta';

export type PartId =
  | 'plate-1x1' | 'plate-1x2' | 'plate-2x2' | 'plate-4x4'
  | 'brick-1x1' | 'brick-2x2'
  | 'round-plate-1x1' | 'round-plate-2x2' | 'round-brick-1x1' | 'round-brick-2x2'
  | 'hub-2x2'
  | 'leaf-2x3' | 'leaf-1x4'
  | 'petal-1x2' | 'petal-2x3' | 'petal-cup-2x2';

export interface PartDef {
  id: PartId;
  label: string;
  kind: 'structural' | 'organic';
  size: Vec3;
  studs: Array<{ x: number; z: number }>;
  placement: 'grid' | 'free';
}

export interface ColorDef {
  id: ColorId;
  hex: string;
  label: string;
}

export type BrickGroup = 'base' | 'stem' | 'leaf' | 'head' | 'center';

export interface PlacedBrick {
  id: string;
  partId: PartId;
  color: ColorId;
  pos: Vec3;
  rot: Vec3;
  step: number;
  dependsOn: string[];
  insertDir: Vec3;
  explodeDir: Vec3;
  explodeDist: number;
  group: BrickGroup;
}

export type FlowerId = 'aster' | 'tulip' | 'mawar' | 'matahari';

export interface Blueprint {
  schemaVersion: 1;
  flowerId: FlowerId;
  name: string;
  bricks: PlacedBrick[];
  stepCount: number;
  bounds: { min: Vec3; max: Vec3 };
  cameraHome: { position: Vec3; target: Vec3 };
  fingerprint: string;
}
