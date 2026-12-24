from typing import List, Dict, Any

# Детерминированный словарь-классификатор ресурсов из текста образа
RESOURCE_KEYWORDS: Dict[str, List[str]] = {
    "бюджет": ["бюджет", "деньг", "финанс", "оплат", "стоим", "аренд", "цена", "договор", "покуп", "инвест"],
    "время": ["врем", "дедлайн", "срок", "ручн", "очеред", "долг", "быстр", "этап", "график"],
    "транспорт": ["транспорт", "перевоз", "груз", "логист", "вещи", "мебел", "коробк", "достав", "машин", "дорог"],
    "разработка": ["код", "sandbox", "api", "бот", "автопровер", "интерфейс", "кабинет", "мобильн", "push", "сервер", "платформ", "фронт", "бэк", "приложен"],
    "дизайн": ["дизайн", "геймиф", "мотивац", "рейтинг", "прогресс", "адаптив", "навигац", "ui", "ux"],
    "контент": ["контент", "pdf", "конспект", "теор", "материал", "практик", "тренажер", "тренажёр", "курс", "обучен"],
    "коммуникации": ["чат", "коммуникац", "поддержк", "вопрос", "уведомлен", "рассыл", "куратор", "наставник", "мессендж"],
}


def extract_resources_from_text(image: Dict[str, Any]) -> List[str]:
    """Автоматически извлекает ресурсные ограничения из названия, описания и смысловых тегов образа."""
    parts = [
        str(image.get("title", "")),
        str(image.get("description", "")),
        " ".join(image.get("semantic_tags", [])),
    ]
    text = " ".join(parts).lower()

    found = set()
    for resource_name, keywords in RESOURCE_KEYWORDS.items():
        if any(kw in text for kw in keywords):
            found.add(resource_name)

    return sorted(found)


def ensure_image_resources(images: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Для каждого образа: если resource_tags не заданы вручную, извлекает их автоматически из текста."""
    enriched: List[Dict[str, Any]] = []
    for img in images:
        copy_img = dict(img)
        manual_tags = copy_img.get("resource_tags") or []
        if not manual_tags:
            copy_img["resource_tags"] = extract_resources_from_text(copy_img)
        enriched.append(copy_img)
    return enriched
