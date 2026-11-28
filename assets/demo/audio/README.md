# Supplemental voice memo fixtures

These are synthetic sample memos made for the requested timeline demo on 2026-11-28. They are not Eshan's voice, field recordings, or evidence that any person visited a location. Both clips explicitly begin with “Sample voice memo.”

Generated locally with macOS `say`, the built-in **Samantha** voice at 155 words per minute, then converted with `afconvert` to mono 22,050 Hz, 16-bit PCM WAV. No microphone, voice cloning, uploaded personal audio, or external speech service was used. The two files total approximately 460 KB. Durations below were read from the generated audio files.

| File | Duration | Spoken content |
| --- | --- | --- |
| `waterfront.wav` | 5.064807 seconds | Sample voice memo. The park was quiet by the water. Stayed until the lights came on. |
| `barcelona.wav` | 5.169297 seconds | Sample voice memo. One last walk through the park. The fountain caught the afternoon light. |

`src/demo-annotations.js` assigns these files and six fictional short notes to existing public-place fixtures. Their dates are scenario dates (`dateSource: 'demo'`), never camera metadata. The August and September dates use the latest completed summer; the other notes use today and recent local calendar days. All records have `provenance: 'demo'` and remain distinct from the authentic team photos and videos.
