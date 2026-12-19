# Super Mario Bros. Wonder — benchmark for Neon Rooftops

**Focus:** The original 2023 Nintendo Switch game. What follows separates observable Nintendo material and developer accounts from recommendations for our Canvas platformer; this is not a hands-on Switch playtest or a request to reproduce Nintendo content.

## What makes it worth studying

**Change the meaning of a place the player already understands.** Wonder does not make every metre unpredictable. Its ordinary side-scrolling supplies a baseline: read a platform, jump, observe an enemy, repeat. Touching a Wonder Flower then lets the *same* place behave differently. Producer Takashi Tezuka pushed the team away from an initial teleport-to-a-different-world proposal; the designers prototyped moving and bending pipes in place. That preserved the player's sense of location and made the contrast visible. Director Shiro Mouri says the team used extensive prototyping to define the core. [Nintendo developer interview, Part 1](https://www.nintendo.com/us/whatsnew/ask-the-developer-vol-11-super-mario-bros-wonder-part-1/)

## Story, course loop and mechanics

| Element | What Wonder does | Why it works / what transfers |
|---|---|---|
| Premise | Prince Florian invites Mario and company to the Flower Kingdom. Bowser touches a Wonder Flower, merges with the castle, and causes chaos. | The principal gameplay phenomenon also causes the story. For Neon, the blackout disables roads and services; reconnecting relays should visibly make the city and routes respond. |
| Large-scale shape | Six worlds around Petal Isles make seven areas. Themes include islands, caves and underwater sections; parts of the map allow free exploration. | Distinct districts should change movement questions, not just background colors. Three strong identities suffice for our scope. |
| Normal rhythm | Run and jump through readable enemies and terrain, collect items, reach the exit. Wonder Effects can move pipes, tilt terrain, change perspective or alter the character. | The trigger introduces one legible rule at a time. Avoid changing input mapping, camera and collision simultaneously in a tiny touch viewport. |
| Enemy verbs | Hoppycats jump when the player jumps; Condarts fly and embed their beaks. | Give foes actions with consequences the player can observe: an amber sensor drone scans, pauses, then moves. A telegraphed pattern is better than contact damage on a random timer. |
| Power-up verbs | Elephant form can break things and manipulate water; bubbles catch foes and can serve as temporary footholds; Drill lets a player burrow in ground or ceiling. | A good mechanic answers more than one question. Our dash should let players cross a gap, skip a risky patrol, or earn a high-route cell without adding another touch button. |

Primary evidence: [Nintendo's gameplay-presentation recap](https://www.nintendo.com/us/whatsnew/experience-the-unexpected-in-super-mario-bros-wonder-gameplay-presentation/) and [Nintendo Australia game features](https://www.nintendo.com/au/games/nintendo-switch/super-mario-bros-wonder/).

### Rewards, freedom and assists

- **Layer mastery onto clearance.** Nintendo describes course clears and an alternative flower-coin purchase as routes to Wonder Seeds that unlock specific courses. Its secret-seeker guide documents special coins, flagpole-top goals and unusual exits. Our counterpart is a useful mandatory relay, optional discoverable cells, and a quick district replay; don't turn every cell into a story gate. [Developer interview, Part 3](https://www.nintendo.com/us/whatsnew/ask-the-developer-vol-11-super-mario-bros-wonder-part-3/); [Nintendo's secret-seeker guide](https://www.nintendo.com/en-ca/whatsnew/super-mario-bros-wonder-heres-a-few-tips-for-secret-seekers/)
- **Give players choices without splitting the cast.** One badge per course separates abilities from most character selections. Action badges change movement, Boost badges provide assistance, and Expert badges let players make a route harder. Some come from dedicated challenge levels. Our first pass needs neither skill trees nor collectible badges: use a safer low route and a faster high route, and consider a toggle for extra jump forgiveness if later player tests justify it. [Nintendo Australia game features](https://www.nintendo.com/au/games/nintendo-switch/super-mario-bros-wonder/); [Developer interview, Part 4](https://www.nintendo.com/au/news-and-articles/ask-the-developer-vol-11-super-mario-bros-wonder-chapter-4/)
- **Support is not a competitive feature by default.** Online live player shadows and standees can help revive players; in local co-op a partner can save a ghost. That is a reference for forgiving failure, not a reason to add networking. Keep retry distance short and only replay the section the player is learning. [Nintendo gameplay recap](https://www.nintendo.com/us/whatsnew/experience-the-unexpected-in-super-mario-bros-wonder-gameplay-presentation/)

## Art, animation and sound

**Design for the actual play camera.** Art director Masanobu Sato says the team tuned models to show expressions and travel direction together; a model may look distorted from an angle the player will not see. Even enemy animations supply information: a bite finally depicts the reason side contact hurts. For our hooded hero, preserve the supplied dark silhouette, shoes and proportions, make takeoff/apex/landing visibly different, and keep physics anchored to consistent feet rather than widening the hitbox to match a stretched dash frame. Give sprites stronger face/leading-edge separation against dark backgrounds; the contact edge of the roof should be more readable than the rain or scenery. [Developer interview, Part 2](https://www.nintendo.com/en-gb/News/2023/October/Ask-the-Developer-Vol-11-Super-Mario-Bros-Wonder-Chapter-2-2460633.html)

**Score can express input or a physical rule.** Sound director Koji Kondo describes instruments informing Foley; the jump sound's dynamics vary with the jump and sound for entering a pipe was timed to the animation rather than the input button. He also describes the team syncing Piranha Plants and then other geometry or enemies to music. Ninji Jump Party emerged from this prototype approach, and Rhythm Jump made a related idea available beyond that course. [Developer interview, Part 2](https://www.nintendo.com/en-gb/News/2023/October/Ask-the-Developer-Vol-11-Super-Mario-Bros-Wonder-Chapter-2-2460633.html); [Developer interview, Part 3](https://www.nintendo.com/us/whatsnew/ask-the-developer-vol-11-super-mario-bros-wonder-part-3/)

For Neon specifically:

- Trigger jump/dash/landing sounds on committed movement or contact. Vary the existing synthesized landing cue with engine-reported `land.speed`, not random gain; keep the floor-landing priority above the ambience. Use an independent sound toggle and do not autoplay.
- In a timed section the simulation owns phase. A subdued motor click and visible moving chevron announce the **same** change; muting must not affect motion or difficulty. Resume phase from frozen simulation after pause or a hidden tab, not from wall time/audio time.
- Playable transformation is not a screen filter. Prefer animation that changes traversability, or a short sequence of panels lighting up in the distance at a successful relay. Under reduced motion remove camera shakes/flashes but keep geometry state and silhouettes intact.
- Talking Flowers persisted as short, world-embedded reactions after an ambitious live-commentary prototype was cut. Our substitute is a terse service sign or relay transmission at the right moment, not a narrator at every jump. [Developer interview, Part 3](https://www.nintendo.com/us/whatsnew/ask-the-developer-vol-11-super-mario-bros-wonder-part-3/)

## Teach → test → twist for our three districts

This is a **design synthesis**, not a claim that Nintendo names a formal method in those interviews. Keep jump and dash inputs unchanged throughout.

| District | Teach safely | Test clearly | Twist / payoff |
|---|---|---|---|
| Metro Viaduct | First gap only needs a jump. Place a cell in the natural arc and let the landing be fully visible. | One wider gap and one clearly marked spike strip, separately. Show the dash on a safe ledge before ever demanding it. | At the relay, warm lights run down the viaduct; the second district's sign briefly becomes visible beyond the city canopy. No new traversal system needed. |
| Market Rooftops | Let a rooftop security shutter or service platform cycle once while the player watches from a safe ledge. Use a physical chevron, not only a color. | Apply the same cycle in one crossing. Retain a broad, slower bypass; let a faster optional high line reward the player with a cell. | A relay cue changes which platform is traversable, using existing jump/dash, and the market signs wake. Prefer an original mechanism that belongs to these roofs. |
| Last Signal | Briefly show the ridge route and patrolling sensor before the widest gap. | Combine jump, held direction, and dash with earlier patterns; checkpoint immediately before the demand, not after a long unrelated approach. | Lower audiovisual density at the approach, then repower skyline windows in distinct clusters on victory. Keep the courier in the final frame. |

### Review and ship gates

1. **Cold route:** A new player can get past the first couple of jumps without instructions outside the game. Test on portrait touch, landscape touch, and keyboard; confirm left/right plus jump or dash can be held simultaneously.
2. **Readable hazards:** The destination and the chief hazard are visible before takeoff on mobile; the timing challenge has a safe place to stand and watch. Validate jump-only and jump–dash gaps against actual physics, not a screenshot.
3. **One lesson per beat:** The market section is diagnosable after a failure, not arbitrary. Checkpoint retry preserves earned cells as intended; exits never require an optional flourish.
4. **Audio-equivalent:** Complete that section muted, with reduced motion, after a pause, and after tab visibility changes. No essential flash, special audio, fast color distinction, or fixed portrait restriction.
5. **Proof of polish:** Compare capture frames at takeoff, apex, dash and landing; review a short full, muted playthrough. Include at least one newcomer run and one skilled route. Test the visual restoration separately from the mechanical completion trigger.

**Do not port:** Nintendo names, sprites, dialogue, melodies, audio, course layouts or UI; online ghosts, a large roster, or a badge catalog. The useful reference is the intentional timing and readability of surprise. Our own art direction is the navy streetwear courier and Bengaluru's midnight metro, market and antenna skyline.
