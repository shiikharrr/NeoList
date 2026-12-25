# Design system

## Direction

Cinematic, calm, monochrome and mobile-first. The interface is a black-and-white backdrop for colorful movie, TV and anime artwork. Use restrained gradients for lighting, brushed-metal depth and subtle highlights rather than decorative color.

## Monochrome tokens

| Token | Value |
| --- | --- |
| Background | #080808 |
| Surface | #141414 |
| Elevated surface | #202020 |
| Border | #333333 |
| Primary text | #FFFFFF |
| Secondary text | #A3A3A3 |
| Primary button | #FFFFFF |
| Button text | #080808 |

Primary, hover, active, input, card, dialog and filter states use this palette consistently. Visible keyboard focus uses a white outline with offset. Interactive targets remain comfortable on touch devices and maintain contrast against the dark surfaces.

Display typography uses Space Grotesk; body uses Inter with system fallbacks. Lucide supplies icons. Use spacing in increments of 4px and rounded cards, inputs and chips. Respect reduced motion.

## Film reel hero

Home uses `FilmReelArtwork` with a photorealistic, fully wound metal spool. Its face turns on the axle as a curved SVG strip feeds out from behind the front rim. Once the strip opens, three fictional poster images appear in the frames, starting next to the reel. The CSS sequence runs once. Reduced motion shows the finished composition immediately.

The local WebP files are generated artwork. The [asset prompts](HERO-ART.md) describe the spool and the three-panel poster fixture. Keep the axle, rim mask and frame crops aligned when replacing the images.

## Navigation
The approved WAHHList rounded wordmark uses the supplied logo sheet through `BrandLogo`, with white lettering on the dark interface. Desktop navigation uses a 192px wordmark and mobile uses 144px. The separate film-strip W emblem is used for the browser icon. Preserve the supplied artwork.

Home, Discover, Collection, Playlists and Profile. Use bottom navigation on phones and a sidebar when space permits. Provide usable empty, loading and error states.
