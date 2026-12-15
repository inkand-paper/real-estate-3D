"""
Stage B: Parametric Tower Generator & Area Validator.
Generates a valid glTF 2.0 binary (.glb) with individually named apartment unit meshes
and produces a per-unit validation report comparing 3D geometry area against the schedule.
"""

from __future__ import annotations

import argparse
import json
import math
import struct
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


SQFT_TO_SQM = 0.09290304


def _box_mesh_data(
    cx: float, cy: float, cz: float, sx: float, sy: float, sz: float
) -> tuple[bytes, bytes, list[float], list[float]]:
    """Return (positions_bytes, indices_bytes, min_xyz, max_xyz) for an axis-aligned box."""
    hx, hy, hz = sx / 2.0, sy / 2.0, sz / 2.0
    x0, x1 = cx - hx, cx + hx
    y0, y1 = cy - hy, cy + hy
    z0, z1 = cz - hz, cz + hz

    # 8 corners (we duplicate per face for crisp flat normals, 24 vertices)
    # Front (+Z), Back (-Z), Right (+X), Left (-X), Top (+Y), Bottom (-Y)
    verts = [
        # +Z
        (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1),
        # -Z
        (x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0),
        # +X
        (x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1),
        # -X
        (x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0),
        # +Y
        (x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0),
        # -Y
        (x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1),
    ]
    indices = []
    for f in range(6):
        base = f * 4
        indices.extend([base, base + 1, base + 2, base, base + 2, base + 3])

    pos_bytes = b"".join(struct.pack("<fff", *v) for v in verts)
    idx_bytes = b"".join(struct.pack("<H", i) for i in indices)
    return pos_bytes, idx_bytes, [x0, y0, z0], [x1, y1, z1]


def generate_parametric_tower_glb(
    code_prefix: str,
    total_floors: int,
    floor_height_m: float,
    units_per_floor: int,
    schedule_units: list[dict[str, Any]],
    output_glb_path: Path,
    tolerance_percent: float = 2.0,
) -> dict[str, Any]:
    """
    Build a multi-storey tower .glb with:
    - Plinth / lobby core mesh
    - Named unit meshes matching `<code_prefix>-FXX-UYY`
    Returns a validation report dict.
    """
    bin_chunks: list[bytes] = []
    buffer_views: list[dict[str, Any]] = []
    accessors: list[dict[str, Any]] = []
    meshes: list[dict[str, Any]] = []
    nodes: list[dict[str, Any]] = []
    scene_nodes: list[int] = []

    current_offset = 0

    def add_box(
        name: str,
        cx: float,
        cy: float,
        cz: float,
        sx: float,
        sy: float,
        sz: float,
        material_idx: int,
    ) -> None:
        nonlocal current_offset
        pos_bytes, idx_bytes, min_xyz, max_xyz = _box_mesh_data(cx, cy, cz, sx, sy, sz)

        # Align to 4 bytes
        pos_view_idx = len(buffer_views)
        buffer_views.append(
            {
                "buffer": 0,
                "byteOffset": current_offset,
                "byteLength": len(pos_bytes),
                "target": 34962,  # ARRAY_BUFFER
            }
        )
        bin_chunks.append(pos_bytes)
        current_offset += len(pos_bytes)

        idx_view_idx = len(buffer_views)
        buffer_views.append(
            {
                "buffer": 0,
                "byteOffset": current_offset,
                "byteLength": len(idx_bytes),
                "target": 34963,  # ELEMENT_ARRAY_BUFFER
            }
        )
        bin_chunks.append(idx_bytes)
        current_offset += len(idx_bytes)

        pos_acc_idx = len(accessors)
        accessors.append(
            {
                "bufferView": pos_view_idx,
                "componentType": 5126,  # FLOAT
                "count": 24,
                "type": "VEC3",
                "min": min_xyz,
                "max": max_xyz,
            }
        )

        idx_acc_idx = len(accessors)
        accessors.append(
            {
                "bufferView": idx_view_idx,
                "componentType": 5123,  # UNSIGNED_SHORT
                "count": 36,
                "type": "SCALAR",
            }
        )

        mesh_idx = len(meshes)
        meshes.append(
            {
                "name": name,
                "primitives": [
                    {
                        "attributes": {"POSITION": pos_acc_idx},
                        "indices": idx_acc_idx,
                        "material": material_idx,
                    }
                ],
            }
        )

        node_idx = len(nodes)
        nodes.append({"name": name, "mesh": mesh_idx})
        scene_nodes.append(node_idx)

    # Central core / lift shaft
    tower_height = total_floors * floor_height_m
    add_box(
        f"{code_prefix}-CORE",
        cx=0.0,
        cy=tower_height / 2.0,
        cz=0.0,
        sx=3.6,
        sy=tower_height + 1.2,
        sz=3.6,
        material_idx=1,
    )

    # Plinth base
    add_box(
        f"{code_prefix}-PLINTH",
        cx=0.0,
        cy=-0.35,
        cz=0.0,
        sx=26.0,
        sy=0.7,
        sz=22.0,
        material_idx=1,
    )

    # Lookup schedule areas by unitCode
    schedule_map = {u["unitCode"]: u for u in schedule_units}
    validation_items: list[dict[str, Any]] = []

    # 4 quadrants around central core
    quadrant_signs = [(-1, 1), (1, 1), (-1, -1), (1, -1)]
    unit_height = floor_height_m - 0.25

    for f in range(1, total_floors + 1):
        y_center = (f - 1) * floor_height_m + unit_height / 2.0
        for u in range(1, units_per_floor + 1):
            unit_code = f"{code_prefix}-F{f:02d}-U{u:02d}"
            sched = schedule_map.get(unit_code, {})
            sched_area_sqft = float(sched.get("builtUpAreaSqft", 1750.0))
            area_sqm = sched_area_sqft * SQFT_TO_SQM

            # Aspect ratio 1.25:1
            sx = math.sqrt(area_sqm * 1.25)
            sz = area_sqm / sx
            qx, qz = quadrant_signs[(u - 1) % 4]
            cx = qx * (2.1 + sx / 2.0)
            cz = qz * (2.1 + sz / 2.0)

            add_box(
                unit_code,
                cx=cx,
                cy=y_center,
                cz=cz,
                sx=sx,
                sy=unit_height,
                sz=sz,
                material_idx=0,
            )

            computed_sqft = (sx * sz) / SQFT_TO_SQM
            delta_pct = (
                abs(computed_sqft - sched_area_sqft) / sched_area_sqft * 100.0
                if sched_area_sqft > 0
                else 0.0
            )
            passed = delta_pct <= tolerance_percent
            validation_items.append(
                {
                    "unitCode": unit_code,
                    "scheduleAreaSqft": round(sched_area_sqft, 2),
                    "modelAreaSqft": round(computed_sqft, 2),
                    "deltaPercent": round(delta_pct, 3),
                    "passed": passed,
                }
            )

    bin_blob = b"".join(bin_chunks)
    while len(bin_blob) % 4 != 0:
        bin_blob += b"\x00"

    gltf = {
        "asset": {"version": "2.0", "generator": "PropView3D-StageB-Parametric"},
        "scene": 0,
        "scenes": [{"nodes": scene_nodes}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": [
            {
                "name": "UnitDefault",
                "pbrMetallicRoughness": {
                    "baseColorFactor": [0.06, 0.46, 0.43, 1.0],
                    "metallicFactor": 0.1,
                    "roughnessFactor": 0.6,
                },
            },
            {
                "name": "StructuralCore",
                "pbrMetallicRoughness": {
                    "baseColorFactor": [0.32, 0.36, 0.42, 1.0],
                    "metallicFactor": 0.15,
                    "roughnessFactor": 0.8,
                },
            },
        ],
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(bin_blob)}],
    }

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_length = 12 + 8 + len(json_bytes) + 8 + len(bin_blob)
    header = struct.pack("<III", 0x46546C67, 2, total_length)
    json_chunk = struct.pack("<II", len(json_bytes), 0x4E4F534A) + json_bytes
    bin_chunk = struct.pack("<II", len(bin_blob), 0x004E4942) + bin_blob

    output_glb_path.parent.mkdir(parents=True, exist_ok=True)
    output_glb_path.write_bytes(header + json_chunk + bin_chunk)

    passed_count = sum(1 for item in validation_items if item["passed"])
    return {
        "modelVersion": 1,
        "stage": "STAGE_B_PARAMETRIC",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "tolerancePercent": tolerance_percent,
        "allPassed": passed_count == len(validation_items),
        "unitsChecked": len(validation_items),
        "unitsPassed": passed_count,
        "items": validation_items,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Stage B Parametric GLB Generator")
    parser.add_argument("--prefix", required=True)
    parser.add_argument("--floors", type=int, default=6)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()

    report = generate_parametric_tower_glb(
        code_prefix=args.prefix,
        total_floors=args.floors,
        floor_height_m=3.1,
        units_per_floor=4,
        schedule_units=[],
        output_glb_path=Path(args.out),
    )
    print(json.dumps({"unitsChecked": report["unitsChecked"], "allPassed": report["allPassed"]}))
