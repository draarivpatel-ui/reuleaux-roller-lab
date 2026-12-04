export function generateOpenSCAD() {
  return `// Parametric Reuleaux-Triangle Constant-Width Roller & Square-Hole Cam Lab
// Local, dependency-free OpenSCAD source. Dimensions are millimetres.

/* [Geometry] */
constant_width = 60;       // constant width w of the roller
polygon_sides = 3;         // odd Reuleaux polygon side count: 3, 5, 7, ...
thickness = 12;            // roller thickness
segments_per_arc = 48;     // STL/export facet density
vertex_fillet = 0;         // optional printability fillet, approximate in OpenSCAD

/* [Bench] */
fdm_clearance = 0.4;       // per-side running clearance; minimum recommended 0.35
frame_wall = 12;           // structural wall around square pocket; minimum 2.4
frame_thickness = 5;
tray_base_thickness = 4;
tray_rail_width = 8;
tray_rail_height = 8;
tray_length = 2.4 * constant_width + 18;

/* [Output] */
part = "assembly"; // [assembly, triangle_roller, pentagon_roller, rolling_tray, square_pocket_frame]

function reuleaux_circumradius(w, n) = w / (2 * cos(90 / n));

function reuleaux_point(w, n, arc_index, step, steps) =
  let(
    m = (n - 1) / 2,
    rr = reuleaux_circumradius(w, n),
    centre_angle = 90 + 360 * arc_index / n,
    cx = rr * cos(centre_angle),
    cy = rr * sin(centre_angle),
    start_angle = centre_angle + 180 * m / n + 90,
    angle = start_angle + (180 / n) * step / steps
  ) [cx + w * cos(angle), cy + w * sin(angle)];

function reuleaux_points(w, n, steps) =
  [for (arc_index = [0:n - 1], step = [0:steps - 1])
    reuleaux_point(w, n, arc_index, step, steps)];

module reuleaux_outline(w, n, steps, fillet) {
  if (fillet > 0) {
    // Modelling aid for printability: a small closed/open offset chain softens vertices.
    // Set fillet to zero when exact constant-width geometry is required.
    offset(r = fillet / 2) offset(delta = -fillet / 2)
      polygon(points = reuleaux_points(w, n, steps), convexity = 4);
  } else {
    polygon(points = reuleaux_points(w, n, steps), convexity = 4);
  }
}

module reuleaux_prism(w, n, h, steps, fillet = 0) {
  linear_extrude(height = h, center = false)
    reuleaux_outline(w, n, steps, fillet);
}

module rolling_tray(w, clearance, base_h, rail_w, rail_h, length) {
  channel = w + 2 * clearance;
  tray_w = channel + 2 * rail_w;
  union() {
    translate([0, 0, base_h / 2])
      cube([length, tray_w, base_h], center = true);
    for (side = [-1, 1]) {
      translate([0, side * (channel / 2 + rail_w / 2), base_h + rail_h / 2])
        cube([length, rail_w, rail_h], center = true);
    }
  }
}

module rounded_square_prism(side, radius, h) {
  if (radius > 0) {
    linear_extrude(height = h, center = false)
      offset(r = radius) square([side - 2 * radius, side - 2 * radius], center = true);
  } else {
    linear_extrude(height = h, center = false)
      square([side, side], center = true);
  }
}

module square_pocket_frame(w, clearance, wall, h, corner_radius = 0) {
  inner = w + 2 * clearance;
  outer = inner + 2 * wall;
  difference() {
    translate([0, 0, h / 2]) cube([outer, outer, h], center = true);
    translate([0, 0, -0.1]) rounded_square_prism(inner, corner_radius, h + 0.2);
  }
}

module bench_assembly() {
  color([0.25, 0.55, 0.95])
    translate([-constant_width * 0.9, 0, tray_base_thickness + tray_rail_height])
      reuleaux_prism(constant_width, 3, thickness, segments_per_arc, vertex_fillet);
  color([0.45, 0.8, 0.45])
    translate([constant_width * 0.9, 0, tray_base_thickness + tray_rail_height])
      reuleaux_prism(constant_width, 5, thickness, segments_per_arc, vertex_fillet);
  color([0.75, 0.75, 0.72])
    rolling_tray(constant_width, fdm_clearance, tray_base_thickness,
      tray_rail_width, tray_rail_height, tray_length);
  color([0.95, 0.55, 0.25])
    translate([0, constant_width * 1.25, 0])
      square_pocket_frame(constant_width, fdm_clearance, frame_wall, frame_thickness, 0);
}

if (part == "triangle_roller") {
  reuleaux_prism(constant_width, 3, thickness, segments_per_arc, vertex_fillet);
} else if (part == "pentagon_roller") {
  reuleaux_prism(constant_width, 5, thickness, segments_per_arc, vertex_fillet);
} else if (part == "rolling_tray") {
  rolling_tray(constant_width, fdm_clearance, tray_base_thickness,
    tray_rail_width, tray_rail_height, tray_length);
} else if (part == "square_pocket_frame") {
  square_pocket_frame(constant_width, fdm_clearance, frame_wall, frame_thickness, 0);
} else {
  bench_assembly();
}
`;
}
