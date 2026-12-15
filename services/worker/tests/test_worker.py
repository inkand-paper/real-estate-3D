from pathlib import Path
import pytest
from stage_b_parametric import generate_parametric_tower_glb
from stage_a_ingest import validate_glb_file


def test_parametric_generator_and_stage_a_validator(tmp_path: Path) -> None:
    out_glb = tmp_path / "tower.glb"
    schedule = [
        {"unitCode": "TST-T1-F01-U01", "builtUpAreaSqft": 1800},
        {"unitCode": "TST-T1-F01-U02", "builtUpAreaSqft": 1800},
        {"unitCode": "TST-T1-F01-U03", "builtUpAreaSqft": 1500},
        {"unitCode": "TST-T1-F01-U04", "builtUpAreaSqft": 1500},
    ]
    report = generate_parametric_tower_glb(
        code_prefix="TST-T1",
        total_floors=2,
        floor_height_m=3.1,
        units_per_floor=4,
        schedule_units=schedule,
        output_glb_path=out_glb,
    )

    assert report["allPassed"] is True
    assert report["unitsChecked"] == 8

    validation = validate_glb_file(
        out_glb,
        expected_unit_codes=["TST-T1-F01-U01", "TST-T1-F02-U04"],
    )
    assert validation["valid"] is True
    assert validation["missingUnitCodes"] == []


def test_malformed_file_rejected(tmp_path: Path) -> None:
    bad_file = tmp_path / "malicious.glb"
    bad_file.write_bytes(b"NOT_A_GLB_FILE_EXPLOIT_PAYLOAD_123456")

    with pytest.raises(ValueError):
        validate_glb_file(bad_file)
