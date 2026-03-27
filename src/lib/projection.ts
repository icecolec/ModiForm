import { BufferAttribute, BufferGeometry } from "three";
import type { ProjectionAxis, ProjectionConfig, RasterData } from "../types";
import { sampleRaster } from "./raster";

interface AxisMapping {
  uIndex: 0 | 1 | 2;
  vIndex: 0 | 1 | 2;
  axisIndex: 0 | 1 | 2;
}

interface RotatedPoint {
  u: number;
  v: number;
}

interface SurfaceGrid {
  surfaceByCell: Float32Array;
  distanceByCell: Float32Array;
  cellWidth: number;
  cellHeight: number;
}

const GRID_RESOLUTION = 160;
const SURFACE_EPSILON = 0.05;

function getAxisMapping(axis: ProjectionAxis): AxisMapping {
  switch (axis) {
    case "x":
      return { uIndex: 1, vIndex: 2, axisIndex: 0 };
    case "y":
      return { uIndex: 0, vIndex: 2, axisIndex: 1 };
    case "z":
    default:
      return { uIndex: 0, vIndex: 1, axisIndex: 2 };
  }
}

function rotateIntoProjectionSpace(u: number, v: number, rotationDegrees: number): RotatedPoint {
  const radians = (-rotationDegrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  return {
    u: u * cos - v * sin,
    v: u * sin + v * cos
  };
}

function getReliefAmount(config: ProjectionConfig, grayscale: number): number {
  const outward = config.axisDirection;

  switch (config.projectionMode) {
    case "engrave":
      return -outward * config.depth * grayscale;
    case "lithophane":
      return outward * (config.minThickness + grayscale * config.reliefDepth);
    case "emboss":
    default:
      return outward * config.depth * grayscale;
  }
}

function buildSurfaceGrid(positions: Float32Array, config: ProjectionConfig): SurfaceGrid {
  const { uIndex, vIndex, axisIndex } = getAxisMapping(config.axis);
  const cellCount = GRID_RESOLUTION * GRID_RESOLUTION;
  const surfaceByCell = new Float32Array(cellCount);
  const distanceByCell = new Float32Array(cellCount);
  surfaceByCell.fill(0);
  distanceByCell.fill(Number.POSITIVE_INFINITY);

  const halfWidth = config.width / 2;
  const halfHeight = config.height / 2;

  for (let index = 0; index < positions.length; index += 3) {
    const uRaw = positions[index + uIndex] - config.offsetU;
    const vRaw = positions[index + vIndex] - config.offsetV;
    const rotated = rotateIntoProjectionSpace(uRaw, vRaw, config.rotation);

    if (rotated.u < -halfWidth || rotated.u > halfWidth || rotated.v < -halfHeight || rotated.v > halfHeight) {
      continue;
    }

    const cellX = Math.min(
      GRID_RESOLUTION - 1,
      Math.max(0, Math.floor(((rotated.u + halfWidth) / config.width) * GRID_RESOLUTION))
    );
    const cellY = Math.min(
      GRID_RESOLUTION - 1,
      Math.max(0, Math.floor(((rotated.v + halfHeight) / config.height) * GRID_RESOLUTION))
    );
    const cellIndex = cellY * GRID_RESOLUTION + cellX;
    const axisValue = positions[index + axisIndex];
    const distance = Math.abs(axisValue - config.axisOffset);

    if (distance < distanceByCell[cellIndex]) {
      distanceByCell[cellIndex] = distance;
      surfaceByCell[cellIndex] = axisValue;
    }
  }

  return {
    surfaceByCell,
    distanceByCell,
    cellWidth: config.width / GRID_RESOLUTION,
    cellHeight: config.height / GRID_RESOLUTION
  };
}

export function applyReliefProjection(
  sourceGeometry: BufferGeometry,
  raster: RasterData,
  config: ProjectionConfig
): BufferGeometry {
  const geometry = sourceGeometry.clone().toNonIndexed();
  const positionAttribute = geometry.getAttribute("position");

  if (!(positionAttribute instanceof BufferAttribute)) {
    throw new Error("Model does not contain a valid position attribute.");
  }

  const positions = new Float32Array(positionAttribute.array as ArrayLike<number>);
  const nextPositions = new Float32Array(positions);
  const { uIndex, vIndex, axisIndex } = getAxisMapping(config.axis);
  const halfWidth = config.width / 2;
  const halfHeight = config.height / 2;
  const surfaceGrid = buildSurfaceGrid(positions, config);

  for (let index = 0; index < positions.length; index += 3) {
    const uRaw = positions[index + uIndex] - config.offsetU;
    const vRaw = positions[index + vIndex] - config.offsetV;
    const rotated = rotateIntoProjectionSpace(uRaw, vRaw, config.rotation);

    if (rotated.u < -halfWidth || rotated.u > halfWidth || rotated.v < -halfHeight || rotated.v > halfHeight) {
      continue;
    }

    const rasterX = ((rotated.u + halfWidth) / config.width) * (raster.width - 1);
    const rasterY = (1 - (rotated.v + halfHeight) / config.height) * (raster.height - 1);
    const grayscale = sampleRaster(raster, rasterX, rasterY);

    if (grayscale <= 0.01) {
      continue;
    }

    const cellX = Math.min(
      GRID_RESOLUTION - 1,
      Math.max(0, Math.floor((rotated.u + halfWidth) / surfaceGrid.cellWidth))
    );
    const cellY = Math.min(
      GRID_RESOLUTION - 1,
      Math.max(0, Math.floor((rotated.v + halfHeight) / surfaceGrid.cellHeight))
    );
    const cellIndex = cellY * GRID_RESOLUTION + cellX;
    const targetAxis = surfaceGrid.surfaceByCell[cellIndex];
    const targetDistance = surfaceGrid.distanceByCell[cellIndex];

    if (!Number.isFinite(targetDistance)) {
      continue;
    }

    const reliefAmount = getReliefAmount(config, grayscale);
    const axisValue = positions[index + axisIndex];
    const threshold = Math.max(SURFACE_EPSILON, Math.abs(reliefAmount) * 0.5);

    if (Math.abs(axisValue - targetAxis) > threshold) {
      continue;
    }

    nextPositions[index + axisIndex] = axisValue + reliefAmount;
  }

  geometry.setAttribute("position", new BufferAttribute(nextPositions, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  return geometry;
}
