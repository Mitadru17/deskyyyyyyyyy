# Neon Rooftops: Bengaluru After Hours

At 1:47 a.m. the neighbourhood goes dark. A rooftop courier has one run to wake up the metro, bazaar and ridge relays.

A static, dependency-free 2D browser platformer. To run it locally:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. Use Arrow Left/Right or A/D, Space to jump, Shift/X to dash, and Escape to pause. On touch, use the thumb controls. The Rotate button rotates the game inside portrait mode if the phone's auto-rotate is locked. Audio is optional and starts only after a gesture.

## Artwork

The player's eight original poses were supplied as a reference by Mitadru Roy and composited as transparent animation frames. Additional scenery and props were generated for the game. The action animation is a 2D frame sequence. A small 2D mesh adds subtle hood and torso motion to idle while keeping the feet planted. No Mixamo rigs or external model downloads are required. Sound and music are synthesized locally using the Web Audio API.

## Deployment

Serve the runtime files and the art folder from the project root with any static host. Vercel: use the Other preset and leave build/install commands blank.

## Design research and reference art

The prototype was tested before the visual redesign. The final pass preserves
the 2D collision plane; background motion, facade lighting, and roof
materials give the scene depth without changing where players can land.

- [Production plan and visual rules](docs/production-plan.md)
- [Celeste](docs/celeste.md) · [Ori and the Will of the Wisps](docs/ori.md) · [Rayman Legends](docs/rayman-legends.md)
- [Super Mario Bros. Wonder](docs/super-mario-wonder.md) · [INSIDE](docs/inside.md) · [Dead Cells](docs/dead-cells.md)
- [Depth reference](docs/ref-depth.webp) · [Material and lighting reference](docs/ref-materials.webp)

The references are original concept art, not in-game screenshots.
