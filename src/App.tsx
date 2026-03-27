import { startTransition, useEffect, useState } from "react";
import { Box3, BufferGeometry } from "three";
import { ControlPanel } from "./components/ControlPanel";
import { ModelViewer } from "./components/ModelViewer";
import { applyReliefProjection } from "./lib/projection";
import { buildImageRaster, buildTextRaster } from "./lib/raster";
import { exportStl, parseStl, triggerDownload } from "./lib/stl";
import type { FaceSelection, OperationState, ProjectionConfig, ProjectionAxis, ProjectionDirection, RasterData } from "./types";

const DEFAULT_CONFIG: ProjectionConfig = {
  sourceMode: "text",
  projectionMode: "emboss",
  axis: "z",
  axisDirection: 1,
  text: "ModiForm",
  fontSize: 34,
  depth: 2,
  reliefDepth: 2.5,
  minThickness: 0.8,
  width: 70,
  height: 40,
  offsetU: 0,
  offsetV: 0,
  axisOffset: 0,
  rotation: 0,
  invert: false
};

function getExportName(fileName: string | null): string {
  const stem = fileName?.replace(/\.[^/.]+$/, "") ?? "modiform-model";
  return `${stem}-modified.stl`;
}

function getBoundingBox(geometry: BufferGeometry): Box3 {
  geometry.computeBoundingBox();
  return geometry.boundingBox?.clone() ?? new Box3();
}

function getAxisSideValue(geometry: BufferGeometry, axis: ProjectionAxis, axisDirection: ProjectionDirection): number {
  const box = getBoundingBox(geometry);

  if (axis === "x") {
    return axisDirection === 1 ? box.max.x : box.min.x;
  }

  if (axis === "y") {
    return axisDirection === 1 ? box.max.y : box.min.y;
  }

  return axisDirection === 1 ? box.max.z : box.min.z;
}

function getControlRanges(geometry: BufferGeometry | null, axis: ProjectionAxis): {
  offsetURange: { min: number; max: number };
  offsetVRange: { min: number; max: number };
  axisOffsetRange: { min: number; max: number };
} {
  if (!geometry) {
    return {
      offsetURange: { min: -100, max: 100 },
      offsetVRange: { min: -100, max: 100 },
      axisOffsetRange: { min: -100, max: 100 }
    };
  }

  const box = getBoundingBox(geometry);
  const marginX = Math.max(10, (box.max.x - box.min.x) * 0.1);
  const marginY = Math.max(10, (box.max.y - box.min.y) * 0.1);
  const marginZ = Math.max(10, (box.max.z - box.min.z) * 0.1);
  const xRange = { min: Math.floor(box.min.x - marginX), max: Math.ceil(box.max.x + marginX) };
  const yRange = { min: Math.floor(box.min.y - marginY), max: Math.ceil(box.max.y + marginY) };
  const zRange = { min: Math.floor(box.min.z - marginZ), max: Math.ceil(box.max.z + marginZ) };

  if (axis === "x") {
    return {
      offsetURange: yRange,
      offsetVRange: zRange,
      axisOffsetRange: xRange
    };
  }

  if (axis === "y") {
    return {
      offsetURange: xRange,
      offsetVRange: zRange,
      axisOffsetRange: yRange
    };
  }

  return {
    offsetURange: xRange,
    offsetVRange: yRange,
    axisOffsetRange: zRange
  };
}

export default function App() {
  const [config, setConfig] = useState<ProjectionConfig>(DEFAULT_CONFIG);
  const [originalGeometry, setOriginalGeometry] = useState<BufferGeometry | null>(null);
  const [modifiedGeometry, setModifiedGeometry] = useState<BufferGeometry | null>(null);
  const [modelFileName, setModelFileName] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewRaster, setPreviewRaster] = useState<RasterData | null>(null);
  const [operationState, setOperationState] = useState<OperationState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedFaceLabel, setSelectedFaceLabel] = useState<string | null>(null);

  const activeGeometry = modifiedGeometry ?? originalGeometry;
  const controlRanges = getControlRanges(originalGeometry, config.axis);

  useEffect(() => {
    setPreviewRaster(buildTextRaster(DEFAULT_CONFIG));
  }, []);

  useEffect(() => {
    if (config.sourceMode === "text") {
      setPreviewRaster(buildTextRaster(config));
      return;
    }

    if (config.sourceMode === "image" && imageFile) {
      setOperationState("loading-image");
      buildImageRaster(imageFile, config.invert)
        .then((raster) => {
          setPreviewRaster(raster);
          setOperationState("idle");
        })
        .catch((error: unknown) => {
          setOperationState("error");
          setErrorMessage(error instanceof Error ? error.message : "Failed to update image preview.");
        });
    }
  }, [config, imageFile]);

  async function rebuildRaster(nextConfig: ProjectionConfig, nextImageFile: File | null): Promise<RasterData> {
    if (nextConfig.sourceMode === "image") {
      if (!nextImageFile) {
        throw new Error("Upload an image before applying image mode.");
      }

      setOperationState("loading-image");
      return await buildImageRaster(nextImageFile, nextConfig.invert);
    }

    return buildTextRaster(nextConfig);
  }

  async function handleModelUpload(file: File): Promise<void> {
    try {
      setOperationState("loading-model");
      setErrorMessage(null);
      const arrayBuffer = await file.arrayBuffer();
      const geometry = parseStl(arrayBuffer);
      setOriginalGeometry(geometry);
      setModifiedGeometry(null);
      setModelFileName(file.name);
      setSelectedFaceLabel("Z+ outer face");
      setConfig((current) => ({
        ...current,
        axis: "z",
        axisDirection: 1,
        axisOffset: getAxisSideValue(geometry, "z", 1),
        offsetU: 0,
        offsetV: 0
      }));
      setOperationState("idle");
    } catch (error) {
      setOperationState("error");
      setErrorMessage(error instanceof Error ? error.message : "Failed to load STL.");
    }
  }

  async function handleImageUpload(file: File): Promise<void> {
    try {
      setOperationState("loading-image");
      setErrorMessage(null);
      setImageFile(file);
      const raster = await buildImageRaster(file, config.invert);
      setPreviewRaster(raster);
      setOperationState("idle");
    } catch (error) {
      setOperationState("error");
      setErrorMessage(error instanceof Error ? error.message : "Failed to load image.");
    }
  }

  async function handleApply(): Promise<void> {
    if (!originalGeometry) {
      return;
    }

    try {
      setErrorMessage(null);
      setOperationState("applying");
      const raster = await rebuildRaster(config, imageFile);
      const result = applyReliefProjection(originalGeometry, raster, config);

      startTransition(() => {
        setPreviewRaster(raster);
        setModifiedGeometry(result);
        setOperationState("idle");
      });
    } catch (error) {
      setOperationState("error");
      setErrorMessage(error instanceof Error ? error.message : "Projection failed.");
    }
  }

  function handleReset(): void {
    setModifiedGeometry(null);
    setErrorMessage(null);
    setOperationState("idle");
  }

  function handleExport(): void {
    if (!activeGeometry) {
      return;
    }

    const blob = exportStl(activeGeometry);
    triggerDownload(blob, getExportName(modelFileName));
  }

  function handleFacePick(selection: FaceSelection): void {
    setConfig((current) => ({
      ...current,
      axis: selection.axis,
      axisDirection: selection.axisDirection,
      axisOffset: selection.axisOffset,
      offsetU: selection.offsetU,
      offsetV: selection.offsetV
    }));
    setSelectedFaceLabel(`${selection.axis.toUpperCase()}${selection.axisDirection === 1 ? "+" : "-"}`);
  }

  return (
    <div className="app-shell">
      <ControlPanel
        config={config}
        hasModel={Boolean(originalGeometry)}
        hasProjectionResult={Boolean(activeGeometry)}
        imageFileName={imageFile?.name ?? null}
        selectedFaceLabel={selectedFaceLabel}
        offsetURange={controlRanges.offsetURange}
        offsetVRange={controlRanges.offsetVRange}
        axisOffsetRange={controlRanges.axisOffsetRange}
        operationState={operationState}
        errorMessage={errorMessage}
        onModelUpload={(file) => {
          void handleModelUpload(file);
        }}
        onImageUpload={(file) => {
          void handleImageUpload(file);
        }}
        onConfigChange={(update) => {
          setConfig((current) => {
            const next = { ...current, ...update };

            if (
              originalGeometry &&
              ((update.axis && update.axis !== current.axis) ||
                (typeof update.axisDirection === "number" && update.axisDirection !== current.axisDirection))
            ) {
              next.axisOffset = getAxisSideValue(
                originalGeometry,
                next.axis,
                next.axisDirection
              );
              setSelectedFaceLabel(`${next.axis.toUpperCase()}${next.axisDirection === 1 ? "+" : "-"}`);
            }

            return next;
          });
        }}
        onApply={() => {
          void handleApply();
        }}
        onReset={handleReset}
        onExport={handleExport}
      />

      <main className="viewport-area">
        <div className="viewport-header">
          <div>
            <p className="eyebrow">Preview</p>
            <h2>{modelFileName ?? "Upload an STL to begin"}</h2>
          </div>
          <p className="viewer-note">
            Directional relief works best on flat or moderately curved faces with enough source mesh density.
          </p>
        </div>

        <ModelViewer
          geometry={activeGeometry}
          projectionPreviewUrl={previewRaster?.previewUrl ?? null}
          axis={config.axis}
          axisOffset={config.axisOffset}
          width={config.width}
          height={config.height}
          offsetU={config.offsetU}
          offsetV={config.offsetV}
          rotation={config.rotation}
          onFacePick={handleFacePick}
        />
      </main>
    </div>
  );
}
