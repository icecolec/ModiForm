import type { ProjectionConfig, RasterData } from "../types";

const CANVAS_SIZE = 512;

function createCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_SIZE;
  canvas.height = CANVAS_SIZE;
  return canvas;
}

function canvasToRaster(canvas: HTMLCanvasElement): RasterData {
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Failed to create 2D canvas context.");
  }

  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);

  return {
    width: canvas.width,
    height: canvas.height,
    data: imageData.data,
    previewUrl: canvas.toDataURL("image/png")
  };
}

export function buildTextRaster(config: ProjectionConfig): RasterData {
  const canvas = createCanvas();
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Failed to create 2D canvas context.");
  }

  context.fillStyle = "#000";
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.save();
  context.translate(canvas.width / 2, canvas.height / 2);
  context.fillStyle = "#fff";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `700 ${Math.max(16, config.fontSize * 4)}px Arial`;
  context.fillText(config.text || "ModiForm", 0, 0, canvas.width * 0.9);
  context.restore();

  return canvasToRaster(canvas);
}

async function loadImageElement(file: File): Promise<HTMLImageElement> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });

  return await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Failed to decode image."));
    image.src = dataUrl;
  });
}

export async function buildImageRaster(file: File, invert: boolean): Promise<RasterData> {
  const canvas = createCanvas();
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Failed to create 2D canvas context.");
  }

  const image = await loadImageElement(file);
  context.fillStyle = "#000";
  context.fillRect(0, 0, canvas.width, canvas.height);

  const scale = Math.min(canvas.width / image.width, canvas.height / image.height);
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  const x = (canvas.width - drawWidth) / 2;
  const y = (canvas.height - drawHeight) / 2;

  context.drawImage(image, x, y, drawWidth, drawHeight);

  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = imageData;

  for (let index = 0; index < data.length; index += 4) {
    const grayscale = Math.round((data[index] + data[index + 1] + data[index + 2]) / 3);
    const value = invert ? 255 - grayscale : grayscale;
    data[index] = value;
    data[index + 1] = value;
    data[index + 2] = value;
    data[index + 3] = 255;
  }

  context.putImageData(imageData, 0, 0);

  return canvasToRaster(canvas);
}

export function sampleRaster(raster: RasterData, x: number, y: number): number {
  const clampedX = Math.min(raster.width - 1, Math.max(0, Math.floor(x)));
  const clampedY = Math.min(raster.height - 1, Math.max(0, Math.floor(y)));
  const offset = (clampedY * raster.width + clampedX) * 4;
  return raster.data[offset] / 255;
}
