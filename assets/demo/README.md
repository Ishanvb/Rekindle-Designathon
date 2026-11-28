# Demo media library

These local assets support the user-requested photo and video selection prototype. They are sample media, not the user's memories or a connected device photo library. Nothing is placed on the map until the user chooses and adds it.

## Location and date metadata

Every entry in `src/demo-library.js` has `locationSource: 'demo'` and `dateSource: 'demo'`. Coordinates and `experienceDate` are manually assigned scenario metadata for testing location/date confirmation. They are **not extracted GPS/EXIF**, exact camera positions, verified capture dates, or evidence of the user’s location or ownership. Dates are illustrative values in 2025–2026, separate from file download and stock publication dates.

Where a source names a location, the example uses that city/region or rounded source coordinates. Where no source location is available, the library explicitly labels the coordinate “Demo location.” The UI must keep the metadata’s demo status visible and let the user correct both location and date before adding.

## Photographs

Downloaded from the photographers' free Unsplash source pages on 2026-11-28. Each source page's structured metadata identifies the creator, confirms free availability, and links to the [Unsplash License](https://unsplash.com/license). The license permits downloading, copying, modifying, distributing and using these images, including in commercial projects; it excludes selling unmodified images and compiling a competing image service.

The original eight copies are JPEGs resized by Unsplash’s image service to 800px wide at quality 82. The 24 additional photos use 700px width at quality 78, adding approximately 3.1 MB. Original aspect ratios are preserved; the app presents gallery crops. All 32 files are distinct images, not repeated thumbnails. The stock library remains a temporary prototype source until the teammate’s authentic media is supplied.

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
| `lisbon-street-1.jpg` | Sara Darcaj | [motorcycle parked near the building during daytime](https://unsplash.com/photos/motorcycle-parked-near-the-building-during-daytime-CTBrAKr4-4A) |
| `coffee-cafe-1.jpg` | Nathan Dumlao | [shallow focus photography of coffee late in mug on table](https://unsplash.com/photos/shallow-focus-photography-of-coffee-late-in-mug-on-table-zUNs99PGDg0) |
| `canada-forest-lake-1.jpg` | Nathan Dumlao | [forest and body of water](https://unsplash.com/photos/forest-and-body-of-water-xjhgZCuvg3k) |
| `madrid-street-1.jpg` | Alev Takil | [An aerial view of the Metropolis building and Gran Via in Madrid, Spain](https://unsplash.com/photos/metropolis-building-and-gran-via-madrid-x2Or94kjaqo) |
| `barcelona-beach-1.jpg` | Alessio Rinella | [people walking on beach during daytime](https://unsplash.com/photos/people-walking-on-beach-during-daytime-T0aBQz7U_eA) |
| `toronto-waterfront-1.jpg` | Maarten van den Heuvel | [The CN Tower and Rogers Centre skyline in Toronto with a giant rubber duck](https://unsplash.com/photos/cn-tower-and-rogers-centre-in-toronto-RcFCjJy0528) |
| `lisbon-street-2.jpg` | Paul Bill | [cars parked beside brown concrete building during daytime](https://unsplash.com/photos/cars-parked-beside-brown-concrete-building-during-daytime-0Ot5ELyWJFk) |
| `coffee-cafe-2.jpg` | Salman Sidheek | [A cup of coffee with latte art on a table](https://unsplash.com/photos/a-cup-of-coffee-with-latte-art-on-a-table-5z5xsw5Flqs) |
| `canada-forest-lake-2.jpg` | Redd Francisco | [Moraine Lake reflecting the surrounding rocky peaks and pine forest under a bright sky](https://unsplash.com/photos/moraine-lake-reflecting-rocky-mountain-peaks-gdQnsMbhkUs) |
| `madrid-street-2.jpg` | Alex Vasey | [road between houses](https://unsplash.com/photos/road-between-houses-Zy-W7KWEyFE) |
| `barcelona-beach-2.jpg` | Elliot Voilmy | [Sandy beach with palm trees and city buildings](https://unsplash.com/photos/sandy-beach-with-palm-trees-and-city-buildings-vbBazJjxwHE) |
| `toronto-waterfront-2.jpg` | Maarten van den Heuvel | [aerial view of city buildings during daytime](https://unsplash.com/photos/aerial-view-of-city-buildings-during-daytime-JlATOM0Jp94) |
| `lisbon-street-3.jpg` | Ari Dinar | [a yellow trolley on a street](https://unsplash.com/photos/a-yellow-trolley-on-a-street-ymXJbgaSLkg) |
| `coffee-cafe-3.jpg` | Rizky Subagja | [latte croissant and book on cafe table](https://unsplash.com/photos/latte-croissant-and-book-on-cafe-table-1k7TnX5GAww) |
| `canada-forest-lake-3.jpg` | Alice Triquet | [lake and trees](https://unsplash.com/photos/lake-and-trees-HeEJU3nrg_0) |
| `madrid-street-3.jpg` | Jordi Moncasi | [cars on road between high rise buildings during daytime](https://unsplash.com/photos/cars-on-road-between-high-rise-buildings-during-daytime-rZwGJrkYFFY) |
| `barcelona-beach-3.jpg` | Lucrezia Carnelos | [Palm trees casting long shadows on a paved promenade beside a sunny beach](https://unsplash.com/photos/palm-trees-on-sunny-beach-promenade-BG8TvW6NYYw) |
| `toronto-waterfront-3.jpg` | Raphael Assouline | [a large body of water with a city in the background](https://unsplash.com/photos/a-large-body-of-water-with-a-city-in-the-background-_5kYhkq_sbc) |
| `lisbon-street-4.jpg` | Patrick Robert Doyle | [architectural photography of alleyway](https://unsplash.com/photos/architectural-photography-of-alleyway-aQIKRmi2g7Q) |
| `coffee-cafe-4.jpg` | Haberdoedas | [Two cups of coffee with latte art on a table](https://unsplash.com/photos/two-cups-of-coffee-with-latte-art-on-a-table-FES3gmB70Qk) |
| `canada-forest-lake-4.jpg` | Bryce Evans | [grey calm body of water near green leaf trees at daytime](https://unsplash.com/photos/grey-calm-body-of-water-near-green-leaf-trees-at-daytime-choc7LYd98I) |
| `madrid-street-4.jpg` | Victor | [village buildings](https://unsplash.com/photos/village-buildings-OO0_7yJa-s0) |
| `barcelona-beach-4.jpg` | Eduard Pretsi | [Modern building on the coast at sunset](https://unsplash.com/photos/modern-building-on-the-coast-at-sunset-mI2LxW6oe-Q) |
| `toronto-waterfront-4.jpg` | James Wheeler | [landscape photography of lighted buildings](https://unsplash.com/photos/landscape-photography-of-lighted-buildings-SUJO6fjYGQc) |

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

The 32 photos, three MP4s and three matching posters total approximately 8.7 MB (an increase of approximately 3.1 MB). These downloaded assets are not AI-generated.
