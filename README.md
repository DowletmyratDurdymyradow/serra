# SERRA 6.2

SERRA 6.2 is a WebGL 2 / Three.js driving sandbox with procedural landscapes, 12 vehicles, freely explorable routes, autopilot, and weather, day/night, and seasonal controls, along with cinema and handheld support.

[Play in your browser](https://serra-drive.epiccacao128.chatgpt.site/)

![SERRA 6.2](SERRA-6.2.jpg)

## Source and Build

Build the game and open the generated `SERRA.html` in a WebGL 2 browser to play offline.

```bash
npm ci
npm run build
```

Run logic tests:

```bash
npm test
```

## Controls

- `W`/`S` or `Up`/`Down`: pedals
- `A`/`D` or `Left`/`Right`: steer
- `Space`: handbrake
- `P`: autopilot
- `C`: camera
- `V`: cinema
- `G`: garage

Touch and common gamepad controls are also supported.

[Документация на русском](README.ru.md)
