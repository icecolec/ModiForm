import { OrbitControls } from "@react-three/drei";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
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
import type { FaceSelection, ProjectionAxis } from "../types";

interface ModelViewerProps {
  geometry: BufferGeometry | null;
  projectionPreviewUrl: string | null;
  axis: ProjectionAxis;
  axisOffset: number;
  width: number;
  height: number;
  offsetU: number;
  offsetV: number;
  rotation: number;
  onFacePick: (selection: FaceSelection) => void;
}

interface CenteredGeometry {
  geometry: BufferGeometry;
  center: Vector3;
  box: Box3;
}

function buildCenteredGeometry(source: BufferGeometry): CenteredGeometry {
  const clone = source.clone();
  clone.computeBoundingBox();
  const box = clone.boundingBox?.clone() ?? new Box3();
  const center = box.getCenter(new Vector3());
  clone.translate(-center.x, -center.y, -center.z);
  clone.computeBoundingBox();

  return {
    geometry: clone,
    center,
    box: clone.boundingBox?.clone() ?? new Box3()
  };
}

function axisFromNormal(normal: Vector3): { axis: ProjectionAxis; axisDirection: -1 | 1 } {
  const absolute = {
    x: Math.abs(normal.x),
    y: Math.abs(normal.y),
    z: Math.abs(normal.z)
  };

  if (absolute.x >= absolute.y && absolute.x >= absolute.z) {
    return {
      axis: "x",
      axisDirection: normal.x >= 0 ? 1 : -1
    };
  }

  if (absolute.y >= absolute.x && absolute.y >= absolute.z) {
    return {
      axis: "y",
      axisDirection: normal.y >= 0 ? 1 : -1
    };
  }

  return {
    axis: "z",
    axisDirection: normal.z >= 0 ? 1 : -1
  };
}

function ModelMesh({
  data,
  onFacePick
}: {
  data: CenteredGeometry;
  onFacePick: (selection: FaceSelection) => void;
}) {
  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        color: "#d9dbd7",
        metalness: 0.05,
        roughness: 0.8
      }),
    []
  );

  function handlePointerDown(event: ThreeEvent<PointerEvent>): void {
    event.stopPropagation();

    if (!event.face) {
      return;
    }

    const originalPoint = event.point.clone().add(data.center);
    const normal = event.face.normal.clone().normalize();
    const selection = axisFromNormal(normal);

    if (selection.axis === "x") {
      onFacePick({
        ...selection,
        axisOffset: originalPoint.x,
        offsetU: originalPoint.y,
        offsetV: originalPoint.z
      });
      return;
    }

    if (selection.axis === "y") {
      onFacePick({
        ...selection,
        axisOffset: originalPoint.y,
        offsetU: originalPoint.x,
        offsetV: originalPoint.z
      });
      return;
    }

    onFacePick({
      ...selection,
      axisOffset: originalPoint.z,
      offsetU: originalPoint.x,
      offsetV: originalPoint.y
    });
  }

  return (
    <mesh
      geometry={data.geometry}
      material={material}
      castShadow
      receiveShadow
      onPointerDown={handlePointerDown}
    />
  );
}

function ProjectionPlane({
  geometry,
  previewUrl,
  axis,
  axisOffset,
  width,
  height,
  offsetU,
  offsetV,
  rotation
}: {
  geometry: BufferGeometry;
  previewUrl: string;
  axis: ProjectionAxis;
  axisOffset: number;
  width: number;
  height: number;
  offsetU: number;
  offsetV: number;
  rotation: number;
}) {
  const centered = useMemo(() => buildCenteredGeometry(geometry), [geometry]);
  const texture = useMemo(() => new TextureLoader().load(previewUrl), [previewUrl]);

  const position = useMemo(() => {
    if (axis === "x") {
      return [axisOffset - centered.center.x, offsetU - centered.center.y, offsetV - centered.center.z] as const;
    }

    if (axis === "y") {
      return [offsetU - centered.center.x, axisOffset - centered.center.y, offsetV - centered.center.z] as const;
    }

    return [offsetU - centered.center.x, offsetV - centered.center.y, axisOffset - centered.center.z] as const;
  }, [axis, axisOffset, centered.center.x, centered.center.y, centered.center.z, offsetU, offsetV]);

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
      <meshBasicMaterial
        alphaMap={texture}
        color="#c96d2d"
        transparent
        opacity={0.82}
        side={DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}

export function ModelViewer(props: ModelViewerProps) {
  const centered = useMemo(() => (props.geometry ? buildCenteredGeometry(props.geometry) : null), [props.geometry]);

  return (
    <div className="viewer-shell">
      <Canvas camera={{ position: [0, 0, 160], fov: 45, near: 0.1, far: 5000 }} shadows>
        <color attach="background" args={["#f4f1e8"]} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[80, 90, 60]} intensity={1.1} castShadow />
        <directionalLight position={[-60, 20, -40]} intensity={0.35} />
        {centered ? <ModelMesh data={centered} onFacePick={props.onFacePick} /> : null}
        {props.geometry && props.projectionPreviewUrl ? (
          <ProjectionPlane
            geometry={props.geometry}
            previewUrl={props.projectionPreviewUrl}
            axis={props.axis}
            axisOffset={props.axisOffset}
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
