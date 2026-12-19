# Celeste benchmark: fair precision, fast retries, and an ending players feel

**For:** Neon Rooftops • **Scope:** 2018 commercial Celeste, not the PICO-8 prototype or Celeste 64.  
**Method:** Creator design/physics articles, a Maddy Thorson and Noel Berry interview, the GDC workshop abstract and official release sources, plus code inspection and fixed-step measurements of Neon. Celeste facts and Neon proposals are separated below. This is a design benchmark, not a claim to have completed a fresh commercial Celeste playthrough.

## The takeaway

Celeste raises the ceiling on mastery without raising the price of an ordinary mistake. Neon should borrow that split: make the next action clear, give jump and dash forgiving timing where the player means the right thing, then make retries almost immediate. Spend more time making the market crossing readable on a phone than adding a new control, a longer level, or another effect. Use renewed light and sound to make a restored relay feel like a real change to Bengaluru, not just a modal saying it happened.

## What the primary sources support

| Celeste design choice | Source and evidence | Inference we can transfer |
| --- | --- | --- |
| Small set of verbs but deep combinations | The [studio game page](https://exok.com/games/celeste/) identifies jump, aerial dash, and climb and distinguishes the campaign from tougher B-Sides. The [official game site](https://www.celestegame.com/) describes hand-built challenges. | Neon can get depth from run, variable jump, and horizontal dash alone. Climbing or eight-way dash would require redesigning hazards and mobile controls, not simply improving the existing game. |
| Forgiveness is timing **and** positional | In [Celeste & Forgiveness](https://maddymakesgames.com/articles/celeste_and_forgiveness/), Thorson documents post-edge jumps, early jump buffering, held-jump apex gravity reduction, and small corrections for head/ledge near-misses. Moving-platform momentum retention and wall interactions cover more specialized cases. | Reward correct intent without erasing the obstacle. Choose a tiny correction for a documented near-miss, run old routes again, and leave the rest of the controller alone. Don't blindly transfer pixel values across game scales. |
| Short failure-to-retry and readable intent | In [Nintendo's interview with both developers](https://www.nintendo.com/jp/topics/article/19b31c18-6544-11e8-b9c0-063b7ac45a6d), they explain putting the retry near the fail point, iterating obstacle placement with playtesters, and making execution-heavy areas straightforward to understand. The original article is in Japanese; these are paraphrases. | Separate discovery difficulty from execution difficulty. The first mandatory dash should have almost no guessing. An optional collectible can ask the player to infer an unfamiliar line. |
| Physical challenge carries narrative pressure | The [GDC workshop abstract](https://www.gdcvault.com/play/1024307/The-Gamer-s-Brain-How) identifies the design of individual stages, area layout, and story integration as connected topics. Thorson's [author reflection](https://maddymakesgames.com/articles/is_maddy_trans/index.html) connects Madeline's specific personal story to the game's physical and visual metaphors. | Use game-specific mechanics to express Neon’s own stakes: the first crossing feels tentative, the central rooftops feel alive but unreliable, and the last climb feels exposed until a pulse restores the city. This is a borrowing of structure, not an invitation to copy Celeste's story, characters, layouts, or identity arc. |
| Audio serves play pace, not just genre | Composer Lena Raine recounts adjusting the score after an early upbeat draft and using pace and mechanics to inform dynamic music. Noel Berry also describes building the level editor separately and keeping the expanded project true to the prototype's core. [Berry and Raine's IGF interview](https://www.gamedeveloper.com/game-platforms/road-to-the-igf-matt-makes-games-i-celeste-i-). | Score a careful first crossing differently from a rest stop. For Neon, keep soundtrack quiet under touch timing and reserve the larger cue for completing a relay. Don't imitate specific melodies. |
| Access options can coexist with intended challenge | The [official changelog](https://www.celestegame.com/changelog.html) records Assist Mode evolution, dash assistance, screen-shake settings, and readability adjustments after release. | Treat a lower visual-effects setting and explicit practice assistance as real options. Default routes can retain their challenge. Assist is not evidence that the normal tutorial can be opaque. |

## Detailed application to Neon Rooftops

### 1. Keep the movement contract; fix the harsh misses

Neon's engine already has a 110 ms coyote window and 120 ms jump buffer. It runs movement at 120 simulation ticks per second and shortens a jump on early release. The collider is 28 × 48 logical units; the drawn character is deliberately larger. The audited build respawns after about 0.51 seconds and returns to an activated checkpoint; cells remain collected. Its horizontal dash is 655 units per second over roughly 0.21 seconds. Existing playthrough evidence is good: the original real-engine three-stage replay reached the end with zero deaths and all nine checkpoints. That proves reachability, **not** a first-time player's ability to read the route.

Thorson's [physics article](https://maddymakesgames.com/articles/celeste_and_towerfall_physics/) and the [official partial player-code release](https://github.com/NoelFB/Celeste/tree/master/Source/Player) demonstrate carefully ordered actor/solid movement and corrections. Neon should not transplant that implementation. Preserve independent movement, and if recorded phone playtest failures repeatedly show the heel missing a landing by a sliver, audition a **3–5 logical-unit ceiling/ledge correction only at an already valid solid**. Reject it if it clips through spikes, changes visible dash range, or scoops the player across a genuinely missed gap. Don't add apex damping without replaying all levels: longer hang time changes every crossing, not just comfort.

### 2. Teach the wide gap before asking for it

- **Metro Viaduct — learn and trust.** The opening roof is safe before the first 77-unit gap. Put the essential movement/jump prompt at the moment the first obstacle enters view, using the actual input family (touch vs keyboard). In the broad second half, teach dash with a short, recoverable practice crossing or a small, clearly optional bonus reachable by dashing. The player can learn the exact horizontal movement without losing their run.
- **Market Rooftops — test a single verb.** First required dash: takeoff roof ends at world x1465, far roof starts at x1780, and the far roof's surface is 7 units lower. Mark roughly x1410–1450 as the takeoff zone with a bright painted edge stripe, not a long HUD text block. A single floating cell along the valid line or a fixed “land this way” chevron can communicate direction where the destination isn't on screen. Use text to teach the order (“Jump, then Dash”), not the whole solution. Don't put a new patrol over this crossing.
- **Last Signal — combine, then breathe.** Make short climbs and one overlapping patrol test previously demonstrated moves. For the final large crossing, offer a safe observation pad before the jump and a low-pressure, short walk to the switch after landing. If people repeat two old obstacles before each final-gap attempt, add a safe checkpoint around x2900 on the final launching roof, after validating its standing footprint and drone sweep. The climax will be more satisfying if the danger drops away on success instead of continuing all the way to the win screen.

**Timing readout from the existing market gap.** I ran a fixed-step sweep with ordinary Right + held Jump + one Dash. The test spawns on the approach roof, removes hazards to isolate geometry, and checks landing on the actual receiving roof. The dash tick is relative to jump press. I swept ticks 18–65; these are observed windows within that sample, not theoretical outer limits or touch-latency measurements.

| Approximate jump x | Successful sampled dash ticks | Window within this test |
| --- | --- | --- |
| 1340 | 48–62 | 15 ticks, about 125 ms |
| 1400 | 29–62 | 34 ticks, about 283 ms |
| 1430 | 21–62 | 42 ticks, about 350 ms |

The early line is much harder than the natural takeoff zone. Move the visual cue before changing dash speed. In portrait, the right edge of the view can exclude the landing even when the controls are working. Prefer a camera nudge applied before takeoff and/or a directional landing marker to a surprise zoom or an assumption that the phone will physically rotate. Test explicit Rotate with orientation lock. Under reduced motion, a static marker can replace the moving framing.

### 3. Make each relay a story event, not a score screen

- **Before relay 1:** Show one dark station-like light cluster and barely audible electrical ambience. Keep story out of the way once play starts.
- **Relay 1 restored:** A small synchronized row of lamps wakes on the viaduct; use one clear sound, one short line pointing toward the bazaar.
- **Relay 2 restored:** Reveal warm shop lights below the route, separated from collision and danger colors. District geography begins to make sense: the player helped a neighborhood, not an abstract network.
- **Relay 3 restored:** Hold the playfield for a short pulse across the skyline, then show the result. Let players skip the reveal. Reduced motion should change from dark to lit without a sweeping strobe. Don't make 39/39 collectibles a condition of the final payoff.

These are proposals for Neon, not claims about any particular Celeste room. Current three districts, their independent palette/backdrop contracts, and inter-level copy already support the arc. The biggest win is to show new light in the same scene before dismissing it.

## Priorities and release checks

| Order | Decision | Pass condition |
| --- | --- | --- |
| P0 | Visible takeoff/landing cues for mandatory dash and clear phone controls | Without being coached, a new player can explain which way to go and which two actions to use. Confirm desktop, touch portrait, landscape, and portrait lock with Rotate. |
| P0 | Preserve real route and regain input promptly | Replay all districts with real physics; normal, early-buffered, late-coyote, and clipped jumps behave intentionally. Touch can hold Right and press Jump and Dash independently. Simulate the first dash fail three times: every retry restores dash without replaying old hazards unnecessarily. |
| P1 | Make the win visible and audible without making sound mandatory | Meaningful visual feedback for each relay, controls remain predictable, mute and reduced motion still work. A muted player can tell both the obstacle and the outcome from shape/position rather than hue alone. |
| P1 | Test one change at a time with actual players | Log the first three failure types (early takeoff, missing landing read, airborne aim, patrol hit, touch cancellation) rather than only counting deaths. Use that to choose between clearer art, a closer checkpoint, or modest controller correction. |
| P2 | Distinct practice/assist option if evidence warrants | Explicit, reversible, and doesn't require disabling the standard route. Prefer a local runway/checkpoint or reusable practice section to a permanent global change in this release. |

**Bottom line:** Good art gets players to start. A visible takeoff point, a forgiving landing, and a fast retry get them to finish. Those are the Celeste-derived standards Neon can honestly test; matching Celeste's scope or claiming its quality level is not a release criterion.
