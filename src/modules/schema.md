# Training Module JSON Schema

Each module is a single JSON file in `src/modules/`. Register it by adding an
import in `src/services/moduleLoader.js`.

```jsonc
{
  "id": "new-swift-2026",              // unique kebab-case id, also the URL slug
  "title": "Human-readable module title",
  "category": "model-launch",           // model-launch | marketing | process | safety | ...
  "estimatedMinutes": 12,
  "summary": "Short blurb shown on the module-select page.",

  "avatar": {
    "presenter": "amy-Aq6OmGZnMt",      // D-ID presenter id (or 'amy' for mock)
    "voice": "en-IN-NeerjaNeural"       // Microsoft voice id, or browser-voice name
  },

  "sections": [
    {
      "id": "intro",
      "slide": {
        "title": "Slide title",
        "bullets": ["bullet 1", "bullet 2"],
        "image": "/img/optional.png"
      },
      "script": "Avatar dialogue to be spoken for this section.",
      "checkpoints": [
        {
          "atSec": 30,
          "type": "mcq",
          "q": "Which variant ships with the AllGrip option?",
          "options": ["LXi", "VXi", "ZXi", "ZXi+"],
          "answer": 3                   // 0-based index into options
        },
        {
          "atSec": 60,
          "type": "attentiveness",
          "q": "Are you still with me? Press Yes to continue."
        }
      ]
    }
  ],

  "proctoring": {
    "thresholds": {
      "lookAwaySeconds": 3,
      "headYawDeg": 30,
      "gazeYawDeg": 25,
      "noFaceSeconds": 2,
      "maxMultiFace": 1,
      "mobilePhoneSeconds": 1.5,
      "mobilePhoneRefireCooldownMs": 10000
    }
  }
}
```

## Checkpoint types
- `mcq` — multiple-choice; logs correctness, blocks progress until answered.
- `attentiveness` — simple "Are you still with me?" prompt; logs response time.

## Notes
- `atSec` is the wall-clock second within the section at which the avatar
  pauses and the modal opens. It is independent of the spoken script duration,
  which makes it deterministic for testing.
- `proctoring.thresholds` overrides the engine defaults; omit any field to
  fall back to defaults.
