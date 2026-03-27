import { OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useMemo } from "react";
import {
  Box3,
  BufferGeometry,
  DoubleSide,
  Euler,
  MeshStandardMaterial,
  TextureLoader,
  Vector3
} from "three";
import type { ProjectionAxis } from "../types";

interface ModelViewerProps {
  geometry: BufferGeometry | null;
  projectionPreviewUrl: string | null;
  axis: ProjectionAxis;
  width: number;
  height: number;
  offsetU: number;
  offsetV: number;
  rotation: number;
}

function ModelMesh({ geometry }: { geometry: BufferGeometry }) {
  const centeredGeometry = useMemo(() => {
    const clone = geometry.clone();
    clone.computeBoundingBox();
    const box = clone.boundingBox ?? new Box3();
    const center = box.getCenter(new Vector3());
    clone.translate(-center.x, -center.y, -center.z);
    return clone;
  }, [geometry]);

  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        color: "#d9dbd7",
        metalness: 0.05,
        roughness: 0.8
      }),
    []
  );

  return <mesh geometry={centeredGeometry} material={material} castShadow receiveShadow />;
}

function ProjectionPlane({
  geometry,
  previewUrl,
  axis,
  width,
  height,
  offsetU,
  offsetV,
  rotation
}: {
  geometry: BufferGeometry;
  previewUrl: string;
  axis: ProjectionAxis;
  width: number;
  height: number;
  offsetU: number;
  offsetV: number;
  rotation: number;
}) {
  const box = useMemo(() => {
    geometry.computeBoundingBox();
    return geometry.boundingBox?.clone() ?? new Box3();
  }, [geometry]);

  const center = useMemo(() => box.getCenter(new Vector3()), [box]);
  const axisOffset = 0.5;
  const texture = useMemo(() => new TextureLoader().load(previewUrl), [previewUrl]);

  const position = useMemo(() => {
    if (axis === "x") {
      return [box.max.x - center.x + axisOffset, offsetU - center.y, offsetV - center.z] as const;
    }

    if (axis === "y") {
      return [offsetU - center.x, box.max.y - center.y + axisOffset, offsetV - center.z] as const;
    }

    return [offsetU - center.x, offsetV - center.y, box.max.z - center.z + axisOffset] as const;
  }, [axis, axisOffset, box, center.x, center.y, center.z, offsetU, offsetV]);

  const euler = useMemo(() => {
    if (axis === "x") {
      return new Euler(0, Math.PI / 2, (rotation * Math.PI) / 180);
    }

    if (axis === "y") {
      return new Euler(-Math.PI / 2, 0, (rotation * Math.PI) / 180);
    }

    return new Euler(0, 0, (rotation * Math.PI) / 180);
  }, [axis, rotation]);

  return (
    <mesh position={position} rotation={euler}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} transparent opacity={0.5} side={DoubleSide} />
    </mesh>
  );
}

export function ModelViewer(props: ModelViewerProps) {
  return (
    <div className="viewer-shell">
      <Canvas camera={{ position: [0, 0, 160], fov: 45 }} shadows>
        <color attach="background" args={["#f4f1e8"]} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[80, 90, 60]} intensity={1.1} castShadow />
        <directionalLight position={[-60, 20, -40]} intensity={0.35} />
        {props.geometry ? <ModelMesh geometry={props.geometry} /> : null}
        {props.geometry && props.projectionPreviewUrl ? (
          <ProjectionPlane
            geometry={props.geometry}
            previewUrl={props.projectionPreviewUrl}
            axis={props.axis}
            width={props.width}
            height={props.height}
            offsetU={props.offsetU}
            offsetV={props.offsetV}
            rotation={props.rotation}
          />
        ) : null}
        <gridHelper args={[220, 22, "#c9c0af", "#e3ddcf"]} position={[0, -50, 0]} />
        <OrbitControls makeDefault />
      </Canvas>
    </div>
  );
}
