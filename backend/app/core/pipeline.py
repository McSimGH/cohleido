from typing import List, Dict, Any
from app.core.resources import ensure_image_resources
from app.core.jaccard import build_candidate_edges
from app.core.graph import break_cycles_and_sort
from app.core.scoring import extract_goals_and_score


def run_cohleidoscope_pipeline(
    images: List[Dict[str, Any]],
    tau: float = 0.20,
    alpha: float = 0.40,
    beta: float = 0.30,
    gamma: float = 0.30,
) -> Dict[str, Any]:
    """Чистый, детерминированный и изолированный расчётный конвейер Cohleidoscope."""
    enriched_images = ensure_image_resources(images)
    node_ids = [img["id"] for img in enriched_images]
    candidate_edges = build_candidate_edges(enriched_images, tau=tau)
    sequence, active_edges, broken_edges = break_cycles_and_sort(node_ids, candidate_edges)
    goals, conflicts, total_pairs_M, conflict_pairs_C, coherence_K = extract_goals_and_score(
        images=enriched_images,
        active_edges=active_edges,
        alpha=alpha,
        beta=beta,
        gamma=gamma,
    )
    return {
        "sequence": sequence,
        "edges": active_edges,
        "broken_edges": broken_edges,
        "goals": goals,
        "conflicts": conflicts,
        "total_pairs_M": total_pairs_M,
        "conflict_pairs_C": conflict_pairs_C,
        "coherence_K": coherence_K,
    }
