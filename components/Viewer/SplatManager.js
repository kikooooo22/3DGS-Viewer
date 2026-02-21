import * as pc from 'playcanvas';

export class SplatManager {
    constructor(app) {
        this.app = app;
        this.splatEntity = null;
        this.loadIdCounter = 0;
    }

    async loadModel(url, type) {
        // Clear previous model
        if (this.splatEntity) {
            this.splatEntity.destroy();
            this.splatEntity = null;
        }

        const currentLoadId = ++this.loadIdCounter;

        return new Promise((resolve, reject) => {
            let assetType = 'gsplat';
            // PlayCanvas uses 'gsplat' for both usually if configured, 
            // but we might need specific handling for SOG if it's not auto-detected.

            // For now, rely on file extension or type passed.
            // Note: In vanilla PlayCanvas engine, we might need to register the parser for .sog or .ply 
            // if not built-in. Assuming PlayCanvas 1.65+ has native support.

            // Ensure we give PlayCanvas a hint about the file extension
            // When using Blob URLs, the extension is lost.
            const filename = type === 'sog' ? 'model.sog' : 'model.ply';

            const asset = new pc.Asset('GaussianSplat', 'gsplat', {
                url: url,
                filename: filename
            });

            this.app.assets.add(asset);

            asset.ready(() => {
                // Ignore if a newer load has started
                if (currentLoadId !== this.loadIdCounter) {
                    return resolve(null); // Just resolve null silently 
                }

                const entity = new pc.Entity('SplatModel');

                entity.addComponent('gsplat', {
                    asset: asset
                });

                // Flip the model (often needed for splats from certain tools)
                entity.setLocalEulerAngles(180, 0, 0);

                this.app.root.addChild(entity);
                this.splatEntity = entity;

                // Add approximate collider for picking
                // Try to get AABB from the splat resource
                let halfExtents = new pc.Vec3(5, 5, 5); // Default
                let center = new pc.Vec3(0, 0, 0);

                // Access the internal splat resource if exposed
                // Note: The PlayCanvas gsplat component architecture varies.
                // Usually entity.gsplat.resource or asset.resource.
                // If it's a PLY/Splat resource, it might have an AABB.

                if (entity.gsplat && entity.gsplat.splat) {
                    // 1.65+ native splat
                    const splat = entity.gsplat.splat;
                    if (splat.aabb) {
                        halfExtents.copy(splat.aabb.halfExtents);
                        center.copy(splat.aabb.center);
                    }
                } else if (asset.resource && asset.resource.aabb) {
                    // Custom loader resource might have AABB
                    halfExtents.copy(asset.resource.aabb.halfExtents);
                    center.copy(asset.resource.aabb.center);
                }

                entity.addComponent('collision', {
                    type: 'box',
                    halfExtents: halfExtents,
                    center: center
                });

                entity.addComponent('rigidbody', {
                    type: 'static',
                    friction: 0.5,
                    restitution: 0.5
                });

                // Helper to frame the model
                // PlayCanvas gsplat component might not have automatic bounds easily accessible immediately, 
                // but we can try to guess or reset to 0,0,0 and scale 1.
                // Best practice: Focus camera on 0,0,0 with distance dependent on some bound.
                // Standard GS usually centered at 0 or reasonable range. 
                // We'll expose the entity so Scene can frame it.

                resolve(entity);
            });

            asset.on('error', (err) => {
                console.error('Error loading splat:', err);
                reject(err);
            });

            this.app.assets.load(asset);
        });
    }
}
