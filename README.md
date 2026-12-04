# Parametric Reuleaux-Triangle Constant-Width Roller & Square-Hole Cam Lab

A zero-dependency, local-only mathematics and CAD bench for the Instructables **Made with Math** contest draft. It generates and verifies constant-width Reuleaux polygon rollers, a parallel-rail rolling tray, and a square-pocket orbital frame.

## What is included

- Exact circular-arc Reuleaux geometry for odd regular polygons, including triangle and pentagon rollers.
- Parametric binary STL generation in pure JavaScript; no npm packages or external geometry kernel are required.
- Parametric OpenSCAD source in `cad/reuleaux_lab.scad`.
- Offline HTML5 Canvas studio in `web/index.html` with:
  - constant-width support verification,
  - Barbier perimeter check `P = pi * w`,
  - Blaschke-Lebesgue triangle area `A = 0.5 * (pi - sqrt(3)) * w^2`,
  - parallel-rail rolling visualisation,
  - contact-constrained square-pocket orbital sweep,
  - exact Watts sharp-square coverage coefficient `2*sqrt(3) + pi/6 - 3`,
  - exact rounded-corner pocket area/coverage calculations,
  - browser-local STL and SVG export.
- Deterministic `node --test` suite covering geometry, mesh watertightness, positive volume, STL round trips, dimensional constraints, SVG determinism, and OpenSCAD generation.

## Quick start

Requires Node.js 20 or newer. There are no dependencies to install.

```sh
npm test
npm run build
npm run serve
```

Then open the local address printed by the serve command. The server binds only to `127.0.0.1`.

OpenSCAD is optional and is not required for the JavaScript STL pipeline. If installed, open `cad/reuleaux_lab.scad` and choose the `part` customizer parameter.

## Default bench parameters

| Parameter | Default | Constraint checked |
|---|---:|---|
| Constant width `w` | 60 mm | positive |
| Roller thickness | 12 mm | positive |
| FDM clearance per side | 0.40 mm | at least 0.35 mm |
| Frame structural wall | 12 mm | at least 2.4 mm |
| Generated part footprint | 84.8-162 mm max dimension | within 180 x 180 mm |
| STL topology | closed triangle mesh | every edge paired, positive signed volume |

The optional roller vertex fillet is a printability modelling aid. Exact constant-width mathematical verification is performed with the unfilleted curve.

## Generated artifacts

`npm run build` writes deterministic copies of:

- `dist/triangleRoller.stl`
- `dist/pentagonRoller.stl`
- `dist/rollingTray.stl`
- `dist/squarePocketFrame.stl`
- `dist/reuleaux-triangle-template.svg`
- `dist/reuleaux-pentagon-template.svg`
- `dist/square-pocket-frame-template.svg`
- `dist/rolling-tray-template.svg`
- `dist/manifest.json`
- `cad/reuleaux_lab.scad`

The manifest records SHA-256 hashes. No timestamps or random values are embedded in generated geometry or SVG output.

## Repository layout

```text
src/geometry/   exact math, meshing, STL, SVG, OpenSCAD generation
web/            offline Canvas studio
scripts/        local build and static-server utilities
test/           deterministic node:test suite
cad/            generated parametric OpenSCAD source
dist/           generated deterministic STL/SVG artifacts
INSTRUCTABLES_GUIDE.md
```

## Honesty and fabrication status

This repository contains a computational design, CAD geometry, simulation, export pipeline, and draft documentation. It does **not** contain evidence of a completed physical print, physical measurement, material validation, or contest submission. Any physical fabrication claims must be added only after actual fabrication and measurement, with original photographs and clearly reported machine/material/settings.

## License / usage

The project is private draft material and currently marked `UNLICENSED` in `package.json`. Choose and document an explicit license before public distribution.
