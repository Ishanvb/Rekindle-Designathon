# Decision log

Use statuses **confirmed requirement**, **provisional implementation**, **proposal**, **open**, and **superseded**. Log significant changes chronologically with rationale and affected files. A working prototype choice does not automatically resolve an open product question.

## 2026-11-28 — Product contracts

**Confirmed requirements from the supplied brief:** map-first shallow architecture; top-centre selector and top-right profile; contextual trays; expressive personal memories; daily opt-in timeline with empty days and exit to all dates; map movement tied to time; spatial stacking; private defaults and intentional sharing; separate original/upload dates; mixed media and multiple map associations; mobile-first web with desktop access. Social features remain secondary. No conventional bottom navigation, feed, tracking or popularity metrics.

**Source limitation:** no wireframe image or exact Peng Zheng URL was provided. Structural descriptions are captured; an unseen image has not been verified. The Family Values article was read and linked in DESIGN.

## 2026-11-28 — Initialization and initial-screen authorization

**Confirmed task authorization:** the pasted brief says documentation only, while the user's direct accompanying request also asks for initial interactive phone screens. Create both the shared documentation and a bounded initial browser shell. Do not infer authorization to finish every product feature or deploy an unrelated hosted project.

**Provisional implementation:** native HTML/CSS/JS and Node built-ins, since the repository has no existing stack and the initial prototype needs no packages or credentials. Rationale: easy local setup, small reviewable screen study, no dependency installation. Final frontend remains open.

**Provisional implementation:** “Rekindle” project label; warm neutral/charcoal/orange tokens; system fonts; desktop phone studio; local SVG schematic; demo photographs. These enable initial screens without claiming final branding, real map integration or a final desktop app layout.

**Provisional implementation:** floating + with a focused note form; browser-local persistence; hidden other-date artefacts during timeline; empty days retain camera; date picker for long jumps; fixed illustrative stack thresholds. These choices are reversible interaction studies, not team-approved final designs.

## Open alignment register

| Question | Current proposal or study | Status / next evidence |
| --- | --- | --- |
| Product name and branding | Rekindle project label only | Open — team direction |
| Final palette and typography | Neutral surfaces, charcoal, orange, system sans | Open — visual review |
| Creation entry | Floating + in shell; consider long press/import | Open — interaction test |
| Creation tray layout | Short note form in shell | Open — test mixed media flow |
| Friend discovery/invitations | No working flow | Open — scope and privacy review |
| Selector organization for friends/groups | Flat sample list | Open — evaluate real collection sizes |
| Surrounding memories during timeline | Hidden in shell | Open — compare faint context |
| Camera on distant same-day locations | Shell centres illustrated coordinates only | Open — map SDK fit-bounds experiment |
| Empty-day timeline behaviour | Keep last position and show empty message | Open — test continuity |
| Fast month/year navigation | Date picker in shell | Open — compare momentum/acceleration |
| Chronological connections | No route lines | Open — avoid implying verified travel |
| Clustering and zoom thresholds | Fixed local visual stack study | Open — choose SDK, test dense data |
| Frontend framework | Dependency-free shell only | Open — collaborative stack selection |
| Mapping library | Local schematic; evaluate MapLibre/Mapbox | Open — licensing, credentials, capabilities |
| Shared backend/auth | Local storage for notes only | Open — evaluate cross-device needs |
| Responsive desktop product | Phone preview studio only | Open — desktop product design |
| Responsibility split | Clear module boundaries, no named owners | Open — four-person team alignment |

Suggested next order: review initial screens/wireframe, choose framework/map provider, agree schema and access model, assign module owners, implement real coordinates/camera and clustering, then shared persistence if needed. Record decisions here as the team makes them.
