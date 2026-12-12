# Homepage hero collection

Ten scenes: the existing burgundy winged-star hero plus nine new photographs generated with the built-in `image_gen` tool using the customer's product references. No stock product images were used.

- Website assets: `client/public/images/hero/` (1536px, 768px, and mobile crops).
- Retained original: `client/public/images/recognition-studio-1536.webp` and its 768px version.
- Exact prompts: `prompts.json`.
- Source reference paths and generated originals: `manifest.json` and `plan.json`.
- Original retained hero corresponds to the customer's RA-404 winged-star award.
- The last submitted batch contains a repeated RA-404 photograph; its product already appears in the retained first scene. All 29 distinct products from that batch are represented across the ten scenes, together with the earlier supplied lion, feathered-star, geometric-star and white plaque references.

Responsive WebP files are resized from generated originals. Mobile versions crop the empty left-side text area while retaining the product group. The original PNG generations remain in the local generated-images directory recorded in the manifest.

The carousel advances every 5 seconds with a 1.5-second cinematic dissolve. The outgoing photograph stays opaque underneath the incoming scene, with a subtle 2.5% camera zoom over 8 seconds. Headlines and descriptions fade in after 350ms and 550ms respectively. Each image has matching editorial copy and a light or dark text palette. Controls allow previous, next and pause/play. Autoplay pauses when the hero is out of view, the browser tab is hidden, or keyboard focus enters the hero; an explicit Play resumes it. Reduced-motion preferences start with autoplay off and suppress animation. The next image is decoded ahead of the transition.
