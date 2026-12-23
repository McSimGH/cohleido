import datetime
from sqlalchemy import Column, Integer, String, Float, Boolean, ForeignKey, DateTime, Text
from sqlalchemy.orm import relationship
from app.db.session import Base


class AnalysisRun(Base):
    __tablename__ = "ANALYSIS_RUNS"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    tau = Column(Float, nullable=False)
    alpha = Column(Float, nullable=False)
    beta = Column(Float, nullable=False)
    gamma = Column(Float, nullable=False)
    total_pairs_m = Column(Integer, nullable=False)
    conflict_pairs_c = Column(Integer, nullable=False)
    coherence_k = Column(Float, nullable=False)
    sequence_json = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    images = relationship("ImageRecord", back_populates="run", cascade="all, delete-orphan")
    edges = relationship("EdgeRecord", back_populates="run", cascade="all, delete-orphan")
    goals = relationship("GoalRecord", back_populates="run", cascade="all, delete-orphan")
    conflicts = relationship("ResourceConflictRecord", back_populates="run", cascade="all, delete-orphan")


class ImageRecord(Base):
    __tablename__ = "IMAGES"

    id = Column(Integer, primary_key=True, index=True)
    run_id = Column(Integer, ForeignKey("ANALYSIS_RUNS.id"), nullable=False, index=True)
    image_code = Column(String(64), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, default="")
    semantic_tags_json = Column(Text, nullable=False)
    resource_tags_json = Column(Text, nullable=False)
    status = Column(Integer, nullable=False)

    run = relationship("AnalysisRun", back_populates="images")


class EdgeRecord(Base):
    __tablename__ = "EDGES"

    id = Column(Integer, primary_key=True, index=True)
    run_id = Column(Integer, ForeignKey("ANALYSIS_RUNS.id"), nullable=False, index=True)
    source_code = Column(String(64), nullable=False)
    target_code = Column(String(64), nullable=False)
    weight = Column(Float, nullable=False)
    is_broken = Column(Boolean, default=False, nullable=False)

    run = relationship("AnalysisRun", back_populates="edges")


class GoalRecord(Base):
    __tablename__ = "GOALS"

    id = Column(Integer, primary_key=True, index=True)
    run_id = Column(Integer, ForeignKey("ANALYSIS_RUNS.id"), nullable=False, index=True)
    goal_code = Column(String(64), nullable=False)
    title = Column(String(255), nullable=False)
    source_code = Column(String(64), nullable=False)
    target_code = Column(String(64), nullable=False)
    weight = Column(Float, nullable=False)
    maturity_score = Column(Float, nullable=False)
    conflict_degree = Column(Float, nullable=False)
    priority = Column(Float, nullable=False)
    rank = Column(Integer, nullable=False)
    resources_json = Column(Text, nullable=False)

    run = relationship("AnalysisRun", back_populates="goals")


class ResourceConflictRecord(Base):
    __tablename__ = "RESOURCE_CONFLICTS"

    id = Column(Integer, primary_key=True, index=True)
    run_id = Column(Integer, ForeignKey("ANALYSIS_RUNS.id"), nullable=False, index=True)
    goal_a = Column(String(64), nullable=False)
    goal_b = Column(String(64), nullable=False)
    shared_resources_json = Column(Text, nullable=False)

    run = relationship("AnalysisRun", back_populates="conflicts")
