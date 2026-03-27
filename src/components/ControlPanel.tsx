import type { ChangeEvent } from "react";
import type { OperationState, ProjectionConfig } from "../types";

interface ControlPanelProps {
  config: ProjectionConfig;
  hasModel: boolean;
  hasProjectionResult: boolean;
  imageFileName: string | null;
  selectedFaceLabel: string | null;
  offsetURange: { min: number; max: number };
  offsetVRange: { min: number; max: number };
  axisOffsetRange: { min: number; max: number };
  operationState: OperationState;
  errorMessage: string | null;
  onModelUpload: (file: File) => void;
  onImageUpload: (file: File) => void;
  onConfigChange: (update: Partial<ProjectionConfig>) => void;
  onApply: () => void;
  onReset: () => void;
  onExport: () => void;
}

function numberValue(event: ChangeEvent<HTMLInputElement>): number {
  return Number(event.target.value);
}

export function ControlPanel({
  config,
  hasModel,
  hasProjectionResult,
  imageFileName,
  selectedFaceLabel,
  offsetURange,
  offsetVRange,
  axisOffsetRange,
  operationState,
  errorMessage,
  onModelUpload,
  onImageUpload,
  onConfigChange,
  onApply,
  onReset,
  onExport
}: ControlPanelProps) {
  const busy = operationState === "loading-model" || operationState === "loading-image" || operationState === "applying";

  return (
    <aside className="panel">
      <div className="panel-header">
        <div>
          <p className="eyebrow">ModiForm MVP</p>
          <h1>Relief projection for printable STLs</h1>
        </div>
      </div>

      <section className="panel-section">
        <label className="field">
          <span>3D model (STL)</span>
          <input
            type="file"
            accept=".stl,model/stl"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                onModelUpload(file);
              }
            }}
          />
        </label>
      </section>

      <section className="panel-section">
        <div className="toggle-row">
          <button
            className={config.sourceMode === "text" ? "toggle active" : "toggle"}
            onClick={() => onConfigChange({ sourceMode: "text" })}
            type="button"
          >
            Text
          </button>
          <button
            className={config.sourceMode === "image" ? "toggle active" : "toggle"}
            onClick={() => onConfigChange({ sourceMode: "image" })}
            type="button"
          >
            Image
          </button>
        </div>

        {config.sourceMode === "text" ? (
          <>
            <label className="field">
              <span>Text</span>
              <input
                type="text"
                value={config.text}
                onChange={(event) => onConfigChange({ text: event.target.value })}
              />
            </label>
            <label className="field">
              <span>Font size</span>
              <input
                type="range"
                min="8"
                max="80"
                value={config.fontSize}
                onChange={(event) => onConfigChange({ fontSize: numberValue(event) })}
              />
              <small>{config.fontSize}px</small>
            </label>
          </>
        ) : (
          <>
            <label className="field">
              <span>Image</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/bmp"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    onImageUpload(file);
                  }
                }}
              />
              <small>{imageFileName ?? "Upload a grayscale image"}</small>
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={config.invert}
                onChange={(event) => onConfigChange({ invert: event.target.checked })}
              />
              <span>Invert grayscale</span>
            </label>
          </>
        )}
      </section>

      <section className="panel-section">
        <p className="helper-text">
          Click a face in the 3D view to snap the projection axis, side, depth, and in-plane position to that face.
        </p>
        {selectedFaceLabel ? <p className="helper-text">Selected face: {selectedFaceLabel}</p> : null}
        <label className="field">
          <span>Mode</span>
          <select
            value={config.projectionMode}
            onChange={(event) => onConfigChange({ projectionMode: event.target.value as ProjectionConfig["projectionMode"] })}
          >
            <option value="emboss">Emboss</option>
            <option value="engrave">Engrave</option>
            <option value="lithophane">Lithophane relief</option>
          </select>
        </label>

        <label className="field">
          <span>Projection axis</span>
          <select value={config.axis} onChange={(event) => onConfigChange({ axis: event.target.value as ProjectionConfig["axis"] })}>
            <option value="x">X</option>
            <option value="y">Y</option>
            <option value="z">Z</option>
          </select>
        </label>

        <label className="field">
          <span>Projection side</span>
          <select
            value={config.axisDirection}
            onChange={(event) => onConfigChange({ axisDirection: Number(event.target.value) as ProjectionConfig["axisDirection"] })}
          >
            <option value="1">Positive</option>
            <option value="-1">Negative</option>
          </select>
        </label>

        <label className="field">
          <span>Depth (mm)</span>
          <input
            type="range"
            min="0.2"
            max="8"
            step="0.1"
            value={config.depth}
            onChange={(event) => onConfigChange({ depth: numberValue(event) })}
          />
          <small>{config.depth.toFixed(1)} mm</small>
        </label>

        <label className="field">
          <span>Relief depth (lithophane)</span>
          <input
            type="range"
            min="0.2"
            max="8"
            step="0.1"
            value={config.reliefDepth}
            onChange={(event) => onConfigChange({ reliefDepth: numberValue(event) })}
          />
          <small>{config.reliefDepth.toFixed(1)} mm</small>
        </label>

        <label className="field">
          <span>Minimum thickness (lithophane)</span>
          <input
            type="range"
            min="0"
            max="4"
            step="0.1"
            value={config.minThickness}
            onChange={(event) => onConfigChange({ minThickness: numberValue(event) })}
          />
          <small>{config.minThickness.toFixed(1)} mm</small>
        </label>
      </section>

      <section className="panel-section">
        <label className="field">
          <span>Width (mm)</span>
          <input
            type="range"
            min="10"
            max="180"
            step="1"
            value={config.width}
            onChange={(event) => onConfigChange({ width: numberValue(event) })}
          />
          <small>{config.width.toFixed(0)} mm</small>
        </label>

        <label className="field">
          <span>Height (mm)</span>
          <input
            type="range"
            min="10"
            max="180"
            step="1"
            value={config.height}
            onChange={(event) => onConfigChange({ height: numberValue(event) })}
          />
          <small>{config.height.toFixed(0)} mm</small>
        </label>

        <label className="field">
          <span>Offset U</span>
          <input
            type="range"
            min={offsetURange.min}
            max={offsetURange.max}
            step="1"
            value={config.offsetU}
            onChange={(event) => onConfigChange({ offsetU: numberValue(event) })}
          />
          <small>{config.offsetU.toFixed(0)} mm</small>
        </label>

        <label className="field">
          <span>Offset V</span>
          <input
            type="range"
            min={offsetVRange.min}
            max={offsetVRange.max}
            step="1"
            value={config.offsetV}
            onChange={(event) => onConfigChange({ offsetV: numberValue(event) })}
          />
          <small>{config.offsetV.toFixed(0)} mm</small>
        </label>

        <label className="field">
          <span>Axis offset</span>
          <input
            type="range"
            min={axisOffsetRange.min}
            max={axisOffsetRange.max}
            step="1"
            value={config.axisOffset}
            onChange={(event) => onConfigChange({ axisOffset: numberValue(event) })}
          />
          <small>{config.axisOffset.toFixed(0)} mm</small>
        </label>

        <label className="field">
          <span>Rotation</span>
          <input
            type="range"
            min="-180"
            max="180"
            step="1"
            value={config.rotation}
            onChange={(event) => onConfigChange({ rotation: numberValue(event) })}
          />
          <small>{config.rotation.toFixed(0)}&deg;</small>
        </label>
      </section>

      <section className="panel-section actions">
        <button className="primary" type="button" disabled={!hasModel || busy} onClick={onApply}>
          {operationState === "applying" ? "Applying..." : "Apply projection"}
        </button>
        <button type="button" disabled={!hasProjectionResult || busy} onClick={onExport}>
          Export STL
        </button>
        <button type="button" disabled={!hasModel || busy} onClick={onReset}>
          Reset
        </button>
      </section>

      <section className="panel-section status">
        <p>
          {operationState === "loading-model" && "Loading STL..."}
          {operationState === "loading-image" && "Preparing image heightmap..."}
          {operationState === "applying" && "Applying directional relief..."}
          {operationState === "idle" && "Ready"}
          {operationState === "error" && "Something needs attention"}
        </p>
        {errorMessage ? <p className="error-text">{errorMessage}</p> : null}
      </section>
    </aside>
  );
}
