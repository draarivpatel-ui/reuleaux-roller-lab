# Draft Instructable: Parametric Reuleaux-Triangle Constant-Width Roller & Square-Hole Cam Lab

**Contest target:** Instructables “Made with Math”  
**Contest deadline noted for drafting:** January 25, 2027  
**Documentation status:** computational design draft only

> **Fabrication honesty notice:** This draft is based on CAD geometry, deterministic exports, mathematical verification, and browser simulation. No physical print, fit test, measurement, material test, or contest submission is claimed here. Every image placeholder below must remain a clearly labelled CAD render or software screenshot unless and until real fabrication evidence replaces it.

---

## Step 1 — Introduction: a shape that is not round but rolls like it is

A circle has the same width in every direction. Surprisingly, it is not the only shape with that property. A Reuleaux triangle is made from an equilateral triangle by replacing each side with a circular arc centred on the opposite vertex. Although it looks triangular, every pair of parallel support lines touching it is separated by the same distance `w`.

This project turns that idea into a printable demonstration bench:

1. a Reuleaux triangle roller,
2. a higher-order Reuleaux pentagon roller,
3. a parallel-rail rolling tray,
4. a square-pocket orbital frame inspired by the Watts square-hole mechanism,
5. an offline interactive mathematics studio that verifies the geometry instead of asking the reader to trust a picture.

The mathematical hook is that the object is not merely “sort of round.” Its support width is constant by construction, its perimeter obeys Barbier’s theorem, and the triangle reaches the Blaschke-Lebesgue minimum area for a constant-width planar curve.

**CAD-render image placeholder:** assembly overview showing both rollers, tray, and square frame. Label it as a CAD render.

---

## Step 2 — Why this is a “Made with Math” project

The bench demonstrates several exact results.

### Constant width

For a direction angle `theta`, define support extrema as the largest and smallest projections of the body onto that direction. The width is:

```text
width(theta) = max projection(theta) - min projection(theta)
```

For the ideal unfilleted Reuleaux polygons generated here, numerical support evaluation over dense direction scans matches the target width `w` to floating-point precision.

### Barbier’s theorem

Every curve of constant width `w` has perimeter:

```text
P = pi * w
```

The Reuleaux construction makes this especially visible: there are `n` arcs, each with radius `w` and angular sweep `pi / n`, so the total length is exactly `pi * w`.

### Blaschke-Lebesgue theorem

Among planar constant-width shapes, the Reuleaux triangle has minimum area:

```text
A = 0.5 * (pi - sqrt(3)) * w^2
```

For `w = 60 mm`, this is approximately `2537.175323 mm²`.

### Watts orbital sweep

A Reuleaux triangle rotating inside a sharp square of side `w` does not cover the extreme corner slivers. The exact covered fraction is:

```text
C / w^2 = 2*sqrt(3) + pi/6 - 3 ≈ 0.9877003907360535
```

That is approximately 98.77% coverage, not 100%. The remaining corner slivers are a useful lesson in the difference between a visual approximation and an exact envelope.

### Corner-fillet area

If a manufactured square pocket has corner radius `r`, each corner removes:

```text
r^2 - pi*r^2/4
```

from the sharp square area. For four corners, the exact remaining pocket area is:

```text
A_filleted = s^2 - 4 * (r^2 - pi*r^2/4)
```

The interactive studio reports this filleted-pocket coverage ratio directly.

---

## Step 3 — Digital materials and tools

### Digital parts

- Parametric JavaScript geometry generator
- Parametric OpenSCAD source
- Offline HTML5 Canvas simulator
- Binary STL exports
- SVG laser/plotting templates
- Deterministic test suite

### Software

- Node.js 20 or newer for generation and tests
- A modern HTML5 browser for the local simulator
- OpenSCAD, optional, for inspecting or modifying the CAD source
- A slicer, only if physical fabrication is later attempted

No npm packages, external CDN scripts, cloud services, or network resources are required by the project itself.

**Software screenshot placeholder:** local simulator opening screen. Label it as a software screenshot.

---

## Step 4 — Generate and verify the geometry

From the project folder, run:

```sh
npm test
npm run build
```

The test suite checks:

- circular arcs have radius `w`,
- support width remains constant across directions,
- perimeter equals `pi * w`,
- triangle area equals the Blaschke-Lebesgue minimum,
- square-pocket clearance is at least 0.35 mm per side in the default configuration,
- structural frame wall is at least 2.4 mm,
- each generated part fits within a 180 x 180 mm bed footprint,
- binary STL files have the correct length and triangle count,
- mesh edges are paired into a watertight manifold,
- signed mesh volume is positive,
- STL and SVG generation are deterministic.

The build writes binary STL files, SVG templates, a manifest with SHA-256 hashes, and the OpenSCAD source.

**Software screenshot placeholder:** terminal test summary. Do not edit the numbers; capture the output exactly as produced.

---

## Step 5 — Understand the parametric OpenSCAD model

The OpenSCAD customizer exposes:

- `constant_width`, the roller width `w`,
- `polygon_sides`, an odd count such as 3 or 5,
- `thickness`, roller thickness,
- `segments_per_arc`, export facet density,
- `vertex_fillet`, an optional printability aid,
- `fdm_clearance`, per-side pocket/rail clearance,
- `frame_wall`, structural wall around the square pocket,
- `part`, selecting a roller, tray, frame, or assembly.

The exact mathematical model uses `vertex_fillet = 0`. A nonzero fillet is intentionally described as a manufacturing approximation because softening vertices changes the ideal Reuleaux boundary.

**CAD-render image placeholder:** OpenSCAD customizer and model tree. Label it as a CAD render.

---

## Step 6 — Parallel-rail rolling demonstration

The rolling tray has two parallel raised rails separated to accommodate the constant-width roller with clearance. In the ideal mathematical demonstration, the roller remains tangent to parallel support lines separated by exactly `w`.

This demonstrates a subtle point: a constant-width body can support a flat plate at a constant separation even though the body is not circular. The centre of the shape is not generally fixed halfway between the supports in the same way as a circle, so “constant width” does not mean “constant centre height.” That distinction is a good classroom discussion prompt.

**CAD-render image placeholder:** roller between rails, front orthographic view. Label it as a CAD render.

---

## Step 7 — Square-pocket orbital frame

The square pocket has nominal side:

```text
s = w + 2 * clearance
```

The default `w = 60 mm` and `clearance = 0.4 mm` give `s = 60.8 mm`.

The rotating shape is positioned by exact support extrema rather than by a hand-drawn animation. For each rotation angle, the simulator:

1. rotates the exact circular-arc model,
2. computes horizontal and vertical support extrema,
3. translates the body so those extrema align with the square,
4. records the resulting centre position.

The red centre path is not circular. It is part of why a practical square-hole mechanism needs a floating or orbital drive rather than a fixed axle.

**Software screenshot placeholder:** square-pocket simulation with the red centre path. Label it as a software screenshot.

---

## Step 8 — Export STL and SVG templates

The browser export buttons generate files locally:

- roller STL,
- roller SVG outline,
- square-pocket frame SVG,
- rolling-tray SVG.

The Node build also generates deterministic copies. “Deterministic” means that unchanged inputs produce byte-identical outputs; it does not mean that every slicer or printer will produce identical physical parts.

SVG units are millimetres. Before using a laser cutter, plotter, or CNC workflow, verify import scaling independently. Do not assume that a particular program preserves millimetre units without checking.

**Software screenshot placeholder:** browser export controls. Label it as a software screenshot.

---

## Step 9 — Fabrication plan, not fabrication evidence

The following is a cautious starting plan only. It is **not** a validated print profile and **not** a claim that parts have been printed.

1. Inspect each STL in a slicer.
2. Confirm dimensions and orientation.
3. Use the machine manufacturer’s temperature and material guidance.
4. Print one small test roller first.
5. Measure printed width in multiple directions with calibrated calipers.
6. Measure the square pocket and rail separation.
7. Adjust horizontal expansion, hole compensation, or clearance for the specific machine and material.
8. Photograph original parts and record actual settings before making any physical-performance claim.

Suggested design checks before fabrication:

- default clearance is 0.40 mm per side, above the 0.35 mm project minimum;
- default frame wall is 12 mm, far above the 2.4 mm structural minimum;
- default generated parts individually fit within 180 x 180 mm;
- nonzero fillets may reduce exact constant-width behaviour;
- layer adhesion, material shrinkage, elephant foot, and printer calibration can all change fit.

**No physical photograph placeholder is included.** If the project is printed later, use only original photographs and state the printer, material, nozzle, layer height, slicer, orientation, and measured results honestly.

---

## Step 10 — Classroom prompts

Ask learners to predict before measuring or simulating:

1. Can a non-circular shape have constant width?
2. Does constant width mean constant area?
3. Does constant width mean the centre stays at a constant height?
4. Why is the Reuleaux triangle perimeter the same as a circle of diameter `w`?
5. Why does the rotating triangle fail to reach the square corners?
6. How much square area is covered exactly?
7. What happens to coverage if the pocket corners are intentionally filleted?
8. Why must manufactured clearance be included in a pocket but not in the ideal support-width theorem?

These prompts turn the object from a novelty into a verification exercise.

---

## Step 11 — Troubleshooting the computational workflow

### Tests do not run

Confirm that Node.js 20 or newer is available. The project has no dependency installation step.

### Browser modules do not load from a double-clicked file

Use the included local server. Some browsers restrict JavaScript modules opened directly through file URLs.

### STL looks faceted

Increase `segments_per_arc`. Faceting is a mesh export resolution issue, not an error in the underlying circular-arc mathematics.

### Frame fit is too tight in a future physical print

Do not claim a design flaw or success without measurement. First record actual printed dimensions, machine calibration, material, orientation, and slicer compensation. Then adjust clearance deliberately.

### SVG scale appears wrong in another program

Check that program’s unit import settings. SVG templates are emitted in millimetres, but downstream import behaviour varies.

---

## Step 12 — Publication honesty checklist

Before posting publicly, confirm every item:

- [ ] No person’s private information appears in text, metadata, screenshots, or file paths.
- [ ] No absolute local machine paths appear in the article.
- [ ] Every current image is labelled as a CAD render or software screenshot.
- [ ] No sentence claims a print succeeded unless it actually did.
- [ ] No sentence claims measured physical accuracy unless measurements were really taken.
- [ ] Any future physical photos are original and are accompanied by machine/material/settings context.
- [ ] Ideal math and manufacturing approximations are clearly distinguished.
- [ ] The 98.77% Watts coverage is not rounded up to a false “perfect square” claim.
- [ ] Contest eligibility, age, region, and entry requirements are reviewed directly before submission.
- [ ] Nothing is submitted automatically; a human reviews the final article and contest form.

---

## Draft conclusion

The Reuleaux roller bench is a compact way to connect geometry, calculus-like support functions, mechanical motion, manufacturing clearance, and computational verification. Its most important lesson is not simply that a Reuleaux triangle can roll. It is that mathematics lets us state precisely what is true, what is approximate, and what remains untested.

At this draft stage, the verified results are computational and geometric. Physical fabrication remains future work and must be documented independently if attempted.
