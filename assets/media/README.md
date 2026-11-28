# Chooser preview artwork

`chooser-landscape.svg` is an original AI-assisted vector illustration authored for the media-type chooser: a sunlit coastal cove, green headland, soft clouds and a small sailboat. It is a decorative sample, not a user's photograph, an authentic memory or a geographic map layer.

The SVG is self-contained, uses a square 128×128 view box, and includes no external resources, text, scripts, border or shadow. The reusable media-tile component supplies its rounded frame, tilt and shadow. Keep this sample inside the chooser until actual memory content is supplied; do not seed it onto the map.

`chooser-note.svg` is original decorative paper artwork with deliberately cropped, faint invented text. `chooser-waveform.svg` is an original static waveform illustration, not a recording or playback state. Both use 48×48 view boxes and contain no scripts or external resources. Video reuses the landscape with a CSS treatment and a play overlay.

`src/media-tiles.css` owns the shared frame and per-type tilt. `.media-tile__face` can hold a real image later; `--tile-size` adjusts the frame while preserving its proportions. The chooser's decorative wrapper is hidden from assistive technology so each row keeps its concise media-type name.
