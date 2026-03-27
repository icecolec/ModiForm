import { BufferGeometry, Mesh } from "three";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";

export function parseStl(arrayBuffer: ArrayBuffer): BufferGeometry {
  const loader = new STLLoader();
  const geometry = loader.parse(arrayBuffer);

  geometry.deleteAttribute("color");
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();

  return geometry.toNonIndexed();
}

export function exportStl(geometry: BufferGeometry): Blob {
  const exporter = new STLExporter();
  const mesh = new Mesh(geometry);
  const result = exporter.parse(mesh, { binary: true });

  if (result instanceof DataView) {
    const bytes = new Uint8Array(result.byteLength);
    bytes.set(new Uint8Array(result.buffer, result.byteOffset, result.byteLength));
    return new Blob([bytes.buffer], { type: "model/stl" });
  }

  return new Blob([result], { type: "model/stl" });
}

export function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
