# Connect Build Impact

A responsive identity page for GDGoC CTU. Serve `dist` with a static HTTP server (for example, `python -m http.server 8080 --directory dist`). No install or build is required. ES modules need HTTP; opening the HTML directly from disk shows the static fallback.

The hero uses a real Three.js WebGL scene: four extruded, beveled pieces with black sidewalls, recessed colored faces, physical materials, studio lighting, and cast shadows. The shape is modeled from the supplied brand reference; it is not a textured flat plane. Cursor tilt, gentle floating motion, and scroll rotation operate on the actual meshes.

The logo fills more of the hero, with a closer camera and room for separated pieces on mobile. The rendered canvas and fallback image use 62% opacity so the headline and background show through while all four colors remain visible. Applying opacity to the completed render keeps the layered geometry from accumulating into an opaque surface.

The canvas spans the entire hero. Hover over the logo to spring its four colored pieces apart and tilt them independently; move away to reassemble. A stable hover area prevents flicker as pieces move out from under the cursor. Drag anywhere in the scene to rotate, then release for decaying momentum. Click a piece or use Explore the pieces to keep the four meshes separated; the button and keyboard work on touch devices too. Scroll rotates and gently separates them as the headline moves behind the scene. Reset view restores the assembly and rotation. Keyboard arrows rotate, Enter toggles assembly, and Home resets. Horizontal touch drags rotate while vertical swipes scroll. The supplied background responds to cursor movement and full-page scroll with eased parallax.

Motion stays enabled regardless of the operating-system reduced-motion preference, with no motion toggle. WebGL, CSS animation, cursor response, and background parallax remain active while visible. Rendering pauses only when the scene is off screen or the tab is hidden, and resumes on return. If WebGL is unavailable or its context is lost, the supplied `dist/assets/logo-reference.png` appears instead.

Three.js 0.181.2 is pinned and served locally in `dist/vendor`, with its MIT license. The two modules are unmodified copies from `https://cdn.jsdelivr.net/npm/three@0.181.2/build/`. Header and footer marks remain in `dist/assets/logo.svg`.

Typography uses the locally served Space Grotesk variable font. Its SIL Open Font License is included in `dist/assets/fonts/OFL.txt`.

Run the interaction and asset checks with `node check.mjs`.

Browser regressions use Playwright: `node qa/browser-3d.cjs`. Set `PLAYWRIGHT_MODULE` and `BROWSER_EXECUTABLE` when using an existing Playwright/browser installation. These checks include mouse, keyboard, touch, and continued animation and parallax when reduced motion is requested or changed at runtime.
