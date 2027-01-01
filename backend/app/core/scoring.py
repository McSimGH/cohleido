from collections import defaultdict, deque
from typing import List, Dict, Any, Tuple, Optional


def stratify_dag_layers(
    node_ids: List[str],
    active_edges: List[Dict[str, Any]],
) -> Dict[str, int]:
    """Возвращает номер слоя DAG для каждого узла (longest-path depth от истоков)."""
    layers: Dict[str, int] = {nid: 0 for nid in node_ids}
    in_degree: Dict[str, int] = {nid: 0 for nid in node_ids}
    adj: Dict[str, List[str]] = defaultdict(list)

    for edge in sorted(active_edges, key=lambda e: (e["source_id"], e["target_id"])):
        u = edge["source_id"]
        v = edge["target_id"]
        if u in layers and v in layers:
            adj[u].append(v)
            in_degree[v] += 1

    queue: deque[str] = deque(nid for nid in sorted(node_ids) if in_degree[nid] == 0)
    while queue:
        u = queue.popleft()
        for v in sorted(adj[u]):
            if layers[v] < layers[u] + 1:
                layers[v] = layers[u] + 1
            in_degree[v] -= 1
            if in_degree[v] == 0:
                queue.append(v)

    return layers


def extract_goals_and_score(
    images: List[Dict[str, Any]],
    active_edges: List[Dict[str, Any]],
    alpha: float,
    beta: float,
    gamma: float,
    node_ids: Optional[List[str]] = None,
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], int, int, float]:
    """Извлекает цели gi из активных переходов, вычисляет ресурсные конфликты C/M,
    коэффициент когерентности K = 1 - C/M и приоритет P(gi) = α*w + β*S + γ*(1-c)."""
    img_by_id = {img["id"]: img for img in images}
    layers = stratify_dag_layers(
        node_ids if node_ids is not None else [img["id"] for img in images],
        active_edges,
    )

    goals: List[Dict[str, Any]] = []
    for idx, edge in enumerate(
        sorted(active_edges, key=lambda e: (e["source_id"], e["target_id"])), start=1
    ):
        u = img_by_id[edge["source_id"]]
        v = img_by_id[edge["target_id"]]
        resources = sorted(set(u["resource_tags"]) | set(v["resource_tags"]))
        maturity = v["status"] / 2.0  # нормировка статуса {0,1,2} -> [0, 1]
        goals.append({
            "id": f"g{idx}",
            "title": f"{u['title']} → {v['title']}",
            "source_id": u["id"],
            "target_id": v["id"],
            "layer": layers.get(v["id"], 0),
            "weight": round(edge["weight"], 6),
            "maturity_score": round(maturity, 6),
            "resources": resources,
            "conflict_degree": 0.0,
            "priority": 0.0,
            "rank": 0,
        })

    m = len(goals)
    total_pairs_M = m * (m - 1) // 2
    conflicts: List[Dict[str, Any]] = []
    conflict_counts = {g["id"]: 0 for g in goals}

    for i in range(m):
        for j in range(i + 1, m):
            shared = sorted(set(goals[i]["resources"]) & set(goals[j]["resources"]))
            if shared:
                conflicts.append({
                    "goal_a": goals[i]["id"],
                    "goal_b": goals[j]["id"],
                    "shared_resources": shared,
                })
                conflict_counts[goals[i]["id"]] += 1
                conflict_counts[goals[j]["id"]] += 1

    conflict_pairs_C = len(conflicts)
    coherence_K = 1.0 if total_pairs_M == 0 else round(1.0 - (conflict_pairs_C / total_pairs_M), 6)

    for g in goals:
        c_i = 0.0 if m <= 1 else conflict_counts[g["id"]] / (m - 1)
        priority = alpha * g["weight"] + beta * g["maturity_score"] + gamma * (1.0 - c_i)
        g["conflict_degree"] = round(c_i, 6)
        g["priority"] = round(priority, 6)

    goals.sort(key=lambda g: (-g["priority"], g["id"]))
    for rank, g in enumerate(goals, start=1):
        g["rank"] = rank

    return goals, conflicts, total_pairs_M, conflict_pairs_C, coherence_K