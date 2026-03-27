import type { BufferGeometry } from "three";

export type ProjectionAxis = "x" | "y" | "z";
export type ProjectionMode = "emboss" | "engrave" | "lithophane";
export type SourceMode = "text" | "image";
export type OperationState = "idle" | "loading-model" | "loading-image" | "applying" | "error";

export interface ProjectionConfig {
  sourceMode: SourceMode;
  projectionMode: ProjectionMode;
  axis: ProjectionAxis;
  text: string;
  fontSize: number;
  depth: number;
  reliefDepth: number;
  minThickness: number;
  width: number;
  height: number;
  offsetU: number;
  offsetV: number;
  rotation: number;
  invert: boolean;
}

export interface RasterData {
  width: number;
  height: number;
  data: Uint8ClampedArray;
  previewUrl: string;
}

export interface ModelState {
  geometry: BufferGeometry | null;
  fileName: string | null;
}
