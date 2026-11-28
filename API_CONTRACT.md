# Köprü API contract (frontend ⇄ backend)

Backend: `http://localhost:5080`. Vite dev server (5173) proxies `/api`, `/signs`, `/pictograms` to it.
All JSON is camelCase. Every URL the backend returns (`pictogramUrl`, `signVideoUrl`) is either
relative (`/pictograms/123.png`, `/signs/kitap.mp4`) or null — use as-is in `<img src>` / `<video src>`.

Errors: non-2xx with `{ "error": "Türkçe mesaj" }`.

## Students
- `GET /api/students` → `StudentSummary[]`
  `{ id, name, readingLevelBand, interest, estimatedVocabulary, counts: { new, learning, learned } }`
- `POST /api/students` `{ name, readingLevelBand, interest? }` → `StudentSummary`
- `GET /api/students/{id}/profile` → `{ student: StudentSummary, words: [{ lemma, pKnown, status: "New"|"Learning"|"Learned", band, glossEn, pictogramUrl }] }`
- `GET /api/students/{id}/adapted` → `[{ id, sourceTextId, title, newWordRatio, passedValidation, createdAt }]` (newest first)

## Placement
- `POST /api/placement/{studentId}/start` → `PlacementStep`
- `POST /api/placement/{studentId}/answer` `{ lemma, chosenLemma }` → `PlacementStep`
- `PlacementStep`:
  `{ done: false, lastCorrect: bool|null, question: { lemma, band, options: [{ lemma, label, pictogramUrl }] }, progress: { answered, currentBand, maxBand: 6 } }`
  or `{ done: true, lastCorrect, summary: { highestPassedBand, estimatedVocabulary, correct, total } }`

## Texts & adaptation
- `POST /api/texts` multipart (`image` file field) **or** JSON `{ text }` → `{ sourceTextId, originalText, keyLemmas: string[] }`
- `PUT /api/texts/{id}` `{ text }` → same shape (key lemmas recomputed)
- `GET /api/texts/{id}` → same shape
- `POST /api/texts/{id}/adapt` `{ studentIds: number[] }` → `AdaptedTextDto[]`
- `GET /api/texts/{id}/adapted` → `AdaptedTextDto[]`
- `GET /api/adapted/{id}` → `AdaptedTextDto`
- `GET /api/texts/latest` → same as GET /api/texts/{id} for the newest text (404 if none)

`AdaptedTextDto`:
```json
{
  "id": 1, "sourceTextId": 1, "studentId": 2, "studentName": "Ece", "readingLevelBand": 3, "interest": null,
  "title": "...", "newWordRatio": 0.08, "attempts": 2, "passedValidation": true, "createdAt": "...",
  "sentences": [{ "tokens": [
    { "text": "Ayşe", "lemma": "ayşe", "isWord": true, "isNew": false, "isProperNoun": true, "isStopword": false, "pictogramUrl": null, "signVideoUrl": null },
    { "text": ".", "isWord": false }
  ]}],
  "newWords": [{ "lemma": "kütüphane", "surface": "kütüphaneye", "glossEn": "library", "pictogramUrl": "...", "signVideoUrl": "...", "hasSignTemplate": true }],
  "questions": [{ "question": "...", "targetLemma": "...", "options": [{ "lemma": "...", "label": "...", "pictogramUrl": "..." }] }]
}
```
(no `correctLemma` — answers are checked server-side)

## Student interaction
- `POST /api/events/tap` `{ adaptedTextId, studentId, lemma }` → `{ lemma, pKnown, status }`
- `POST /api/adapted/{id}/answers` `{ studentId, answers: [{ questionIndex, chosenLemma }] }` →
  `{ results: [{ questionIndex, correct, correctLemma }], correctCount, total }`
  (frontend may send one answer per call for instant feedback; `correctLemma` is returned only after answering)
- `GET /api/adapted/{id}/wordcheck?studentId=` → `{ items: [{ lemma, surface, glossEn, pictogramUrl, signVideoUrl, hasSignTemplate, options: [{ lemma, label, pictogramUrl }] }] }`
  (`options` = 4 pictogram choices incl. the correct one, for the no-template / no-camera fallback)
- `POST /api/adapted/{id}/wordcheck/answer` `{ studentId, lemma, chosenLemma }` → `{ correct, pKnown }`

## Signs
- `GET /api/signs/library` → `[{ lemma, videoUrl|null, templateCount }]` (manifest lemmas + any lemma with templates)
- `POST /api/signs/verify` `{ studentId?, lemma, frames: Frame[] }` →
  `{ accepted, score, dTarget, nearestOtherLemma, dOther, threshold }` (`dOther`/`nearestOtherLemma` may be null)
- `POST /api/signs/templates` `{ lemma, source: "Webcam"|"Video", frames: Frame[] }` → `{ id, lemma, frameCount }`
- `GET /api/signs/templates` → `[{ lemma, count, templates: [{ id, source, frameCount, createdAt }] }]`
- `DELETE /api/signs/templates/{id}` → 204
- `GET /api/signs/calibration` → `[{ lemma, templateCount, intraMean, nearestOtherLemma, interMin, threshold, isManual }]`
- `PUT /api/signs/calibration/{lemma}` `{ threshold }` (null clears manual override) → row as above

`Frame`: `{ t: seconds, pose: [[x,y,z,visibility]] (9 points: MediaPipe pose idx 0,11,12,13,14,15,16,23,24 in that order), leftHand: [[x,y,z]]x21 | null, rightHand: [[x,y,z]]x21 | null }`
Coordinates are raw normalized MediaPipe image coords of the **un-mirrored** camera frame.

## Reports
- `GET /api/reports/students/{id}` →
  `{ student: StudentSummary, comprehension: [{ adaptedTextId, title, createdAt, correct, total, ratio }], statusCounts: { new, learning, learned }, struggling: [{ lemma, pKnown, pictogramUrl }], words: [...same as profile.words], bep: { weeklyGoals: string[], focusLemmas: string[] } | null, bepError: string|null }`

## Demo
- `POST /api/demo/warmup` → `{ sourceTextId, adapted: AdaptedTextDto[] }` (sample text × Ali, Ece, Mert)
- `POST /api/demo/reset` → `{ ok: true }`
- `GET /api/demo/status` → `{ cacheOnly, llmProvider: "gemini"|"anthropic", llmConfigured, morphAvailable }`
