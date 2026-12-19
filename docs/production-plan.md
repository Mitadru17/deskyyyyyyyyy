# Neon Rooftops — research-to-release plan
**Scope:** a complete three-district web platformer based on the supplied hoodie art. This plan gates the final polish pass. The existing playable prototype is the regression baseline, not the finished build.

## What the benchmarks change
Read the individual analyses for source notes, authoring observations, and limits to transfer: [Celeste](celeste.md), [Ori](ori.md), [Rayman Legends](rayman-legends.md), [Super Mario Bros. Wonder](super-mario-wonder.md), [INSIDE](inside.md), [Dead Cells](dead-cells.md).

| Finding | Neon decision | Rejection |
|---|---|---|
| Input forgiveness is often invisible when working well | Preserve the prototype’s coyote time and jump buffer; keep required jump-and-dash timings reachable, short resets, optional cells | No harsher gaps just to lengthen the run |
| Staging and animation reinforce controls | Show the landing surface first; let the far skyline recede; use a distinct contact cue for roofs, a brief dash streak, and a readable three-frame drone | No decorative line may look like a new platform |
| Districts should play differently, not just recolor | Metro teaches gaps; bazaar mixes overhead threats with its long service crossing; ridge combines vertical changes and timed dashes | No visual rhythm that players must hear to succeed |
| Environmental change can carry story | Keep dialogue short; each completed relay visibly propagates warm light along the streetscape | No forced cutscene or lengthy dialogue |
| Stylized 2D can use spatial art without 3D physics | Draw bevels, contact shadows and facade material detail; interpose independent 3D-inspired layers at three motion rates | No perspective shift of the collision plane, no full 3D character that replaces the source style |
| Motion should not erase the original linework | Keep the source frames for main actions. Add a planted-foot 2D deformation rig with different torso and hood weights for subtle secondary motion | The JPEG is not a rigged 3D mesh or Mixamo input; do not claim motion capture |

## Art gates before final polish
1. Separate visual references: metro-blue, sodium-lit bazaar, violet mast district. Compare for strong silhouettes and sufficient quiet space around roofs. Backgrounds are original scenes, not screenshots from the benchmark games.
2. New visual targets: depth staging sheet and material/secondary-motion reference. Judge the former at phone size, and the latter against the character’s original proportions.
3. Freeze the physics prototype. Keep a desktop and phone baseline screenshot for before/after review.
4. Carry out the final art pass: image backdrop at far depth; generative silhouette layer at mid depth; roof-plane bevels/materials and structuring shadows; local controllable character deformation. Keep floor height and hitboxes identical.
5. Verify desktop keyboard, mobile touch/multitouch, natural landscape, locked-portrait Rotate, reduced motion, chapter win and restart, and no asset errors. Inspect rendered scenes on a phone-sized viewport before publishing.
6. Push an isolated GitHub branch without changing Room Archive’s main branch, deploy the same runtime files to a separate public Vercel project, and verify the public URL and push SHA.

## Art direction
- **Metro:** cool wet concrete, metal channel lips, distant elevated rail; pale cyan collision edge.
- **Bazaar:** rusted/corrugated metal bands, sparse amber signage, dark alleys; warm art contrasted with pink hazard cues.
- **Ridge:** insulated decking, ceramic equipment and silhouette masts against violet haze; restrained violet rim with pale safe highlights.
- Multi-rate horizontal parallax, midground silhouettes losing contrast with distance, and fog only below the dominant skyline. Reserve bright outlines for active edges and interactions.
- Keep all new animation original. A three-level route is deliberately finite, with optional mastery from collecting every cell.
