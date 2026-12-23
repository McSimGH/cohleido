from typing import List, Optional
from pydantic import BaseModel, Field, field_validator, model_validator


class ImageCardIn(BaseModel):
    id: str = Field(..., min_length=1, description="Уникальный идентификатор образа")
    title: str = Field(..., min_length=1, description="Название образа")
    description: str = Field(default="", description="Краткое описание состояния")
    semantic_tags: List[str] = Field(..., description="Смысловые теги Ti (непустой список)")
    resource_tags: List[str] = Field(default_factory=list, description="Ресурсные теги Ri")
    status: int = Field(..., ge=0, le=2, description="0=проблема, 1=промежуточное, 2=целевое")

    @field_validator("semantic_tags")
    @classmethod
    def check_semantic_tags_not_empty(cls, v: List[str]) -> List[str]:
        cleaned = sorted({t.strip().lower() for t in v if t and t.strip()})
        if not cleaned:
            raise ValueError("Список смысловых тегов Ti не может быть пустым")
        return cleaned

    @field_validator("resource_tags")
    @classmethod
    def normalize_resource_tags(cls, v: List[str]) -> List[str]:
        return sorted({t.strip().lower() for t in v if t and t.strip()})


class AnalysisParams(BaseModel):
    tau: float = Field(default=0.20, ge=0.0, le=1.0, description="Порог фильтрации Жаккара τ")
    alpha: float = Field(default=0.40, ge=0.0, le=1.0, description="Вес связности α")
    beta: float = Field(default=0.30, ge=0.0, le=1.0, description="Вес зрелости цели β")
    gamma: float = Field(default=0.30, ge=0.0, le=1.0, description="Вес бесконфликтности γ")

    @model_validator(mode="after")
    def check_weights_sum(self) -> "AnalysisParams":
        total = self.alpha + self.beta + self.gamma
        if abs(total - 1.0) > 1e-6:
            raise ValueError(f"Сумма весов α + β + γ должна быть равна 1.0 (получено {total:.4f})")
        return self


class AnalysisRequest(BaseModel):
    name: str = Field(default="Запуск анализа", description="Название расчёта / кейса")
    images: List[ImageCardIn] = Field(..., min_length=2)
    params: AnalysisParams = Field(default_factory=AnalysisParams)

    @model_validator(mode="after")
    def check_unique_ids(self) -> "AnalysisRequest":
        ids = [img.id for img in self.images]
        if len(ids) != len(set(ids)):
            raise ValueError("Идентификаторы образов (id) должны быть уникальными")
        return self


class EdgeOut(BaseModel):
    source_id: str
    target_id: str
    weight: float
    is_broken: bool = False


class GoalOut(BaseModel):
    id: str
    title: str
    source_id: str
    target_id: str
    weight: float
    maturity_score: float
    conflict_degree: float
    priority: float
    resources: List[str]
    rank: int


class ConflictOut(BaseModel):
    goal_a: str
    goal_b: str
    shared_resources: List[str]


class AnalysisResultOut(BaseModel):
    run_id: Optional[int] = None
    name: str
    params: AnalysisParams
    sequence: List[str]
    edges: List[EdgeOut]
    broken_edges: List[EdgeOut]
    goals: List[GoalOut]
    conflicts: List[ConflictOut]
    total_pairs_M: int
    conflict_pairs_C: int
    coherence_K: float
