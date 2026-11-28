# Product context

## Challenge and purpose

Fall 2026 UW/UX × UW Blueprint Designathon theme: **Rekindle**.

> How might we use design and technology to help people preserve, revisit, or share the personal moments, places, and rituals that shaped who they are?

We are building an interactive map of someone's life: a personal archive of photographs, observations, recordings and experiences anchored to places and original dates. A conventional map describes the physical world; this product describes the world as a person has experienced it. Ordinary conversations, walks home and dinners deserve the same care as exceptional trips.

Memories are fragmented across photos, messages, notes, recordings and social applications. Preserving isolated pieces often loses the geography, time and relationships that make them meaningful. Organize them around **space** (where), **time** (when), and **people** (who experienced or contributed to it).

This is primarily a personal spatial archive. It is not a travel planner, tracking service or social network. Peng Zheng's personal website is a conceptual inspiration for combining geographical and temporal exploration; no specific reference URL or implementation was supplied.

## Audience hypothesis

Young adults, especially university students moving between home, campus, cities and changing relationships, are the initial proposed audience. This is a designathon hypothesis, not validated research. Do not restrict the model or copy to students alone.

## Information architecture

The map is the application, not one tab in it. Keep a persistent full-screen map, an All-by-default continuous daily timeline beneath the iOS chrome, and a bottom row with profile left, **My Map / Friends** centre and circular plus right, and contextual memory viewing/creation surfaces. Reveal secondary functions when needed. No permanent dashboard, bottom navigation or dedicated social feed.

## Content objects

**Memories** combine a place, an original experience date, optional original time, creator, optional people and one or more media types. Photos can be single images or stacks; short text can appear on the map; longer text expands; audio has an identifiable duration/waveform and explicit playback; videos can use thumbnails with play indicators. Upload time must remain separate from experience time, including for childhood photographs uploaded today. See ENGINEERING for the proposed schema.

**Maps** collect memories. Personal maps are primary. Friends' maps show only intentionally shared content. Group maps contain contributions from named members around relationships or shared experiences: family, roommates, childhood friends, a summer or the designathon. The same spatial, memory and timeline experience should work for all map types. A memory may be included in more than one map.

**People** contribute and optionally participate in memories. Shared perspectives can eventually be expressed by overlapping avatars or mixed stacks. That treatment is exploratory. Friendship discovery and group administration are secondary to a compelling personal map.

## Privacy expectations

Personal memories are private by default. Becoming friends must not expose an entire history. Group membership exposes only content explicitly shared with that group. Users should eventually be able to edit, unshare and delete content and control sensitive locations. Recording conversations requires appropriate consent. Do not automatically play audio. Neither continuous GPS nor live location broadcasting is required.

The prototype shows all 14 authentic media fixtures as geographic tiles on the personal map, plus six clearly supplemental demo notes and two synthetic sample voice memos for trying the timeline. The extra writing, recordings and scenario dates are not Eshan’s authentic content. The creation library combines authentic team photos/videos with explicitly supplemental stock. Choosing media, writing a note or explicitly recording audio can create a private session-only artefact at a confirmed location; reloading clears new additions and restores the 14 authentic fixtures and eight supplemental annotation fixtures. Audio uses microphone permission only after the user starts recording. Initial map records use explicit fictional trip dates matched to demo visits, labelled Demo date, while original date provenance stays separate. Authentic media keeps its team provenance. In creation, authentic media uses team place assignments and available capture-date metadata. Without capture metadata, its date defaults to the current local upload/add day and remains editable; missing metadata does not block adding. Stock media retains explicitly marked demo locations/dates. There is no device-library access or automatic GPS extraction. Media is not uploaded. No accounts, server access controls, persistence or actual sharing exist. Friends contains explicitly labelled simulated people-location fixtures; My Map shows a blue self-location dot based on synthetic daily history alongside memories, never device GPS. These local boundaries are not implemented backend privacy protections. Final review allows the experience date to be corrected; `addedAt` records the session addition separately. Photon place search/reverse lookup receives typed queries and chosen map coordinates, not media or note contents. The timeline selects an experience day while allowing continuous time scrubbing across every day, including days without memories; All restores every memory. A separate fictional location-history fixture supplies daily stays/travel and a recent trail. It is not inferred from the authentic photos and is not tracked travel. Overlapping objects form tactile memory stacks; separate them geographically or fan coincident locations before tapping an individual note, photo, audio or video for detail. Playback remains explicit. Mixed media, media management and multi-map sharing remain future product requirements.

The profile card opens upward from the bottom-left trigger and retains the teammate’s photo, friends and account screens. Photo selection is an explicit local file picker; its preview and email/phone values last only for the session. Friend search/requests/management show honest empty states without an account service. Password submission validates and clears fields but does not change or store a password. The card no longer links to the map, and its former Private by default tag is removed. No hover effects are used. These account-shaped screens do not implement authentication, account recovery or sharing.

## Challenge fit

- **Preserve:** retain experiences with original geographical, temporal and social context.
- **Revisit:** explore geography and retrace life day by day, allowing time to navigate the map.
- **Share:** intentionally contribute multiple perspectives to shared maps.

The differentiation is the connection between spatial exploration, temporal movement and personal artefacts, rather than simply placing pictures on a map.
