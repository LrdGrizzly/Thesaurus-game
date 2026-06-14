# Minimal English + Italian Vocabulary App

## Summary

This project is a free, local-first mobile/desktop PWA for English and Italian vocabulary and grammar practice. The visual direction is **Editorial Notebook**: quiet typography, thin dividers, restrained color cues, and a small muted-amber line flame for streaks.

All app data is designed to sync to the user-visible Google Drive folder:

```text
My Drive / Language learning
```

The app does not use Drive `appDataFolder`. It stores vocabulary, usage cards, imports, review logs, grammar progress, settings, and tombstones inside the selected `Language learning` folder.

## Core Model

- A vocabulary **entry** is the surface word or phrase.
- A **usage card** is the learnable/testable unit.
- One entry can have multiple usage cards when the same word has multiple grammatical or semantic uses.
- Review scheduling is per usage card, not per surface word.
- A word can drop to very low review frequency, but is not automatically removed from study. Manual archive is required.

## Implemented Features

- Local IndexedDB storage for entries, usage cards, imports, review events, settings, tombstones, grammar progress, and enrichment cache.
- Quick add flow for English and Italian words/phrases.
- Duplicate detection by normalized language + term.
- Multi-use enrichment from official APIs where available:
  - Free Dictionary API for English.
  - Wiktionary/MediaWiki API for English and Italian fallback enrichment.
- Usage cards preserve part of speech, definitions, examples, provenance, and independent SRS state.
- Practice flow tests due usage cards with definition recall, part-of-speech distinction, and sentence production.
- Grammar module with English parts of speech and Italian equivalents; can be disabled in settings.
- Desktop import flow for text/CSV and Kobo SQLite file selection.
- Google Drive settings for connecting OAuth and selecting/confirming `Language learning`.
- Export/import backup controls.

## Kobo SQLite Import

The import UI accepts `KoboReader.sqlite`. Browser-side SQLite parsing requires SQL.js. If `vendor/sql-wasm.js` and `vendor/sql-wasm.wasm` are present, the app uses them locally. Otherwise it attempts a public CDN fallback for SQL.js. Text/CSV imports work without SQL.js.

## Google Drive Sync

The app is local-first. IndexedDB is the immediate save layer; Drive is the remote replica.

Drive sync uses explicit object metadata:

- `id`
- `_v`
- `createdAt`
- `updatedAt`
- `deletedAt`
- `clientId`
- `revision`
- `sourceDevice`

The app stores Drive folder ID and token metadata locally. It provides a setup flow for the existing `Language learning` folder and creates app-owned JSON files inside it.

## Source Policy

- Official APIs are used first.
- Official-site scraping is not implemented generically.
- Every fetched definition/example stores provenance: source, URL, retrieval date, language, and access method.
- Enrichment preserves multiple parts of speech and senses instead of flattening a word to one meaning.

