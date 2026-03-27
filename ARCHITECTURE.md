# ModiForm MVP Architecture

## Recommendation

Build the MVP as a frontend-first React + TypeScript web app with geometry processing in the browser.

This is the best Phase 1 architecture because it:

- gets us to a working upload -> configure -> preview -> export loop fastest
- avoids backend complexity before we validate the product workflow
- keeps the system easy to reason about while the projection math is still evolving
- fits the requested v1 approximation: directional relief on flat or moderately curved printable surfaces

We should defer a backend mesh service until we prove we need one for robustness, performance, or large-file handling.

## System Shape

### Frontend application

The React app owns:

- STL import
- projection controls
- 3D preview
- text/image raster generation
- directional relief application
- STL export

### Processing pipeline

1. User uploads an STL file.
2. The app parses the mesh into a `THREE.BufferGeometry`.
3. The user configures either:
   - text rendered into an offscreen canvas
   - a grayscale image rendered into an offscreen canvas
4. The app converts that source into a grayscale height field.
5. The user selects a projection axis (`x`, `y`, or `z`) and transform values.
6. The app maps the height field onto the mesh by planar directional projection.
7. A simple surface-selection heuristic identifies the outermost vertices on the active side per projection cell.
8. Those vertices are displaced along the chosen axis:
   - positive for emboss
   - negative for engrave
   - grayscale-scaled relief for lithophane mode
9. The modified geometry is previewed and exported as STL.

## MVP Geometry Strategy

### Chosen approach

For v1, use vertex displacement on the imported mesh instead of boolean CSG.

Why:

- much faster to implement reliably
- avoids manifold failures common with user-supplied STL booleans
- works well for the intended MVP use case
- exports cleanly because we are editing the existing mesh directly

### Projection model

The v1 projection is a directional planar projection:

- `z` projects onto the `xy` plane and displaces along `z`
- `y` projects onto the `xz` plane and displaces along `y`
- `x` projects onto the `yz` plane and displaces along `x`

### Surface selection heuristic

We will not attempt perfect arbitrary curved-surface wrapping in v1.

Instead:

- divide the projection area into a 2D grid
- detect the highest vertex on the chosen axis within each cell
- only displace vertices close to that outer surface

That keeps the relief on the intended printable side and reduces accidental modification of the back of the mesh.

## Component Breakdown

### UI layer

- `ControlPanel`
  - STL upload
  - text/image controls
  - mode selection
  - axis, placement, rotation, scale, and depth controls
  - apply, reset, and export actions
- `ModelViewer`
  - renders the active mesh
  - shows a projection helper plane
  - provides orbit controls, lighting, and framing

### Domain logic

- `stl.ts`
  - parse STL into geometry
  - export geometry back to STL
- `raster.ts`
  - render text to canvas
  - load image to canvas
  - produce grayscale sampling data
- `projection.ts`
  - convert settings into projection coordinates
  - compute outer-surface cells
  - apply emboss, engrave, or lithophane-style displacement

## Exact Stack

### Frontend

- React 18
- TypeScript
- Vite
- Three.js
- `@react-three/fiber`
- `@react-three/drei`

### Geometry and file handling

- `three/examples/jsm/loaders/STLLoader`
- `three/examples/jsm/exporters/STLExporter`

### Why no backend yet

A backend is not required for the first milestone because the core operation is:

- local to a single uploaded model
- deterministic
- feasible in browser memory for modest STL sizes
- easier to iterate on visually while we tune the workflow

If we later need stronger processing guarantees, the best upgrade path is a FastAPI or Node service dedicated to large or queued mesh jobs.

## Key Technical Risks And Mitigations

### Risk: user STLs are dense, malformed, or inconsistent

Mitigation:

- start with STL only
- surface parse and processing failures clearly
- avoid boolean ops that are fragile on imperfect meshes
- document practical file-size and mesh-quality expectations

### Risk: relief appears on the wrong side of the model

Mitigation:

- use the outer-surface-per-cell heuristic
- expose the axis choice clearly
- visualize the projection plane in the viewer
- keep reset and re-apply cheap

### Risk: preview and mesh result diverge

Mitigation:

- use the same raster source for preview and geometry processing
- keep transform math centralized in one module

### Risk: performance drops on large meshes

Mitigation:

- process only on explicit Apply, not on every keystroke
- keep the original geometry cached
- show loading state for geometry work
- move processing to a Web Worker or backend in a later phase

### Risk: exported detail looks rough

Mitigation:

- preserve normals after displacement
- explain that output quality depends on source mesh density
- recommend tessellated printable surfaces for crisp emboss detail

## Planned Evolution After MVP

1. Add positive and negative axis direction (`+z`, `-z`, and so on).
2. Add draggable in-viewport transform handles.
3. Move heavy processing into a Web Worker.
4. Add 3MF and OBJ import.
5. Add backend processing for large jobs.
6. Add higher-quality surface fitting and relief generation.
