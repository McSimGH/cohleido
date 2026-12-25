"""Оркестратор расчётного конвейера Cohleidoscope.

Объединяет все этапы вычислений в единую детерминированную функцию
без побочных эффектов (без обращений к БД и сети).
"""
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
    """Запускает полный детерминированный расчётный конвейер Cohleidoscope.

    Этапы:
      1. Автоматическое извлечение ресурсов (`ensure_image_resources`) для карточек
         без ручных `resource_tags`.
      2. Построение ориентированных рёбер-кандидатов по мере Жаккара с порогом `tau`.
      3. Разрыв циклов удалением минимального по весу ребра и топологическая сортировка Кана.
      4. Извлечение целей-переходов, подсчёт конфликтов `C/M`, когерентности `K = 1 - C/M`
         и ранжирование по приоритету `P(g_i) = alpha*w + beta*S + gamma*(1 - c_i)`.

    Args:
        images: Список словарей карточек образов.
        tau: Порог фильтрации Жаккара в диапазоне [0, 1].
        alpha: Вес связности перехода.
        beta: Вес зрелости целевого состояния.
        gamma: Вес бесконфликтности по ресурсам.

    Returns:
        Словарь с последовательностью узлов, активными и разорванными рёбрами,
        ранжированными целями, списком конфликтов и метриками `M`, `C`, `K`.
    """
    enriched_images = ensure_image_resources(images)
    node_ids = [img["id"] for img in enriched_images]

    # Формируем граф смысловых переходов между состояниями s_u < s_v
    candidate_edges = build_candidate_edges(enriched_images, tau=tau)

    # Приводим граф к DAG и получаем канонический порядок узлов
    sequence, active_edges, broken_edges = break_cycles_and_sort(node_ids, candidate_edges)

    # Превращаем активные рёбра в цели, считаем конфликты ресурсов и приоритеты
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
