# Versioned tag catalog

Keep Paragon’s reusable tag definitions in a versioned JSON file in the repository. Each entry has a name and a category, such as **Twister (Genre)**. Add entries in any order.

Have the Laravel seeder load the catalog into Postgres during `php artisan migrate:fresh --seed`. Match entries by category and normalized name so rerunning the seeder reuses existing tags. Postgres serves tag lookups and filtering during normal use.

When a file upload discovers a new tag in its metadata, save that definition to the versioned catalog if it should survive a development reset. Keep catalog entries available for reuse even when no files currently use them.

File-to-tag assignments are stored separately in Postgres. Reprocessing files can rebuild automatic assignments. Manual assignments need their original assignment data to be restored.

## Automatic visual tagging

Run CLIP and WD Tagger together on images and sampled video frames. Map their suggestions to the same Paragon tag IDs, merge duplicates, and retain which models supported each tag.

## Additional ONNX models

- **Audio Spectrogram Transformer** suggests tags for sounds such as applause, barking, and music in audio and video files. [ONNX build](https://huggingface.co/Xenova/ast-finetuned-audioset-10-10-0.4593/tree/main/onnx)
- **Silero VAD** identifies the speech intervals in a recording so Whisper can focus on those sections. [ONNX build](https://huggingface.co/onnx-community/silero-vad)
- **Docling Heron** identifies page regions such as headings and tables so Paragon can keep OCR text in reading order on scanned pages. [ONNX build](https://huggingface.co/docling-project/docling-layout-heron-onnx)
