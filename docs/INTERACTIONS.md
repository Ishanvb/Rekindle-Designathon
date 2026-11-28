# Interaction contracts

This file defines intended behaviour. The current prototype's deliberate limits are listed in SCOPE; temporary choices here do not close team questions in DECISIONS.

## Map and controls

The resting state shows all memories across all dates on the selected map. Pan and zoom should remain available. Geography provides context while photo/note/audio artefacts remain prominent. Recenter returns to a relevant collection position; it must not silently request geolocation. Only request location when the user intentionally chooses it and permission is needed.

Top-centre **Your map** opens available personal/friend/group maps with names and optional avatars. Selection updates the existing map rather than navigating to another page. The dropdown's final friend/group organization remains open. Top-right profile opens secondary settings, privacy, invitations and groups contextually. Do not permanently expose those functions.

Current shell: drag the schematic canvas to pan; wheel or visible +/− controls zoom; recenter restores its initial position. The same coordinate surface remains mounted. These are bounded illustration transforms, not real geographic projection or map tiles.

## Memory artefacts and stacking

At close zoom show individual photos, annotations, audio and video thumbnails. At intermediate zoom, nearby items should continuously gather into layered stacks; retain glimpses of different media. At distant zoom, show representative content, fewer visible layers and a subtle count when helpful. Preserve the sense that original objects remain present. Exact clustering thresholds, merge/split rules and library integration are open.

The initial shell demonstrates a fixed local grouping with continuous position/rotation changes when zooming out. It is a visual study, not a geographical clustering algorithm. Clicking a stacked cover zooms back in before selecting an individual memory.

Selecting a memory opens contextual detail while retaining the map. Photos expand, text becomes readable, original date/place and creator appear. Longer-term audio should play only on user action and show progress; videos are secondary. Never infer or claim verified routes from sparse memory locations.

## Creation

Intended entry candidates include a floating button, long press, photo import or explicitly permitted current location. Exact entry and tray layout remain open. Creation should be lightweight enough for a short note in seconds, progressively revealing additional options.

Prototype choice: a floating + opens a note tray with title, reflection and original date. Save places a new private note at the centre of the current schematic viewport, adds the selected map association, and stores it locally. It does not upload media or use GPS. Empty required fields use native form validation. The default date is the selected day in timeline mode, otherwise the current local calendar day. Saving exits timeline mode so the new artefact remains easy to find. Browser-storage failures must be reported without discarding the in-memory note.

## Daily timeline

1. Timeline is inactive on entry. All dates are visible.
2. Activation reveals a bottom precision ruler within the map, with vertical ticks and a **fixed central indicator**.
3. Drag the ruler underneath the indicator. Selection advances by individual days, including days with no memories. The current date label updates immediately.
4. Arrow controls and keyboard left/right move one day. A date picker jumps across months/years without thousands of swipes. This is a provisional fast-navigation approach.
5. Selected-day memories are emphasized. Current shell hides other dates; whether to retain faint surroundings is open.
6. For a populated day, the camera gently moves toward the day's content. It must be interruptible and avoid queueing long transitions during rapid scrubbing. Multiple distant locations need a future fit-bounds policy.
7. On empty days, clearly say no memories were recorded. Current shell retains the last camera position; this is provisional.
8. Exit restores all dates and collection framing. Timeline is never a cumulative annual filter.

The production interaction can explore momentum, snapping, spring settling and optional haptics without losing daily granularity. The initial ruler uses drag snapping and explicit controls; momentum and haptics are not implemented. Map pan/zoom remain available during timeline mode.

Store original date-only values as calendar dates rather than converting midnight through UTC. Original times may be absent; where present preserve their timezone. Uploads have separate timestamps. Multiple memories within a day can later use known times for ordering; connections must be described as memory order rather than actual tracked travel.

## Trays, dismissal and alternative access

Details, creation, map choice, memory list and profile use one contextual overlay at a time. Dismiss with its close control, backdrop or Escape. Focus enters the tray, stays within it, and returns to its opener. Map context persists behind it. Profile copy must explain the demo's actual persistence/sharing behaviour instead of implying working account settings.

The outside-phone “Explore / Timeline / New memory” shortcuts are presentation controls for the same in-phone actions. Reset removes only this prototype's saved local notes after explicit confirmation, restores fixtures and the resting state, and does not erase unrelated browser storage.
