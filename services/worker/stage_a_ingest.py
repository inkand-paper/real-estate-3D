"""
Stage A: Sandboxed Model Ingest Validator.
Validates GLB binary headers, size bounds, JSON chunk integrity, and unit node tags.
"""

from __future__ import annotations

import json
import struct
from pathlib import Path
from typing import Any

MAX_GLB_BYTES = 25 * 1024 * 1024  # 25 MB upload limit
GLB_MAGIC = 0x46546C67  # "glTF"


def validate_glb_file(glb_path: Path, expected_unit_codes: list[str] | None = None) -> dict[str, Any]:
    if not glb_path.exists():
        raise ValueError("File does not exist")

    size = glb_path.stat().st_size
    if size < 20 or size > MAX_GLB_BYTES:
        raise ValueError(f"Invalid GLB size: {size} bytes")

    raw = glb_path.read_bytes()
    magic, version, declared_len = struct.unpack("<III", raw[:12])
    if magic != GLB_MAGIC or version != 2:
        raise ValueError("Invalid glTF 2.0 binary header")
    if declared_len != size:
        raise ValueError("GLB declared length mismatch")

    json_len, json_type = struct.unpack("<II", raw[12:20])
    if json_type != 0x4E4F534A:
        raise ValueError("Missing JSON chunk in GLB")

    gltf = json.loads(raw[20 : 20 + json_len].decode("utf-8"))
    node_names = [n.get("name", "") for n in gltf.get("nodes", [])]

    missing_units: list[str] = []
    if expected_unit_codes:
        node_set = set(node_names)
        missing_units = [code for code in expected_unit_codes if code not in node_set]

    return {
        "valid": True,
        "sizeBytes": size,
        "nodeCount": len(node_names),
        "meshCount": len(gltf.get("meshes", [])),
        "missingUnitCodes": missing_units,
    }
