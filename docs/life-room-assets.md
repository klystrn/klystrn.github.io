# Life room: asset manifest

Every file under `public/models/life-room/` was made with Higgsfield. None of
it is a scan or photo of a real room. Shipped files are web derivatives:
- meshes: meshopt geometry with WebP textures
- textures: WebP, 256–1280 px

The original generations (2048 px PNG textures, 8–15 MB GLBs) are not in the
repository.

**Rights:** check the usage terms of the Higgsfield plan the assets were made
on before relying on them commercially. Nothing in these files identifies a
person or a real address. The window plates show a generic skyline.

## Meshes (image-to-3D)

Each mesh starts from a generated product-style reference image (`gpt_image_2_6`), which is then lifted to 3D.

| File | Reference job | Mesh job | Model / settings | Credits |
|---|---|---|---|---|
| sofa.glb | 4807ec35 | 0c7a3fe3 | Rodin Gen-2.5, High, PBR, 50K tri | 12.5 |
| chair.glb | b10fa99c | ce46bade | Rodin Gen-2.5, High, PBR, 50K tri | 12.5 |
| floorlamp.glb | 90e8ea8c | 33b76080 | Rodin Gen-2.5, High, PBR, 50K tri | 12.5 |
| tvconsole.glb | 13dd1620 | f9845e5c | Rodin Gen-2.5, High, PBR, 50K tri | 12.5 |
| speaker.glb | f08343b8 | af3103e9 | Rodin Gen-2.5, High, PBR, 50K tri | 12.5 |
| succulent.glb | d08c417c | 6ed0b307 | Rodin Gen-2.5, High, PBR, 50K tri | 12.5 |
| duck.glb | 0c398d04 | 485f69b0 | Rodin Gen-2.5 Fast, Low, PBR | 3 |
| teddy.glb | a4754196 | 7373a27a | Rodin Gen-2.5 Fast, Low, PBR | 3 |
| trophy.glb | a86f90c4 | 6f63ce9b | Rodin Gen-2.5 Fast, Low, PBR | 3 |
| camera.glb | a0989919 | 49856678 | Rodin Gen-2.5 Fast, Low, PBR | 3 |

**Rejected:**
- PC tower (`3206523f`): the glass panels confused the reconstruction, so the tower is built procedurally.
- Bookshelf (`2fa17bc4`): replaced by procedural shelving that fits exactly.
- Tree (`79de134b`): unusable output.

The first-round Fast meshes for the six pieces in the table were replaced by the High versions.

**Optimisation:** `gltf-transform optimize --compress meshopt --texture-compress webp`:
- sofa and chair: 1024 px textures
- floor lamp and TV console: 512 px
- small props: 256 px, simplified

## Textures

Prompts for these were flat, top-down, seamless material plates.

| File | Job | Notes |
|---|---|---|
| marble.webp, marble-r.webp | 17fb73cc | Nero Marquina marble. The roughness map comes from luminance. |
| rug.webp, rug-n.webp | 85abd59b | Flatweave wool. The normal map comes from luminance. |
| walnut.webp, walnut-n.webp, walnut-r.webp | 5d3ac5dc | Walnut grain. |
| plaster.webp, plaster-n.webp | 75e1b916 | Greyscale; the colour comes from the wall preset. |
| window-day / dusk / night.webp | 341a8fdc / 122905d8 / c4001871 | City view behind the glass. |

**Processing:** each plate's low-frequency lighting is divided out with a wrap-around blur so it tiles without seams. Normal and roughness maps are derived from luminance, with wrapped gradients.

## Everything else

These are procedural (three.js), with no generated assets:
- architecture
- shelving, desk, monitors and their chart screens
- PC
- TV and its abstract screen
- wall lights, watch and lamp
