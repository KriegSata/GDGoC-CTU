# Connect Build Impact

A responsive identity page for GDGoC CTU. Serve `dist` with a static HTTP server (for example, `python -m http.server 8080 --directory dist`). No install or build is required. ES modules need HTTP; opening the HTML directly from disk shows the static fallback.

The hero uses a real Three.js WebGL scene: four extruded, beveled pieces with black sidewalls, recessed colored faces, physical materials, studio lighting, and cast shadows. The shape is modeled from the supplied brand reference; it is not a textured flat plane. Cursor tilt, gentle floating motion, and scroll rotation operate on the actual meshes.

The canvas spans the entire hero. Move the cursor to shift the view; hovering a colored piece lifts it on a damped spring. Drag anywhere in the scene to rotate, then release for decaying momentum. Click a piece or use Explore the pieces to separate and reassemble the four meshes. Scroll rotates and gently separates them as the headline moves behind the scene. Reset view restores the assembly and rotation. Keyboard arrows rotate, Enter toggles assembly, and Home resets. Horizontal touch drags rotate while vertical swipes scroll. The supplied background responds to cursor movement and full-page scroll with eased parallax.

Automatic animation pauses off screen, when the tab is hidden, when Auto motion is off, and for the operating-system reduced-motion preference. Dragging and keyboard rotation always work, including with reduced motion: the scene redraws only in response to input while ambient animation and background parallax remain stopped. If WebGL is unavailable or its context is lost, the supplied `dist/assets/logo-reference.png` appears instead.

Three.js 0.181.2 is pinned and served locally in `dist/vendor`, with its MIT license. The two modules are unmodified copies from `https://cdn.jsdelivr.net/npm/three@0.181.2/build/`. Header and footer marks remain in `dist/assets/logo.svg`.

Typography uses the locally served Space Grotesk variable font. Its SIL Open Font License is included in `dist/assets/fonts/OFL.txt`.

Run the interaction and asset checks with `node check.mjs`.

Browser regressions use Playwright: `node qa/browser-3d.cjs`. Set `PLAYWRIGHT_MODULE` and `BROWSER_EXECUTABLE` when using an existing Playwright/browser installation. These checks include mouse, keyboard, and touch interaction with automatic motion disabled and reduced motion enabled.
