# MAN OF STEEL Gym — Goldwings, Coimbatore

Redesigned website: a dark gold theme, realistic liquid-glass panels, and a 3D fighter in the hero.

## Run locally
It's a static site. Serve the folder with any web server:

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080.

## Structure
- `index.html`: all sections (hero, training, membership, hours and map, enquiry, CTA, footer)
- `assets/css/style.css`: theme, liquid glass, layout
- `assets/js/main.js`: liquid-glass refraction engine, live opening hours (IST), WhatsApp enquiry form, reveals
- `assets/js/hero3d.js`: three.js hero scene, built from `src/hero3d.js`
- `assets/js/smooth.js`: inertia smooth scrolling (Lenis), built from `src/smooth.js`
- `assets/models/fighter.glb`: 3D model, slimmed from 8.4 MB to 1.2 MB

Rebuild after editing `src/hero3d.js`. `npm run build` rebuilds the 3D bundle and copies the site into `dist/`, which Vercel serves (see `vercel.json`):

```bash
npm install && npm run build
```

## Liquid glass
Each `.lg` element gets a generated displacement map of a glass slab with a convex bezel. The map is applied as an SVG `backdrop-filter` with slight RGB dispersion, so content behind the glass bends at the rim. A specular rim follows the pointer. Chromium browsers get full refraction; Safari and Firefox fall back to frosted glass.

## Business details used
- Phone and WhatsApp: +91 76399 73981
- Hours: Monday–Saturday, 5:00–10:00 AM and 5:00–9:00 PM
- Address: 41/B, Duraisamy Nagar, Goldwings, Civil Aerodrome Post, Coimbatore
- Plans: Monthly ₹1,800 · Quarterly ₹4,000 · Half-Yearly ₹7,000 · Annual ₹12,000 · Personal training ₹8,000 (duration to confirm)

## Credits
3D model "MMA Fighter" by [3dUVpro](https://sketchfab.com/3dUVpro), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The credit is kept in a comment in `index.html` (it is no longer shown on the page).

## Performance
- Animations use only `opacity` and `transform`, so the GPU handles them without repainting.
- Liquid glass looks the same whether the page is still or scrolling. The SVG filter does only the refraction (one displacement map); blur and tint are native CSS filters chained after it, and the specular rim is a pre-rendered image layer, which keeps it cheap enough to stay on while scrolling.
- The hero's 3D adjusts its resolution to keep frames under about 16 ms, and pauses when off screen or when the tab is hidden.
