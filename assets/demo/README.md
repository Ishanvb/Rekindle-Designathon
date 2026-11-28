# Demo media library

These local assets support the user-requested photo and video selection prototype. They are sample media, not the user's memories or a connected device photo library. Nothing is placed on the map until the user chooses and adds it.

## Location metadata

Every entry in `src/demo-library.js` has `locationSource: 'demo'`. Its coordinates are manually assigned, approximate examples in the source's named city or region. They are **not extracted GPS/EXIF**, exact camera positions, or evidence of the user's location. A location confirmation UI should identify them as demo locations and allow correction. No capture dates or personal ownership are inferred.

## Photographs

Downloaded from the photographers' free Unsplash source pages on 2026-11-28. Each source page's structured metadata identifies the creator, confirms free availability, and links to the [Unsplash License](https://unsplash.com/license). The license permits downloading, copying, modifying, distributing and using these images, including in commercial projects; it excludes selling unmodified images and compiling a competing image service.

The local copies are JPEGs resized by Unsplash's image service to 800px wide at quality 82. Original aspect ratios are preserved. Gallery cropping is a presentation choice in the app.

| Local file | Photographer | Source |
| --- | --- | --- |
| `toronto-tower.jpg` | Verne Ho | [CN Tower, Toronto Canada](https://unsplash.com/photos/cn-tower-toronto-canada-dccIfU1V1VU) |
| `toronto-sunset.jpg` | Brice Lan | [CN Tower, Toronto](https://unsplash.com/photos/cn-tower-toronto-c9x1apyj-dY) |
| `barcelona-park.jpg` | Jeffrey Eisen | [Crowds of tourists visiting the colorful mosaic buildings at Park Güell in Barcelona](https://unsplash.com/photos/park-guell-buildings-in-barcelona-GPbn2G1fdMo) |
| `barcelona-gothic.jpg` | Marcel Fagin | [a person walking down a street between buildings](https://unsplash.com/photos/a-person-walking-down-a-street-between-buildings-q2xIqqOY2LM) |
| `barcelona-street.jpg` | July Brenda Gonzales Callapaza | [a narrow city street lined with tall buildings](https://unsplash.com/photos/a-narrow-city-street-lined-with-tall-buildings-007DYlt5P2A) |
| `lake-louise.jpg` | Pietro De Grandi | [lake in the middle of rocky mountains](https://unsplash.com/photos/lake-in-the-middle-of-rocky-mountains-PRnvPExMhOM) |
| `lake-reflection.jpg` | Paul Crook | [a lake with a mountain in the background](https://unsplash.com/photos/a-lake-with-a-mountain-in-the-background-sdhL_JxdslI) |
| `barcelona-plaza.jpg` | Martijn Vonk | [a group of people walking down a street](https://unsplash.com/photos/a-group-of-people-walking-down-a-street-xV0msH0lWnA) |

## Videos and posters

All three clips are by **dubassy**, distributed by Mixkit. The individual pages linked below explicitly label these files under the [Mixkit Stock Video Free License](https://mixkit.co/license/modal/videoFree/), which permits free personal and commercial project use, copying, modification and distribution subject to the [Mixkit terms](https://mixkit.co/terms/). Credit is retained here even though the license does not require attribution. These are incorporated demo assets, not a stock-media redistribution service.

The local MP4s are Mixkit's 640×360 H.264 renditions with no audio track; posters are the matching 1280×720 JPEGs supplied by Mixkit. No clips have been cut, retimed, or relabeled as footage of another location. Times below are the actual MP4 durations, not rounded page labels.

| Local files | Duration | Source |
| --- | --- | --- |
| `barcelona-coast.mp4`, `barcelona-coast.jpg` | 16.200 s | [Tour along the coast](https://mixkit.co/free-stock-video/tour-along-the-coast-4062/) |
| `barcelona-city.mp4`, `barcelona-city.jpg` | 13.967 s | [City view of Barcelona](https://mixkit.co/free-stock-video/city-view-of-barcelona-4490/) |
| `barcelona-sunrise.mp4`, `barcelona-sunrise.jpg` | 24.933 s | [View from the top of the city of Barcelona](https://mixkit.co/free-stock-video/view-from-the-top-of-the-city-of-barcelona-4496/) |

Direct source renditions:

- `barcelona-coast`: [MP4](https://assets.mixkit.co/videos/4062/4062-360.mp4) · [poster](https://assets.mixkit.co/videos/4062/4062-thumb-720-0.jpg)
- `barcelona-city`: [MP4](https://assets.mixkit.co/videos/4490/4490-360.mp4) · [poster](https://assets.mixkit.co/videos/4490/4490-thumb-720-0.jpg)
- `barcelona-sunrise`: [MP4](https://assets.mixkit.co/videos/4496/4496-360.mp4) · [poster](https://assets.mixkit.co/videos/4496/4496-thumb-720-0.jpg)

The eight photos, three MP4s and three matching posters total approximately 5.5 MB. These downloaded assets are not AI-generated.
