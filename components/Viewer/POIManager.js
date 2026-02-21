import * as pc from 'playcanvas';

// Shader definition for the modern circle node
const poiVertexShader = `
attribute vec3 aPosition;
attribute vec2 aUv;
uniform mat4 matrix_model;
uniform mat4 matrix_viewProjection;
varying vec2 vUv;
void main(void) {
    vUv = aUv;
    gl_Position = matrix_viewProjection * matrix_model * vec4(aPosition, 1.0);
}
`;

const poiFragmentShader = `
precision mediump float;
varying vec2 vUv;
uniform vec3 uColor;
uniform float uAlpha;
uniform float uHover;

void main(void) {
    // Circle math
    vec2 center = vec2(0.5, 0.5);
    float dist = distance(vUv, center);
    
    // Core radius and Border thickness
    float radius = 0.3;
    float border = 0.05;
    
    // Soft edges (AA)
    float delta = 0.01;
    
    float alpha = 0.0;
    
    // Inner Circle (Hollow-ish or semi-transparent?)
    // Let's do: Solid border, semi-transparent center
    
    // Border check
    float outerEdge = smoothstep(radius + border + delta, radius + border, dist);
    float innerEdge = smoothstep(radius, radius + delta, dist);
    float borderMask = outerEdge * innerEdge;
    
    // Center check
    float centerMask = smoothstep(radius, radius - delta, dist);
    
    // Mix
    vec3 finalColor = uColor;
    float borderAlpha = borderMask * 1.0; 
    float centerAlpha = centerMask * 0.4; // Semi transparent center
    
    alpha = borderAlpha + centerAlpha;
    
    // Hover effect: glow or size (size handled by scale usually, but color can shift)
    if (uHover > 0.5) {
        finalColor = mix(uColor, vec3(1.0, 1.0, 1.0), 0.3); // Whiten on hover
        alpha = alpha * 1.2; // Brighter
    }

    if (alpha < 0.01) discard;
    
    gl_FragColor = vec4(finalColor, alpha * uAlpha);
}
`;

export class POIManager {
    constructor(app, cameraEntity, onHoverChange, onPOISelect) {
        this.app = app;
        this.camera = cameraEntity;
        this.pois = []; // Array of { entity, data }
        this.onHoverChange = onHoverChange; // Callback(poiData, screenPos)
        this.onPOISelect = onPOISelect;     // Callback(poiData)
        this.hoveredEntity = null;

        // Raycasting
        this.ray = new pc.Ray();
        this.onMouseMove = this.onMouseMove.bind(this);
        this.onMouseDown = this.onMouseDown.bind(this);

        this.app.mouse.on(pc.EVENT_MOUSEMOVE, this.onMouseMove);
        this.app.mouse.on(pc.EVENT_MOUSEDOWN, this.onMouseDown);

        // Create Shared Texture for POIs
        this.poiTexture = this.createPoiTexture();
    }

    createPoiTexture() {
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');

        const cx = size / 2;
        const cy = size / 2;
        const radius = size / 2 - 4; // padding

        // 1. Draw Border (Outer Circle)
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#FFFFFF'; // White, to be tinted
        ctx.stroke();

        // 2. Draw Fill (Inner Circle)
        ctx.beginPath();
        ctx.arc(cx, cy, radius - 3, 0, 2 * Math.PI);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'; // Semi-transparent white
        ctx.fill();

        const texture = new pc.Texture(this.app.graphicsDevice, {
            width: size,
            height: size,
            format: pc.PIXELFORMAT_R8_G8_B8_A8,
            mipmaps: true,
            minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
            magFilter: pc.FILTER_LINEAR
        });
        texture.setSource(canvas);
        return texture;
    }

    addPOI(position, initialData) {
        const data = {
            id: Date.now(),
            position: { x: position.x, y: position.y, z: position.z },
            name: "New Point",
            description: "Description...",
            ...initialData
        };

        const entity = new pc.Entity();
        entity.addComponent('render', {
            type: 'plane',
        });

        // CUSTOM LAYER SETUP:
        // Create a 'POI' layer if it doesn't exist.
        // To ensure "Always On Top" visually, it must be rendered LAST in the composition.
        let poiLayer = this.app.scene.layers.getLayerByName('POI');
        if (!poiLayer) {
            poiLayer = new pc.Layer({ name: 'POI' });

            // Append to the VERY END of the layer list
            // This ensures it draws after World, Skybox, UI, everything (unless UI is strictly last, we can append after UI too).
            const list = this.app.scene.layers.layerList;
            const existingIndex = list.indexOf(poiLayer);

            if (existingIndex !== -1) {
                // Already in list, move to end?
                // For safety, removing and re-adding ensures it's last if we want that.
                // But generally just ensuring it's in the list is the first step.
                // If we want it ON TOP of splats (World), it just needs to be > World index.
                // But being last is safeguards against everything.
            } else {
                this.app.scene.layers.push(poiLayer);
            }

            // Ensure Camera renders this layer
            if (this.camera && this.camera.camera) {
                const currentLayers = this.camera.camera.layers;
                if (!currentLayers.includes(poiLayer.id)) {
                    this.camera.camera.layers = [...currentLayers, poiLayer.id];
                }
            }
        }

        // Re-verify layer order (forcing it to end if needed)
        // Note: Continuously pushing might be overkill, but let's check index.
        const list = this.app.scene.layers.layerList;
        const poiIndex = list.indexOf(poiLayer);
        const lastIndex = list.length - 1;
        if (poiIndex < lastIndex) {
            // It's not last. Let's move it to the end? 
            // Risky if other systems rely on order. 
            // Safest: Ensure it is AFTER 'World'.
            const worldLayer = this.app.scene.layers.getLayerByName('World');
            const worldIndex = list.indexOf(worldLayer);

            // If POI is before World, we have a problem.
            if (poiIndex <= worldIndex) {
                this.app.scene.layers.remove(poiLayer);
                this.app.scene.layers.insert(poiLayer, worldIndex + 1);
            }
        }

        if (poiLayer) {
            entity.render.layers = [poiLayer.id];
        }

        // Use StandardMaterial with our texture
        const material = new pc.StandardMaterial();

        // Use Emissive for bright, unlit look
        material.emissiveMap = this.poiTexture;
        material.emissive = new pc.Color(0, 0.8, 1); // Cyan
        material.emissiveIntensity = 1;

        // Opacity settings
        material.opacityMap = this.poiTexture;
        material.opacityMapChannel = 'a';
        material.blendType = pc.BLEND_NORMAL;

        // Visibility settings
        material.useLighting = false;
        material.depthTest = false; // Always visible (draw on top of existing buffer)
        material.depthWrite = false; // Don't write depth
        material.cull = pc.CULLFACE_NONE;

        material.update();
        entity.render.material = material;

        // DISABLE FRUSTUM CULLING
        if (entity.render.meshInstances.length > 0) {
            entity.render.meshInstances[0].cull = false;
        }

        // Add parent for rotation (Billboard effect)
        entity.addComponent('script');

        if (!this.app.scripts.has('smartBillboard')) {
            const SmartBillboard = class extends pc.ScriptType {
                initialize() {
                    this.camera = this.app.root.findByName('Camera');
                    this.vec = new pc.Vec3();
                    this.currentOpacity = 1.0;
                }
                update() {
                    if (this.camera) {
                        this.entity.lookAt(this.camera.getPosition());
                        this.entity.rotateLocal(90, 0, 0);

                        // Scale based on distance to keep visible
                        const dist = this.vec.sub2(this.entity.getPosition(), this.camera.getPosition()).length();

                        let s = Math.max(0.4, dist * 0.06);
                        s = Math.min(s, 6.0); // Max cap
                        this.entity.setLocalScale(s, s, s);

                        // Depth Occlusion Testing
                        if (this.app.raycastSplat) {
                            const start = this.camera.getPosition();
                            const end = this.entity.getPosition();
                            const totalDist = start.distance(end);

                            const hitPoint = this.app.raycastSplat(start, end);
                            let targetOpacity = 1.0;

                            if (hitPoint) {
                                const hitDist = start.distance(hitPoint);
                                // If the wall is closer than the POI, dim it
                                if (hitDist < totalDist - 0.4) {
                                    targetOpacity = 0.2;
                                }
                            }

                            // Smooth interpolate opacity
                            if (this.entity.render && this.entity.render.material) {
                                this.currentOpacity = pc.math.lerp(this.currentOpacity, targetOpacity, 0.1);
                                this.entity.render.material.opacity = this.currentOpacity;
                                this.entity.render.material.update();
                            }
                        }
                    }
                }
            };
            pc.registerScript(SmartBillboard, 'smartBillboard');
        }

        entity.script.create('smartBillboard');
        entity.setPosition(position);

        // Collider for raycasting (logic uses manual check)
        entity.addComponent('collision', {
            type: 'sphere',
            radius: 0.25
        });

        this.app.root.addChild(entity);

        const poi = { entity, data, material };
        this.pois.push(poi);
        return poi;
    }

    updatePreview(position) {
        if (!this.previewEntity) {
            this.previewEntity = new pc.Entity('PreviewPOI');
            this.previewEntity.addComponent('render', { type: 'plane' });
            this.previewEntity.setLocalEulerAngles(90, 0, 0);

            const material = new pc.StandardMaterial();
            material.emissiveMap = this.poiTexture;
            material.emissive = new pc.Color(1, 1, 0); // Yellow for preview
            material.opacityMap = this.poiTexture;
            material.opacityMapChannel = 'a';
            material.depthWrite = false;
            material.depthTest = false;
            material.blendType = pc.BLEND_NORMAL;
            material.opacity = 0.5; // Ghost
            material.update();

            this.previewEntity.render.material = material;

            // Assign to POI layer as well? Yes, to be visible over splats
            const poiLayer = this.app.scene.layers.getLayerByName('POI');
            if (poiLayer) this.previewEntity.render.layers = [poiLayer.id];

            if (this.previewEntity.render.meshInstances.length > 0) {
                this.previewEntity.render.meshInstances[0].cull = false;
            }
            this.app.root.addChild(this.previewEntity);
        }

        this.previewEntity.enabled = true;
        this.previewEntity.setPosition(position);

        if (this.camera) {
            this.previewEntity.lookAt(this.camera.getPosition());
            this.previewEntity.rotateLocal(90, 0, 0);
            const dist = new pc.Vec3().sub2(position, this.camera.getPosition()).length();
            const s = Math.max(0.4, dist * 0.06);
            this.previewEntity.setLocalScale(s, s, s);

            if (this.app.raycastSplat && this.previewEntity.render && this.previewEntity.render.material) {
                const start = this.camera.getPosition();
                const totalDist = start.distance(position);
                const hitPoint = this.app.raycastSplat(start, position);
                let targetOpacity = 0.8;

                if (hitPoint) {
                    const hitDist = start.distance(hitPoint);
                    if (hitDist < totalDist - 0.4) {
                        targetOpacity = 0.2;
                    }
                }
                this.previewEntity.render.material.opacity = targetOpacity;
                this.previewEntity.render.material.update();
            }
        }
    }

    hidePreview() {
        if (this.previewEntity) {
            this.previewEntity.enabled = false;
        }
    }

    removePOI(id) {
        const index = this.pois.findIndex(p => p.data.id === id);
        if (index !== -1) {
            const poi = this.pois[index];
            poi.entity.destroy();
            this.pois.splice(index, 1);
            if (this.hoveredEntity === poi) {
                this.hoveredEntity = null;
                if (this.onHoverChange) this.onHoverChange(null, null);
            }
        }
    }

    updatePOI(id, newData) {
        const poi = this.pois.find(p => p.data.id === id);
        if (poi) {
            poi.data = { ...poi.data, ...newData };
        }
    }

    onMouseMove(e) {
        if (!this.camera || !this.camera.camera) return;

        // Use PlayCanvas mouse event coordinates
        const from = this.camera.getPosition();
        const to = this.camera.camera.screenToWorld(e.x, e.y, this.camera.camera.farClip);

        let closestDist = Infinity;
        let hitPoi = null;

        const rayOrigin = from;
        const rayDir = new pc.Vec3().sub2(to, from).normalize();

        for (const poi of this.pois) {
            const pos = poi.entity.getPosition();
            const scale = poi.entity.getLocalScale().x;

            // Increased Radius Multiplier for easier detection (0.3 -> 0.6)
            // Visual is 0.3, but hitbox is 0.6 (2x visual size)
            const radius = 0.6 * scale;

            const m = new pc.Vec3().sub2(rayOrigin, pos);
            const b = m.dot(rayDir);
            const c = m.dot(m) - radius * radius;

            if (c > 0 && b > 0) continue;

            const discr = b * b - c;
            if (discr < 0) continue;

            let t = -b - Math.sqrt(discr);
            if (t < 0) t = -b + Math.sqrt(discr);

            if (t < closestDist) {
                closestDist = t;
                hitPoi = poi;
            }
        }

        // Handle Hover State
        if (hitPoi !== this.hoveredEntity) {
            if (this.hoveredEntity) {
                this.hoveredEntity.material.emissive = new pc.Color(0, 0.8, 1);
                this.hoveredEntity.material.update();
            }

            this.hoveredEntity = hitPoi;

            if (hitPoi) {
                this.hoveredEntity.material.emissive = new pc.Color(1, 1, 1);
                this.hoveredEntity.material.update();

                // Send hover state change to UI only if we are not editing
                if (this.onHoverChange && !this.editingPoiId) {
                    this.onHoverChange(hitPoi.data, { x: e.x, y: e.y });
                }
            } else {
                // Clear hover state from UI only if we are not editing
                if (this.onHoverChange && !this.editingPoiId) {
                    this.onHoverChange(null, null);
                }
            }
        } else if (hitPoi) {
            // Continually update screen coordinates of hover
            if (this.onHoverChange && !this.editingPoiId) {
                this.onHoverChange(hitPoi.data, { x: e.x, y: e.y });
            }
        }
    }

    clear() {
        this.pois.forEach(p => p.entity.destroy());
        this.pois = [];
        if (this.onHoverChange) this.onHoverChange(null, null);
    }

    onMouseDown(e) {
        if (!this.camera || !this.camera.camera) return;
        if (e.button !== pc.MOUSEBUTTON_LEFT) return;

        const from = this.camera.getPosition();
        const to = this.camera.camera.screenToWorld(e.x, e.y, this.camera.camera.farClip);

        let closestDist = Infinity;
        let hitPoi = null;

        const rayOrigin = from;
        const rayDir = new pc.Vec3().sub2(to, from).normalize();

        for (const poi of this.pois) {
            const pos = poi.entity.getPosition();
            const scale = poi.entity.getLocalScale().x;
            const radius = 0.6 * scale; // Match MouseMove

            const m = new pc.Vec3().sub2(rayOrigin, pos);
            const b = m.dot(rayDir);
            const c = m.dot(m) - radius * radius;

            if (c > 0 && b > 0) continue;
            const discr = b * b - c;
            if (discr < 0) continue;

            let t = -b - Math.sqrt(discr);
            if (t < 0) t = -b + Math.sqrt(discr);

            if (t < closestDist) {
                closestDist = t;
                hitPoi = poi;
            }
        }

        if (hitPoi && this.onPOISelect) {
            this.onPOISelect(hitPoi.data);
            e.event.preventDefault(); // Stop propagation if possible
            e.event.stopPropagation();
        }
    }

    createPulse(position) {
        // Create pulse entity
        const pulse = new pc.Entity('Pulse');
        pulse.addComponent('render', {
            type: 'plane' // Plane is better for 2D circle look on surface
        });

        // Use POI texture if available, or just a circle shader
        // Reuse the material from POIs but clone it
        const mat = new pc.StandardMaterial();
        mat.diffuse.set(0, 1, 1); // Cyan
        mat.opacity = 1;
        mat.blendType = pc.BLEND_NORMAL;
        mat.useLighting = false;
        mat.emissive.set(0, 1, 1);

        if (this.poiTexture) {
            mat.diffuseMap = this.poiTexture;
            mat.opacityMap = this.poiTexture;
            mat.alphaTest = 0.01;
        }

        mat.update();
        pulse.render.material = mat;

        // Lift slightly off surface to avoid z-fight
        // Since we don't have normal, we assuming mostly Y-up world or just look at camera.
        pulse.setPosition(position);

        pulse.setLocalScale(0.1, 0.1, 0.1);

        pulse.addComponent('script');
        pulse.script.create('billboard');
        pulse.script.create('pulseAnim');

        // Custom Layer? Use POI Layer to be on top?
        const poiLayer = this.app.scene.layers.getLayerByName('POI');
        if (poiLayer) {
            pulse.render.layers = [poiLayer.id];
        }

        this.app.root.addChild(pulse);
    }

    setEditingPOI(id) {
        this.editingPoiId = id;
        if (!id && this.onHoverChange) {
            this.onHoverChange(null, null); // Clear when stopping edit
        }
    }

    update(dt) {
        // Persistent Tooltip for Editing
        if (this.editingPoiId) {
            const poi = this.pois.find(p => p.data.id === this.editingPoiId);
            if (poi && this.camera && this.camera.camera && this.onHoverChange) {
                const pos = poi.entity.getPosition();
                const screenPos = this.camera.camera.worldToScreen(pos);
                // Force tooltip update
                this.onHoverChange(poi.data, { x: screenPos.x, y: screenPos.y });
            }
        }
    }

    destroy() {
        this.app.mouse.off(pc.EVENT_MOUSEMOVE, this.onMouseMove);
        this.app.mouse.off(pc.EVENT_MOUSEDOWN, this.onMouseDown);
        this.clear();
    }
}

// Define Billboard script globally (or register it if managing scripts centrally)
// We'll trust access to pc.
export function registerBillboard() {
    const Billboard = class extends pc.ScriptType {
        initialize() {
            this.camera = this.app.root.findByName('Camera'); // Simple lookup
        }
        update() {
            if (this.camera) {
                this.entity.lookAt(this.camera.getPosition());
                this.entity.rotateLocal(90, 0, 0); // Correct for Plane orientation
            }
        }
    };
    pc.registerScript(Billboard, 'billboard');
}

export function registerPulse() {
    const PulseAnim = class extends pc.ScriptType {
        initialize() {
            this.timer = 0;
            this.duration = 0.6;
            this.startScale = 0.1;
            this.endScale = 1.0;
        }
        update(dt) {
            this.timer += dt;
            const t = Math.min(this.timer / this.duration, 1.0);

            // Ease out
            const ease = 1 - Math.pow(1 - t, 3);

            const s = this.startScale + (this.endScale - this.startScale) * ease;
            this.entity.setLocalScale(s, s, s);

            // Fade out
            if (this.entity.render && this.entity.render.material) {
                this.entity.render.material.opacity = 1 - ease;
                this.entity.render.material.update();
            }

            if (this.timer >= this.duration) {
                this.entity.destroy();
            }
        }
    };
    pc.registerScript(PulseAnim, 'pulseAnim');
}
