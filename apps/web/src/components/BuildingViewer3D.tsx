"use client";

import React, { Suspense, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Html, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { UNIT_STATUS_META, type UnitStatus } from "@propview/shared";

export interface ViewerUnit {
  id: string;
  unitCode: string;
  unitNumber: string;
  floorNumber: number;
  status: UnitStatus;
}

interface BuildingViewer3DProps {
  modelUrl: string;
  units: ViewerUnit[];
  selectedUnitId: string | null;
  isolatedFloor: number | null;
  lowDetail: boolean;
  onSelectUnit: (unitId: string) => void;
}

function TowerScene({
  modelUrl,
  units,
  selectedUnitId,
  isolatedFloor,
  onSelectUnit,
}: Omit<BuildingViewer3DProps, "lowDetail">) {
  const { nodes } = useGLTF(modelUrl);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);

  const unitByCode = useMemo(() => {
    const map = new Map<string, ViewerUnit>();
    for (const u of units) {
      map.set(u.unitCode, u);
    }
    return map;
  }, [units]);

  const meshEntries = useMemo(() => {
    return Object.entries(nodes)
      .filter(([, obj]) => obj instanceof THREE.Mesh)
      .map(([name, obj]) => ({
        name,
        mesh: obj as THREE.Mesh,
      }));
  }, [nodes]);

  return (
    <group position={[0, -4, 0]}>
      {meshEntries.map(({ name, mesh }) => {
        const unit = unitByCode.get(name);
        if (!unit) {
          // Structural core or plinth
          return (
            <mesh key={name} geometry={mesh.geometry} receiveShadow>
              <meshStandardMaterial color="#475569" roughness={0.85} metalness={0.1} />
            </mesh>
          );
        }

        const isSelected = unit.id === selectedUnitId;
        const isHovered = hoveredCode === unit.unitCode;
        const isFloorHidden =
          isolatedFloor !== null && unit.floorNumber !== isolatedFloor;

        const baseColor = UNIT_STATUS_META[unit.status]?.colorHex ?? "#0f766e";
        const displayColor = isSelected
          ? "#14b8a6"
          : isHovered
          ? "#2dd4bf"
          : baseColor;

        return (
          <mesh
            key={name}
            geometry={mesh.geometry}
            castShadow={!isFloorHidden}
            receiveShadow
            onClick={(e) => {
              e.stopPropagation();
              onSelectUnit(unit.id);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredCode(unit.unitCode);
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              setHoveredCode((prev) => (prev === unit.unitCode ? null : prev));
              document.body.style.cursor = "auto";
            }}
          >
            <meshStandardMaterial
              color={displayColor}
              transparent={isFloorHidden}
              opacity={isFloorHidden ? 0.14 : 0.94}
              roughness={0.45}
              metalness={0.1}
              emissive={isSelected ? "#0f766e" : "#000000"}
              emissiveIntensity={isSelected ? 0.45 : 0}
            />
            {(isHovered || isSelected) && !isFloorHidden && (
              <Html center distanceFactor={24} style={{ pointerEvents: "none" }}>
                <div className="whitespace-nowrap rounded bg-slate-900/90 px-2 py-0.5 text-[11px] font-semibold text-white shadow">
                  Unit {unit.unitNumber} · {unit.status}
                </div>
              </Html>
            )}
          </mesh>
        );
      })}
    </group>
  );
}

export function BuildingViewer3D(props: BuildingViewer3DProps) {
  return (
    <div className="relative h-[440px] w-full overflow-hidden rounded-xl border border-[var(--border)] bg-slate-950 sm:h-[540px]">
      <Canvas
        shadows={!props.lowDetail}
        dpr={props.lowDetail ? 1 : [1, 1.75]}
        camera={{ position: [24, 18, 26], fov: 42, near: 0.5, far: 200 }}
      >
        <color attach="background" args={["#0b1120"]} />
        <ambientLight intensity={0.65} />
        <directionalLight
          position={[20, 35, 18]}
          intensity={1.15}
          castShadow={!props.lowDetail}
        />
        <directionalLight position={[-18, 12, -14]} intensity={0.4} />

        <Suspense
          fallback={
            <Html center>
              <div className="rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white">
                Loading 3D building...
              </div>
            </Html>
          }
        >
          <TowerScene
            modelUrl={props.modelUrl}
            units={props.units}
            selectedUnitId={props.selectedUnitId}
            isolatedFloor={props.isolatedFloor}
            onSelectUnit={props.onSelectUnit}
          />
        </Suspense>

        <OrbitControls
          enablePan
          minDistance={12}
          maxDistance={60}
          maxPolarAngle={Math.PI / 2 - 0.05}
        />
      </Canvas>

      <div className="pointer-events-none absolute bottom-3 left-3 rounded-md bg-slate-900/80 px-2.5 py-1 text-[11px] text-slate-200 backdrop-blur">
        Drag to orbit · Scroll to zoom · Click any unit
      </div>
    </div>
  );
}
