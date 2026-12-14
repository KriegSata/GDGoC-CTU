# Connect Build Impact

A responsive identity page for GDGoC CTU. Serve `dist` with a static HTTP server (for example, `python -m http.server 8080 --directory dist`). No install or build is required. ES modules need HTTP; opening the HTML directly from disk shows the static fallback.

The brand and its “Curious minds. Shared momentum.” tagline share one fixed header at the top-left of the screen. The fullscreen hero fits each of the three headline rows to its available width and height after font loading and resizing. Navigation links, secondary hero captions, hover hints, and the mouse-scroll prompt are removed.

The hero uses a real Three.js WebGL scene: four extruded, beveled pieces with black sidewalls, recessed colored faces, physical materials, and studio lighting. There is no cast shadow or shadow rendering pass. The shape is modeled from the supplied brand reference; it is not a textured flat plane. Cursor tilt, gentle floating motion, and scroll rotation operate on the actual meshes.

The logo fills more of the hero, with a closer camera and room for separated pieces on mobile. Its glossy black glass shell has polished bevels and studio-strip reflections. Colored faces and exposed fracture cuts use physical transmission, thickness, and clearcoat. Fracture geometry preserves black material on the original outer boundary and tinted glass on new interior cuts. The canvas and fallback use 86% opacity so the dark shell stays visible with some background transparency.

The canvas spans the entire hero. Hover over the logo to shatter it into 28 irregular, layered 3D shards that scatter in depth and tumble independently. Matching Voronoi cuts partition each capsule and all its colored face layers; exposed cuts have real extruded thickness. Move away to spring the shards back into the seamless original mark. A stable hover area prevents flicker as fragments move away from the cursor. Hold and drag to rotate the broken logo; touch users can tap to keep the shards separated. Keyboard arrows rotate, Enter toggles fracture, and Home resets. There are no motion indicators or scene control buttons. Horizontal touch drags rotate while vertical swipes scroll. The supplied background responds to cursor movement and full-page scroll with eased parallax.

Motion stays enabled regardless of the operating-system reduced-motion preference, with no motion toggle. WebGL, CSS animation, cursor response, and background parallax remain active while visible. Rendering pauses only when the scene is off screen or the tab is hidden, and resumes on return. If WebGL is unavailable or its context is lost, the supplied `dist/assets/logo-reference.png` appears instead.

Three.js 0.181.2 is pinned and served locally in `dist/vendor`, with its MIT license. The two modules are unmodified copies from `https://cdn.jsdelivr.net/npm/three@0.181.2/build/`. Header and footer marks remain in `dist/assets/logo.svg`.

Typography uses the locally served Space Grotesk variable font. Its SIL Open Font License is included in `dist/assets/fonts/OFL.txt`.

Run the interaction and asset checks with `node check.mjs`.

Browser regressions use Playwright: `node qa/browser-3d.cjs`. Set `PLAYWRIGHT_MODULE` and `BROWSER_EXECUTABLE` when using an existing Playwright/browser installation. These checks include mouse, keyboard, touch, and continued animation and parallax when reduced motion is requested or changed at runtime.

GitHub Pages deploys `dist` automatically when site files change on `main`. The production site is at <https://kriegSata.github.io/GDGoC-CTU/>.
