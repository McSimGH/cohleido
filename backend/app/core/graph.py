from typing import List, Dict, Any, Tuple
import networkx as nx


def break_cycles_and_sort(
    node_ids: List[str],
    edges: List[Dict[str, Any]],
) -> Tuple[List[str], List[Dict[str, Any]], List[Dict[str, Any]]]:
    """Детерминированно разрывает циклы удалением ребра минимального веса
    (с сохранением флага is_broken=True) и выполняет топологическую сортировку Кана."""
    G = nx.DiGraph()
    for nid in sorted(node_ids):
        G.add_node(nid)

    edge_map = {}
    for e in sorted(edges, key=lambda x: (x["source_id"], x["target_id"])):
        copy_e = dict(e)
        copy_e["is_broken"] = False
        G.add_edge(copy_e["source_id"], copy_e["target_id"], weight=copy_e["weight"])
        edge_map[(copy_e["source_id"], copy_e["target_id"])] = copy_e

    broken_edges: List[Dict[str, Any]] = []
    while not nx.is_directed_acyclic_graph(G):
        cycle = nx.find_cycle(G, orientation="original")
        cycle_keys = [(u, v) for u, v, _ in cycle]
        # Детерминированный выбор минимального по весу ребра, при равенстве — лексикографически
        min_key = min(cycle_keys, key=lambda k: (edge_map[k]["weight"], k[0], k[1]))
        G.remove_edge(*min_key)
        edge_map[min_key]["is_broken"] = True
        broken_edges.append(edge_map[min_key])

    # Алгоритм Кана с лексикографическим порядком при равной нулевой входной степени
    sequence = list(nx.lexicographical_topological_sort(G))
    active_edges = [
        edge_map[k] for k in sorted(edge_map.keys()) if not edge_map[k]["is_broken"]
    ]
    return sequence, active_edges, broken_edges
