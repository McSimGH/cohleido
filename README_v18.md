# Обновление материалов ВКР Cohleidoscope (v18)

Этот архив содержит обновлённые файлы для замены в репозитории `P:\cohleidoscope` (ветка `develop` или рабочая ветка `docs/thesis`).

## Что изменилось

1. **Новый слайд 8** (`docs/thesis/slides/Slide_08_DevRules_Structure.pptx`):
   - Объединяет и заменяет прежние слайды **8** (интерфейс) и **9** (структура проекта).
   - Посвящён инженерным практикам: Spec-Driven Development (`DRAFT -> APPROVED -> IN_PROGRESS -> VERIFIED`), модели ветвления Git (`main`, `develop`, `spec/SPEC-XXX`) и структуре репозитория.
   - Сам веб-интерфейс и пользовательский сценарий перенесены в видеодемонстрацию.

2. **Обновлённый текст доклада** (`docs/thesis/speech/Doklad_text.docx`, версия **v18**):
   - Синхронизирован с обновлённой **15-слайдовой** структурой презентации.
   - Старые `[Слайд 8]` и `[Слайд 9]` заменены одним новым блоком `[Слайд 8]` с плавным переходом к видеодемонстрации.
   - Последующие слайды перенумерованы со сдвигом на один номер назад (бывшие 10–16 стали 9–15).

## Как применить изменения

1. Распакуйте архив в корень репозитория с заменой файлов:
   ```powershell
   Expand-Archive -Path .\cohleidoscope_thesis_v18_bundle.zip -DestinationPath P:\cohleidoscope -Force
   ```
2. В основной презентации удалите старые слайды **8** и **9** и вставьте на их место слайд из `docs/thesis/slides/Slide_08_DevRules_Structure.pptx`.
3. Зафиксируйте изменения в Git:
   ```powershell
   git add docs/thesis/ README_v18.md
   git commit -m "docs(thesis): merge slides 8-9 into dev rules & structure slide, sync speech v18"
   ```
