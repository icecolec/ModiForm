# ModiForm Roadmap

## First working milestone plan

### Phase 1: foundation

- Create the Vite + React + TypeScript app shell.
- Establish a clean source layout for UI, processing, and file IO.
- Add architecture and setup documentation.

### Phase 2: STL workflow

- Add STL upload and parsing.
- Render the imported model in a Three.js viewer.
- Normalize camera framing and basic scene lighting.

### Phase 3: projection controls

- Add left-panel controls for:
  - text or image source
  - emboss, engrave, or lithophane mode
  - axis selection
  - depth and intensity
  - placement, rotation, and scale
- Add a projection helper plane in the viewer.

### Phase 4: mesh modification

- Render text or image into a grayscale raster.
- Map the raster to the selected projection plane.
- Detect the outer surface per projection cell.
- Displace surface vertices to create relief.

### Phase 5: export and stability

- Add STL export of the modified mesh.
- Add loading and error states.
- Add reset-to-original behavior.

## Short implementation task list

- [x] Define MVP architecture and risks.
- [x] Choose the stack and library set.
- [x] Scaffold app and install dependencies.
- [x] Implement STL import and export utilities.
- [x] Implement raster generation for text and images.
- [x] Implement directional projection and displacement.
- [x] Build viewer and control panel.
- [x] Verify the local build.

## After milestone one

- Add support for `+x/-x`, `+y/-y`, `+z/-z`
- Add in-canvas transform handles
- Add Web Worker processing
- Add OBJ and 3MF import
- Consider backend processing for large jobs
