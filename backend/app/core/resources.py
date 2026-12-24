import math
import os
import re
from abc import ABC, abstractmethod
from collections import Counter
from typing import List, Dict, Any

try:
    import pymorphy3
    _MORPH = pymorphy3.MorphAnalyzer()
except Exception:
    _MORPH = None

STOP_WORDS = {
    "и", "в", "во", "не", "что", "он", "на", "я", "с", "со", "как", "а", "то", "все", "она",
    "так", "его", "но", "да", "ты", "к", "у", "же", "вы", "за", "бы", "по", "только", "ее",
    "мне", "было", "вот", "от", "меня", "еще", "нет", "о", "из", "ему", "теперь", "когда",
    "даже", "ну", "вдруг", "ли", "если", "уже", "или", "ни", "быть", "был", "него", "до",
    "the", "and", "for", "with", "that", "this", "from", "are", "was", "were", "have", "has",
}


class BaseResourceExtractor(ABC):
    """Базовый интерфейс извлечения ресурсов/сущностей из корпуса образов."""

    @abstractmethod
    def extract_batch(self, images: List[Dict[str, Any]], top_k: int = 4) -> List[List[str]]:
        raise NotImplementedError


class MorphologyTfidfExtractor(BaseResourceExtractor):
    """v1: Детерминированное извлечение существительных (pymorphy3) + TF-IDF по корпусу карточек."""

    def _tokenize_nouns(self, text: str) -> List[str]:
        raw_tokens = re.findall(r"[a-zA-Zа-яА-ЯёЁ0-9_]{3,}", text.lower())
        result: List[str] = []
        for tok in raw_tokens:
            if tok in STOP_WORDS:
                continue
            # Английские и технические токены оставляем как есть
            if re.fullmatch(r"[a-z0-9_]+", tok):
                result.append(tok)
                continue
            if _MORPH is not None:
                parsed = _MORPH.parse(tok)[0]
                if "NOUN" in parsed.tag:
                    result.append(parsed.normal_form)
            else:
                result.append(tok)
        return result

    def extract_batch(self, images: List[Dict[str, Any]], top_k: int = 4) -> List[List[str]]:
        docs_tokens: List[List[str]] = []
        for img in images:
            text = " ".join([
                str(img.get("title", "")),
                str(img.get("description", "")),
                " ".join(img.get("semantic_tags", [])),
            ])
            docs_tokens.append(self._tokenize_nouns(text))

        n_docs = len(docs_tokens)
        if n_docs == 0:
            return []

        df: Counter = Counter()
        for tokens in docs_tokens:
            for term in set(tokens):
                df[term] += 1

        extracted: List[List[str]] = []
        for tokens in docs_tokens:
            if not tokens:
                extracted.append([])
                continue
            tf = Counter(tokens)
            total = len(tokens)
            scores = {}
            for term, count in tf.items():
                idf = math.log((1 + n_docs) / (1 + df[term])) + 1.0
                scores[term] = (count / total) * idf
            ranked = sorted(scores.items(), key=lambda x: (-x[1], x[0]))
            extracted.append([term for term, _ in ranked[:top_k]])

        return extracted


def get_resource_extractor() -> BaseResourceExtractor:
    """Фабрика провайдеров. Переменная окружения RESOURCE_EXTRACTOR:
    - morphology (по умолчанию, v1: pymorphy3 + TF-IDF)
    - embeddings (задел под v2: sentence-transformers)
    - llm (задел под v3: локальная LLM / Ollama)
    """
    provider = os.getenv("RESOURCE_EXTRACTOR", "morphology").strip().lower()
    if provider == "morphology":
        return MorphologyTfidfExtractor()
    # На текущем этапе MVP остальные провайдеры прозрачно откатываются на morphology
    return MorphologyTfidfExtractor()


def ensure_image_resources(images: List[Dict[str, Any]], top_k: int = 4) -> List[Dict[str, Any]]:
    """Для каждого образа: если resource_tags не заданы вручную, извлекает их автоматически."""
    extractor = get_resource_extractor()
    auto_batch = extractor.extract_batch(images, top_k=top_k)

    enriched: List[Dict[str, Any]] = []
    for img, auto_tags in zip(images, auto_batch):
        copy_img = dict(img)
        manual_tags = copy_img.get("resource_tags") or []
        if not manual_tags:
            copy_img["resource_tags"] = sorted(set(auto_tags))
        enriched.append(copy_img)
    return enriched
