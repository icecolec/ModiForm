import { startTransition, useEffect, useState } from "react";
import { BufferGeometry } from "three";
import { ControlPanel } from "./components/ControlPanel";
import { ModelViewer } from "./components/ModelViewer";
import { applyReliefProjection } from "./lib/projection";
import { buildImageRaster, buildTextRaster } from "./lib/raster";
import { exportStl, parseStl, triggerDownload } from "./lib/stl";
import type { OperationState, ProjectionConfig, RasterData } from "./types";

const DEFAULT_CONFIG: ProjectionConfig = {
  sourceMode: "text",
  projectionMode: "emboss",
  axis: "z",
  text: "ModiForm",
  fontSize: 34,
  depth: 2,
  reliefDepth: 2.5,
  minThickness: 0.8,
  width: 70,
  height: 40,
  offsetU: 0,
  offsetV: 0,
  rotation: 0,
  invert: false
};

function getExportName(fileName: string | null): string {
  const stem = fileName?.replace(/\.[^/.]+$/, "") ?? "modiform-model";
  return `${stem}-modified.stl`;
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

  const activeGeometry = modifiedGeometry ?? originalGeometry;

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

  return (
    <div className="app-shell">
      <ControlPanel
        config={config}
        hasModel={Boolean(originalGeometry)}
        hasProjectionResult={Boolean(activeGeometry)}
        imageFileName={imageFile?.name ?? null}
        operationState={operationState}
        errorMessage={errorMessage}
        onModelUpload={(file) => {
          void handleModelUpload(file);
        }}
        onImageUpload={(file) => {
          void handleImageUpload(file);
        }}
        onConfigChange={(update) => {
          setConfig((current) => ({ ...current, ...update }));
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
          width={config.width}
          height={config.height}
          offsetU={config.offsetU}
          offsetV={config.offsetV}
          rotation={config.rotation}
        />
      </main>
    </div>
  );
}
