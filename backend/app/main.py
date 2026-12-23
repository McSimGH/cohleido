import json
import os
from pathlib import Path
from typing import List
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.db.session import engine, Base, get_db
from app.db.models import AnalysisRun, ImageRecord, EdgeRecord, GoalRecord, ResourceConflictRecord
from app.schemas.models import AnalysisRequest, AnalysisResultOut, AnalysisParams
from app.core.pipeline import run_cohleidoscope_pipeline

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Cohleidoscope API",
    description="Автономная система построения когерентного ряда целей на основе секвенции образов",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "cohleidoscope"}


@app.get("/api/seed/{case_name}")
def get_seed_case(case_name: str):
    data_dir = Path(__file__).resolve().parent.parent / "data"
    mapping = {
        "edtech": "seed_edtech.json",
        "relocation": "seed_relocation.json",
    }
    if case_name not in mapping:
        raise HTTPException(status_code=404, detail="Кейс не найден. Доступны: edtech, relocation")
    with open(data_dir / mapping[case_name], "r", encoding="utf-8") as f:
        return json.load(f)


@app.post("/api/analyze", response_model=AnalysisResultOut)
def analyze(req: AnalysisRequest, db: Session = Depends(get_db)):
    images_dicts = [img.model_dump() for img in req.images]
    p = req.params
    result = run_cohleidoscope_pipeline(
        images=images_dicts,
        tau=p.tau,
        alpha=p.alpha,
        beta=p.beta,
        gamma=p.gamma,
    )

    run = AnalysisRun(
        name=req.name,
        tau=p.tau,
        alpha=p.alpha,
        beta=p.beta,
        gamma=p.gamma,
        total_pairs_m=result["total_pairs_M"],
        conflict_pairs_c=result["conflict_pairs_C"],
        coherence_k=result["coherence_K"],
        sequence_json=json.dumps(result["sequence"], ensure_ascii=False),
    )
    db.add(run)
    db.flush()

    for img in images_dicts:
        db.add(ImageRecord(
            run_id=run.id,
            image_code=img["id"],
            title=img["title"],
            description=img["description"],
            semantic_tags_json=json.dumps(img["semantic_tags"], ensure_ascii=False),
            resource_tags_json=json.dumps(img["resource_tags"], ensure_ascii=False),
            status=img["status"],
        ))

    for e in result["edges"] + result["broken_edges"]:
        db.add(EdgeRecord(
            run_id=run.id,
            source_code=e["source_id"],
            target_code=e["target_id"],
            weight=e["weight"],
            is_broken=e["is_broken"],
        ))

    for g in result["goals"]:
        db.add(GoalRecord(
            run_id=run.id,
            goal_code=g["id"],
            title=g["title"],
            source_code=g["source_id"],
            target_code=g["target_id"],
            weight=g["weight"],
            maturity_score=g["maturity_score"],
            conflict_degree=g["conflict_degree"],
            priority=g["priority"],
            rank=g["rank"],
            resources_json=json.dumps(g["resources"], ensure_ascii=False),
        ))

    for c in result["conflicts"]:
        db.add(ResourceConflictRecord(
            run_id=run.id,
            goal_a=c["goal_a"],
            goal_b=c["goal_b"],
            shared_resources_json=json.dumps(c["shared_resources"], ensure_ascii=False),
        ))

    db.commit()
    db.refresh(run)

    return AnalysisResultOut(
        run_id=run.id,
        name=req.name,
        params=p,
        **result,
    )


@app.get("/api/runs")
def list_runs(db: Session = Depends(get_db)):
    runs = db.query(AnalysisRun).order_by(AnalysisRun.id.desc()).limit(20).all()
    return [
        {
            "id": r.id,
            "name": r.name,
            "coherence_K": r.coherence_k,
            "total_pairs_M": r.total_pairs_m,
            "conflict_pairs_C": r.conflict_pairs_c,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in runs
    ]


frontend_dir = Path(__file__).resolve().parent.parent.parent / "frontend"
if frontend_dir.exists():
    app.mount("/static", StaticFiles(directory=str(frontend_dir)), name="static")

    @app.get("/")
    def serve_index():
        return FileResponse(str(frontend_dir / "index.html"))
