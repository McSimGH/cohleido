from typing import List, Tuple, Dict, Any


def jaccard_similarity(tags_u: List[str], tags_v: List[str]) -> float:
    set_u = set(tags_u)
    set_v = set(tags_v)
    union = set_u | set_v
    if not union:
        return 0.0
    return len(set_u & set_v) / len(union)


def build_candidate_edges(images: List[Dict[str, Any]], tau: float) -> List[Dict[str, Any]]:
    """Строит ориентированные рёбра u -> v для пар с прогрессом статуса (s_u < s_v)
    и весом Жаккара w(u, v) >= tau."""
    sorted_images = sorted(images, key=lambda x: (x["status"], x["id"]))
    edges = []
    for u in sorted_images:
        for v in sorted_images:
            if u["status"] < v["status"]:
                w = jaccard_similarity(u["semantic_tags"], v["semantic_tags"])
                if w >= tau:
                    edges.append({
                        "source_id": u["id"],
                        "target_id": v["id"],
                        "weight": round(w, 6),
                        "is_broken": False,
                    })
    return sorted(edges, key=lambda e: (e["source_id"], e["target_id"]))
