# INSIDE: staging, dread, and authored 2.5D depth

**Design research for Last Light, the existing Bengaluru rooftop platformer.** Research precedes concept art and implementation. INSIDE is studied for methods, not for art, scene layouts, source code, characters, sound recordings or plot. Everything proposed in the second half is an original design decision for this game, not a claim about the reference.

## 1. What was examined

- [Playdead's press room](https://playdead.com/press/) identifies the studio's reference material: official screens, E3 trailers and distinct forest, shockwave and submarine footage. The plates are for analysis, not assets to ship.
- [Marek Bogdan, The Lighting of INSIDE](https://blog.playdead.com/articles/the_lighting_of_inside/lighting_of_inside.html), an environment artist's account with developer screenshots. Compare the same Cargo Hall setup [before lighting](https://blog.playdead.com/articles/the_lighting_of_inside/cargohallpuzzle_nolights.jpg) and [after lighting](https://blog.playdead.com/articles/the_lighting_of_inside/cargohallpuzzle_wlights.jpg); geometry does not need to carry all of the perceived detail.
- [Mikkel Gjoel and Mikkel Svendsen, Low Complexity, High Fidelity, GDC Europe](https://gdcvault.com/play/1023783/Low-Complexity-High-Fidelity-INSIDE), citable official talk summary; [Playdead's publications page](https://blog.playdead.com/articles/inside_presentations/inside_publications.html) also links the slides and recording. It indexes their VFX, anti-aliasing, streaming and animation talks separately.
- [Martin Stig Andersen, A Game That Listens, GDC](https://gdcvault.com/play/1023731/A-Game-That-Listens-The), the composer's account of audio-driven timing and continuity through failure. Playdead's above index also describes their audio sequencer examples involving breathing and a shockwave sequence.
- [Direct interview with former Playdead team member Peter Buchardt](https://jeremyhosking.medium.com/inside-inside-3c55746dc46c); used for the developer's recollections on optional puzzles, rejected mechanics and collaborative iteration, not as a comprehensive account of studio process.

## 2. What makes the reference work

### Story, shape and scale

**Observed / interpretation of first-party material:** The protagonist's vulnerability reads through scale: worker-size machinery, larger infrastructure and still larger architecture make the character look exposed. Within a scene, the viewer can usually distinguish what to traverse from what merely frames or explains the space. Sound, delayed reactions and environmental blocking can convey an event before the player knows its cause. In this narrative mode the game needn't explain every object, but it must show plainly what the immediate action changed. This is a useful distinction between *story ambiguity* and *mechanical ambiguity*.

Buchardt describes experimenting with more verbs and then abandoning them when they did not serve the direction, and relocating harder exploratory encounters away from the main route. The lesson isn't to remove this game's dash. It is to build fewer moments, each giving the existing inputs a distinct purpose: first jump as basic traversal, dash as a deliberate commitment, and a quieter rooftop encounter where slowing down is more legible than adding a new input. Keep optional pickups for confident players instead of making a missed pickup block the story. This is my inference from the interview, not an assertion that INSIDE uses our structure.

### 2.5D framing: real depth, constrained action

INSIDE's side-on framing is compatible with the world having strong depth. Bogdan explicitly credits predictable camera placement for per-shot control of lighting and modelling detail. A close tree branch or column can frame the image while a path, character and feedback occupy the gameplay plane; distant structural repetition implies a much larger world. Preserve that separation in a browser platformer rather than introducing camera rotations or off-axis collisions.

Transfer the method using **four independent planes**: long skyline/sky; neighbourhood structures and atmospheric haze; world-space rooftops, props and player; then a close framing layer restricted to edges. Use enough offset to see inter-plane motion, but keep everything the player can collide with in the existing x/y scene. Suggested horizontal parallax ratios: 0.08–0.12 for sky, 0.20–0.35 for midground; 1.0 for the play plane; 1.08–1.20 for sparse foreground framing. Those figures are proposed values, not INSIDE's internal settings. Keep fog intensity depth-based; grading the entire screen uniformly would flatten it again. Provide 8–14% extra art width for safe horizontal reveal or a centered zoom; avoid obvious tiling at midground.

### Authored shadow, not darkness as a filter

Bogdan describes creating a painterly 2.5D result with individually placed bounce, rim, occlusion and shadow treatments rather than an automated global-illumination setup. He also describes the torch shadow as an authored projection attached to world positions. The GDC rendering summary names separately authored lighting components, atmospheric volumes and dithering. These sources describe a modified Unity production, not features already available in this Canvas engine. The transferable part is the hierarchy and the controls, not the technical stack.

Practical adaptation using current Canvas 2D:
1. Paint the existing cover image quietly, then use occluded scene-space pools that never spill through walls. Use anchor positions tied to authored lamp props. Draw gentle elliptical floor pool, broad trapezoid or masked mist for a volumetric suggestion, and a small directional warm bounce on nearby geometry, in that order.
2. Add baked/cheap contact shadows under the courier and around the parapet lip, shelves and rail legs. Shadow softens and fades if the courier is airborne. Keep cast shadows visually directional and attached to their source. Reuse gradients or sprites, not per-object blur/filter.
3. Reserve one focal accent per beat. Static cyan may signify service power, sodium light may carry a location identity, and a sweeping ivory beam may indicate danger only if its exact edge and warning cue are readable. Avoid using the same soft glow for dangers, generic platforms, goodies, and navigation.
4. Introduce a temporary teal/amber hood rim only near a light or as a silhouette legibility floor. Upper rim, distinct hood shape and the shoe contact region carry more information than a full sticker-like outline on all sprites. The illustrated character design stays recognizable.
5. Draw a foreground column or pipes only outside the first read of a jump. Never hide the player or a pit edge. A gameplay-affecting occluder and its visible bounds must agree. Turn decorative particle intensity down before adding prettier fog or more ground lights.

### Movement and audio direction

Andersen's GDC description is about time and continuity, not simply having quieter music. It describes gameplay listening and adapting to audio, including death/respawn. Here: a persistent rain bed, equipment hum from the next station, projected-beam motor clicks, and a very brief relay click plus response. Synchronize the hazard warning and visual sweep to the same world timer so muted users receive equivalent information. Fade out a danger layer on failure, preserve the baseline ambience after checkpoint, and reset patterned hazard state deterministically; the same click should not drift away from a real collision edge. Only a limited portion of that elaborate reference pipeline is needed. Reserve a small audio break when the city responds instead of rewarding every pickup with a loud stinger.

Animate body weight with brief compression on landing, phase-locked foot contacts and a lean that anticipates committed jumps. Preserve snappy input, coyote time and touch support; weight belongs in pose and sound, not an artificial delay before control responds. Distinct floor materials can be audible; they needn't become slower surfaces.

## 3. Apply it to Last Light (recommendations)

**Current project:** `levels.mjs` already establishes Metro Viaduct, Market Rooftops and Last Signal, starts after the last train, and ends with a relit neighbourhood; `engine.mjs` already supports image background, world-space roofs, checkpoints and lighting-like palette washes. The blackouts are a stronger story than a literal combat plot. Anchor each chapter around one memorable causally connected beat:

| Beat | Show before action | Player action | Response without extra narration |
| --- | --- | --- | --- |
| 1. Metro / learn the light | Service hatch is blank; a rail signal stays warm as adjacent apartments are dark. The landing reads as a single pale edge. | Intro remains a simple safe jump followed by first relay traversal. | Small fuse pulse travels along a visible cable, then three near windows relight with distinct delays. |
| 2. Market / manage exposure | Small orange shutter lamps under one legal crossing; an established drone or an original sweeper projects a visible footprint on an adjacent roof. | Read the harmless demonstration first, then cross between sweeps or clear an existing gap with a dash. Hide a pickup beyond the brighter path if there is a safe recovery. | Overhead movement recedes, market service power comes back and shop thresholds glow, without lighting the whole skyline yet. |
| 3. Ridge / send the signal | Radio hardware rises through haze; city is visible to the left as negative space. Only one clearly signaled landing after the hardest jump. | Short approach, final grounded landing, relay. No new mechanic at the climax. | Tower pulse, neighborhood relights layer by layer, ambient rain continues, one still tableau before the ending screen. |

If scope permits only one new setpiece, do the *Market maintenance sweeper*. Prefer giving an existing hazard a readable light/audio footprint over implementing a universal stealth system. If an actual vision check is added, mechanics stay on gameplay world coordinates; the cone for art, shade/safe indicator, and collision sample all consume the same sweep state. Demonstrate it harmlessly before any loss and place a checkpoint immediately before the first committed approach. If engine delivery time is short, keep it a visual story cue separate from hit logic and don't present it as interactive stealth. 

## 4. Reference images generated from the production plan

These are **original concept plates, not screenshots, runtime asset replacements, rig tests or gameplay promises**. They are intentionally larger in scale and detail than the delivered Canvas game needs. Keep the user-supplied dark navy hood, cargo trousers and light shoe soles as the original hero design.

- [Metro depth target](ref-depth.webp): distant offices sit inside mist, mid-range station and water tanks sit a value step nearer, strong roof edge and doorway fix the play plane. Use the three steps of contrast, the directional practical lamp and the wet contact shadow. Do not adopt the invented backpack, floodlit train station brightness, exact ledge geometry or perspective offset.
- [Bazaar material target](ref-materials.webp): thin awning rib highlight, warm cream chipped plaster, sharp lamp shadow under corrugated metal, charcoal wet roof and just one violet conduit detail. Use varied material families on the playable roofs and sparing amber reflection. Tone down full-frame texture, rain and hot specular for phone legibility. A dark road behind these roofs should not read as another platform.

A follow-up contact sheet may put the Metro, Market and Ridge at a consistent hero scale once captured in-engine. Always compare in grayscale before deciding whether to add detail or brighter materials.

## 5. Acceptance checks, in order

- **Frozen-shot legibility:** At 960×540 and a 390-pixel-wide phone, pause on the most difficult leap. Identify courier, nearest safe ledge, landing edge and danger in under two seconds. Inspect screenshot in grayscale, not only the warm grade.
- **Maintain the game:** Run every route, each checkpoint respawn and a touch dash after adjustments. No first-try blind hazard, accidental scroll, or launch/landing occluded by art. No mandatory score-grind to see the ending.
- **Honest story feedback:** At least one observable state change near the successful relay and one distant response, legible with mute on. Do not claim cinematic quality without capturing the live in-game transition rather than merely a concept.
- **Motion and performance:** No mandatory shaking/rapid strobing; reduced-motion mode removes nonessential camera/particles and retains hazard timing, clue and audio alternate. Profile current target hardware before promising 60 FPS. Preload nearby plates between chapters, reuse static art and gradients, keep effects paint order simple. Do not adopt Playdead's TAA or full volumetric approach merely for a name-check.
- **Originality:** No copied game logos, screenshots, source art, recordings or puzzles in game builds. Document which assets are generated, code-rendered and derived from the user's own sprite sheet.
