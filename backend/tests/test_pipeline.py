import json
from pathlib import Path
import pytest
from pydantic import ValidationError

from app.schemas.models import ImageCardIn, AnalysisParams
from app.core.pipeline import run_cohleidoscope_pipeline
from app.core.graph import break_cycles_and_sort


DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def test_invariants_empty_semantic_tags():
    with pytest.raises(ValidationError):
        ImageCardIn(id="bad", title="Bad", semantic_tags=[], resource_tags=[], status=0)


def test_invariants_weights_sum():
    with pytest.raises(ValidationError):
        AnalysisParams(tau=0.2, alpha=0.5, beta=0.5, gamma=0.5)


def test_cycle_breaking_deterministic():
    nodes = ["a", "b", "c"]
    edges = [
        {"source_id": "a", "target_id": "b", "weight": 0.8},
        {"source_id": "b", "target_id": "c", "weight": 0.3},
        {"source_id": "c", "target_id": "a", "weight": 0.6},
    ]
    seq, active, broken = break_cycles_and_sort(nodes, edges)
    assert len(seq) == 3
    assert len(broken) == 1
    assert broken[0]["source_id"] == "b" and broken[0]["target_id"] == "c"
    assert broken[0]["is_broken"] is True
    assert len(active) == 2


def test_edtech_determinism():
    with open(DATA_DIR / "seed_edtech.json", "r", encoding="utf-8") as f:
        seed = json.load(f)
    res1 = run_cohleidoscope_pipeline(seed["images"], **seed["params"])
    res2 = run_cohleidoscope_pipeline(seed["images"], **seed["params"])
    assert json.dumps(res1, sort_keys=True) == json.dumps(res2, sort_keys=True)
    assert len(res1["sequence"]) == 10
    assert len(res1["goals"]) > 0
    assert 0.0 <= res1["coherence_K"] <= 1.0


def test_relocation_case_coherence():
    with open(DATA_DIR / "seed_relocation.json", "r", encoding="utf-8") as f:
        seed = json.load(f)
    res = run_cohleidoscope_pipeline(seed["images"], **seed["params"])
    assert len(res["sequence"]) == 5
    assert res["conflict_pairs_C"] > 0
