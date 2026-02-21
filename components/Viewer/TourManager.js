import * as pc from 'playcanvas';

export class TourManager {
    constructor(app, cameraEntity) {
        this.app = app;
        this.camera = cameraEntity;
        this.keyframes = []; // { position, rotation, duration }
        this.isPlaying = false;
        this.currentKeyframeIndex = -1;
        this.mode = 'loop'; // 'loop', 'boomerang', 'linear'
        this.boomerangDirection = 1; // 1 for forward, -1 for backward
        this.tourScript = null;
        this.showPath = false; // Toggle for visual rendering
        this.time = 0; // For path animation

        // Material for Keyframe Nodes
        this.nodeMaterial = new pc.StandardMaterial();
        this.nodeMaterial.emissive = new pc.Color(0, 1, 1);
        this.nodeMaterial.emissiveIntensity = 2.0;
        this.nodeMaterial.useLighting = false;
        this.nodeMaterial.depthTest = false;
        this.nodeMaterial.update();

        this.keyframeNodes = [];

        this.onMouseDown = this.onMouseDown.bind(this);
        this.app.mouse.on(pc.EVENT_MOUSEDOWN, this.onMouseDown);

        this.initUpdateLoop();
    }

    initUpdateLoop() {
        const TourScript = class extends pc.ScriptType {
            update(dt) {
                const mgr = this.manager;
                if (!mgr) return;
                mgr.time += dt;

                mgr.updateKeyframeNodes();

                // Draw Animated Visual Path
                if (mgr.showPath && mgr.keyframes.length > 1) {
                    const drawAnimatedSegment = (p1, p2) => {
                        const dir = new pc.Vec3().sub2(p2, p1);
                        const length = dir.length();
                        dir.normalize();

                        const dashLength = 0.5;
                        const gapLength = 0.5;
                        const cycle = dashLength + gapLength;

                        // Shift backwards visually so it looks like it flows p1 -> p2
                        const shift = (mgr.time * 2.0) % cycle;

                        for (let d = -cycle + shift; d < length; d += cycle) {
                            if (d > length) break;
                            const dStart = Math.max(0, d);
                            const dEnd = Math.min(d + dashLength, length);
                            if (dEnd > 0 && dStart < length) {
                                const start = new pc.Vec3().copy(dir).scale(dStart).add(p1);
                                const end = new pc.Vec3().copy(dir).scale(dEnd).add(p1);
                                mgr.app.drawLine(start, end, pc.Color.CYAN, false);
                            }
                        }
                    };

                    for (let i = 0; i < mgr.keyframes.length - 1; i++) {
                        drawAnimatedSegment(mgr.keyframes[i].position, mgr.keyframes[i + 1].position);
                    }
                    if (mgr.mode === 'loop' && mgr.keyframes.length > 2) {
                        drawAnimatedSegment(mgr.keyframes[mgr.keyframes.length - 1].position, mgr.keyframes[0].position);
                    }
                }

                if (mgr.isPlaying) {
                    const ct = mgr.camera.script.cameraTransition;
                    if (ct && ct.isTransitioning) return; // Wait until arrived

                    if (mgr.isPausing) {
                        mgr.pauseTimer -= dt;
                        if (mgr.pauseTimer <= 0) {
                            mgr.isPausing = false;
                            mgr.moveToNextKeyframe();
                        }
                    } else {
                        // Just arrived (or start of playback)
                        const currentKF = mgr.keyframes[mgr.currentKeyframeIndex];
                        mgr.pauseTimer = currentKF ? (currentKF.pause || 0) : 0;
                        if (mgr.pauseTimer > 0) {
                            mgr.isPausing = true;
                        } else {
                            mgr.moveToNextKeyframe();
                        }
                    }
                }
            }
        };

        if (!this.app.scripts.has('tourScript')) {
            pc.registerScript(TourScript, 'tourScript');
        }

        if (!this.camera.script) {
            this.camera.addComponent('script');
        }

        this.tourScript = this.camera.script.create('tourScript');
        this.tourScript.manager = this;
    }

    updateKeyframeNodes() {
        // Only render physical nodes if showPath is true
        if (!this.showPath) {
            this.clearKeyframeNodes();
            return;
        }

        // Add/Remove nodes to match keyframe count
        while (this.keyframeNodes.length < this.keyframes.length) {
            const entity = new pc.Entity('KeyframeNode');
            entity.addComponent('render', {
                type: 'sphere',
                material: this.nodeMaterial
            });
            // Small visible sphere
            entity.setLocalScale(0.3, 0.3, 0.3);

            // Put in POI layer so it renders on top
            const poiLayer = this.app.scene.layers.getLayerByName('POI');
            if (poiLayer) {
                entity.render.layers = [poiLayer.id];
            }

            // Collider for picking
            entity.addComponent('collision', {
                type: 'sphere',
                radius: 0.3
            });

            this.app.root.addChild(entity);
            this.keyframeNodes.push(entity);
        }

        while (this.keyframeNodes.length > this.keyframes.length) {
            const node = this.keyframeNodes.pop();
            node.destroy();
        }

        // Update Positions
        for (let i = 0; i < this.keyframes.length; i++) {
            this.keyframeNodes[i].setPosition(this.keyframes[i].position);
        }
    }

    clearKeyframeNodes() {
        for (const node of this.keyframeNodes) {
            node.destroy();
        }
        this.keyframeNodes = [];
    }

    addKeyframe(position, rotation, duration = 2.0, pause = 0.0, easing = 'easeInOut') {
        this.keyframes.push({
            position: position.clone(),
            rotation: rotation.clone(),
            duration: duration,
            pause: pause,
            easing: easing
        });
        return this.keyframes.length - 1;
    }

    getKeyframes() {
        return this.keyframes;
    }

    clearKeyframes() {
        this.keyframes = [];
        this.clearKeyframeNodes();
        this.stop();
    }

    play() {
        if (this.keyframes.length < 1) return;
        this.isPlaying = true;
        this.currentKeyframeIndex = -1;
        this.boomerangDirection = 1;
        this.isPausing = false;
        this.moveToNextKeyframe();
    }

    stop() {
        this.isPlaying = false;
        this.isPausing = false;
        // Stop camera transition
        if (this.camera.script && this.camera.script.cameraTransition) {
            this.camera.script.cameraTransition.interrupt();
        }
    }

    onMouseDown(e) {
        // Only allow picking if paths are visible and not mid-playback
        if (!this.showPath || this.isPlaying) return;
        if (!this.camera || !this.camera.camera) return;
        if (e.button !== pc.MOUSEBUTTON_LEFT) return;

        const from = this.camera.getPosition();
        const to = this.camera.camera.screenToWorld(e.x, e.y, this.camera.camera.farClip);

        let closestDist = Infinity;
        let hitIndex = -1;

        const rayOrigin = from;
        const rayDir = new pc.Vec3().sub2(to, from).normalize();

        for (let i = 0; i < this.keyframeNodes.length; i++) {
            const node = this.keyframeNodes[i];
            const pos = node.getPosition();
            const scale = node.getLocalScale().x;
            const radius = 0.6 * scale; // Generous hit radius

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
                hitIndex = i;
            }
        }

        if (hitIndex !== -1 && this.camera.script.cameraTransition) {
            const kf = this.keyframes[hitIndex];
            this.camera.script.cameraTransition.moveTo(kf.position, kf.rotation);
            if (e.event) {
                e.event.preventDefault();
                e.event.stopPropagation();
            }
        }
    }

    moveToNextKeyframe() {
        if (!this.isPlaying) return;

        let nextIndex = this.currentKeyframeIndex + this.boomerangDirection;

        // Handle Modes
        if (nextIndex >= this.keyframes.length) {
            if (this.mode === 'loop') {
                nextIndex = 0;
            } else if (this.mode === 'boomerang') {
                this.boomerangDirection = -1;
                nextIndex = this.keyframes.length - 2;
                if (nextIndex < 0) { this.stop(); return; }
            } else { // Linear
                this.stop();
                return;
            }
        } else if (nextIndex < 0) {
            if (this.mode === 'boomerang') {
                this.boomerangDirection = 1;
                nextIndex = 1;
                if (nextIndex >= this.keyframes.length) { this.stop(); return; }
            }
        }

        const targetKF = this.keyframes[nextIndex];

        // Use CameraTransition script
        if (this.camera.script.cameraTransition) {
            this.camera.script.cameraTransition.moveTo(targetKF.position, targetKF.rotation, targetKF.duration, targetKF.easing);
            this.currentKeyframeIndex = nextIndex;
        }
    }
}
