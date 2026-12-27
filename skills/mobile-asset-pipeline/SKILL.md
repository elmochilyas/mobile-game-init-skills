# mobile-asset-pipeline

Create and import 3D / 2D game assets with Blender, optimized for mobile web and Capacitor WebView rendering.

## When to use

Adding models, textures, or environment assets to your mobile game. Use before assets appear in `www/`.

## Requirements

- Blender 4.2+ installed (5.3 recommended)
- `rust-blender-mcp` or `blender-mcp` MCP server connected (recommended) OR Blender opened manually

## Steps

### 1. Model in Blender

- Keep low-poly for mobile: aim under 10k triangles per object, under 50k per scene
- Use meters as units, Z up
- Name objects clearly (e.g. `Player`, `Ground`, `Coin`)

### 2. Optimize for mobile

- Decimate high-poly meshes (Blender: Modifiers → Decimate)
- Combine objects that share the same material (fewer draw calls)
- Use texture atlases instead of many separate images
- Bake lighting where possible instead of real-time lights

### 3. Export as glTF

```text
File → Export → glTF 2.0 (.glb / .gltf)
```

Settings:
- Include: Selected Objects only (or all)
- Format: `.glb` (single file, preferred for web)
- Compression: Draco mesh compression (optional, smaller downloads)
- Textures: Embed (recommended for single-file simplicity)

Save to `www/assets/models/` or `www/assets/textures/`.

### 4. Import into your game

In your web game (Three.js, PixiJS, or plain canvas):

```js
// Three.js example
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
const loader = new GLTFLoader();
loader.load('assets/models/player.glb', (gltf) => {
  scene.add(gltf.scene);
});
```

### 5. Verify on device

Build (`mobile-android-build`) and test (`mobile-device-test`) on a cheap Android phone. If frame rate drops, return to step 2 and reduce triangle count or texture size.

## Output

- Optimized `.glb` / `.gltf` files in `www/assets/`
- Asset loader code in your game
- Confirmed working on target device

## Next

Call `mobile-performance` to measure frame rate and draw calls on the device.

## Capabilities

None (asset pipeline guidance only).
