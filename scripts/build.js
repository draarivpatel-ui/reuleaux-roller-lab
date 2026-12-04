import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { reuleauxPolygon } from '../src/geometry/reuleaux.js';
import { benchMeshes, validateBenchConstraints, trayDimensions, frameDimensions, DEFAULT_BENCH_PARAMETERS } from '../src/geometry/bench.js';
import { encodeBinarySTL, validateBinarySTL } from '../src/geometry/stl.js';
import { svgRollerTemplate, svgSquarePocketTemplate, svgTrayTemplate } from '../src/geometry/svg.js';
import { generateOpenSCAD } from '../src/geometry/scad.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');
const cad = join(root, 'cad');
mkdirSync(dist, { recursive: true });
mkdirSync(cad, { recursive: true });

const validation = validateBenchConstraints();
if (!validation.valid) {
  throw new Error(`default bench constraints failed: ${validation.errors.join('; ')}`);
}

const meshes = benchMeshes();
const files = new Map();
for (const [name, mesh] of Object.entries(meshes)) {
  const stl = encodeBinarySTL(mesh);
  const check = validateBinarySTL(stl);
  if (!check.valid) throw new Error(`${name} STL validation failed: ${check.errors.join('; ')}`);
  files.set(`${name}.stl`, Buffer.from(stl));
}

const triangleOutline = reuleauxPolygon({ width: 60, sides: 3, segmentsPerArc: 96 });
const pentagonOutline = reuleauxPolygon({ width: 60, sides: 5, segmentsPerArc: 96 });
files.set('reuleaux-triangle-template.svg', svgRollerTemplate(triangleOutline, { label: 'Reuleaux triangle roller w=60 mm' }));
files.set('reuleaux-pentagon-template.svg', svgRollerTemplate(pentagonOutline, { label: 'Reuleaux pentagon roller w=60 mm' }));
files.set(
  'square-pocket-frame-template.svg',
  svgSquarePocketTemplate({
    ...frameDimensions(DEFAULT_BENCH_PARAMETERS),
    label: 'Square pocket frame w=60 mm clearance=0.4 mm wall=12 mm',
  }),
);
files.set(
  'rolling-tray-template.svg',
  svgTrayTemplate({
    ...trayDimensions(DEFAULT_BENCH_PARAMETERS),
    label: 'Parallel rail rolling tray w=60 mm clearance=0.4 mm',
  }),
);
files.set('reuleaux_lab.scad', generateOpenSCAD());

for (const [name, contents] of files) {
  const directory = name.endsWith('.scad') ? cad : dist;
  writeFileSync(join(directory, name), contents);
}

const manifest = {
  generator: 'reuleaux-roller-lab',
  units: 'mm',
  deterministic: true,
  parameters: DEFAULT_BENCH_PARAMETERS,
  files: [...files.entries()].map(([name, contents]) => ({
    path: `${name.endsWith('.scad') ? 'cad' : 'dist'}/${name}`,
    sha256: createHash('sha256').update(contents).digest('hex'),
  })),
};
writeFileSync(join(dist, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`generated ${files.size + 1} deterministic files in dist/ and cad/`);
