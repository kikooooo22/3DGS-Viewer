import * as pc from 'playcanvas';

export class TourManager {
    constructor(app, cameraEntity) {
        this.app = app;
        this.camera = cameraEntity;
        this.keyframes = []; // { position, rotation, duration }
        this.isPlaying = false;
        this.currentKeyframeIndex = 0;
        this.mode = 'loop'; // 'loop', 'boomerang', 'linear'
        this.boomerangDirection = 1; // 1 for forward, -1 for backward
        this.tourScript = null;

        this.initUpdateLoop();
    }

    initUpdateLoop() {
        const TourScript = class extends pc.ScriptType {
            update(dt) {
                if (this.manager && this.manager.isPlaying && this.manager.isWaiting) {
                    this.manager.waitTimer -= dt;
                    if (this.manager.waitTimer <= 0) {
                        this.manager.isWaiting = false;
                        this.manager.moveToNextKeyframe();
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

    addKeyframe(position, rotation, duration = 2.0) {
        this.keyframes.push({
            position: position.clone(),
            rotation: rotation.clone(),
            duration: duration
        });
        return this.keyframes.length - 1;
    }

    getKeyframes() {
        return this.keyframes;
    }

    clearKeyframes() {
        this.keyframes = [];
        this.stop();
    }

    play() {
        if (this.keyframes.length < 2) return;
        this.isPlaying = true;
        this.currentKeyframeIndex = 0;
        this.boomerangDirection = 1;
        this.moveToNextKeyframe();
    }

    stop() {
        this.isPlaying = false;
        this.isWaiting = false;
        // Stop camera transition
        if (this.camera.script.cameraTransition) {
            this.camera.script.cameraTransition.isTransitioning = false;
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
            } else { // Linear
                this.stop();
                return;
            }
        } else if (nextIndex < 0) {
            if (this.mode === 'boomerang') {
                this.boomerangDirection = 1;
                nextIndex = 1;
            }
        }

        // Safety check
        if (nextIndex < 0 || nextIndex >= this.keyframes.length) {
            this.stop();
            return;
        }

        const currentKF = this.keyframes[this.currentKeyframeIndex]; // Actually start from current camera pos usually?
        // But for smooth tour, we go from Keyframe A to Keyframe B.
        // Or if we are just starting, we go from current pos to Keyframe 0?
        // Let's assume the camera is at K[current] and goes to K[next].

        // If we just started, we teleport to K[0] or move to it?
        // Let's move to K[next] from wherever we are.

        const targetKF = this.keyframes[nextIndex];

        // Use CameraTransition script
        if (this.camera.script.cameraTransition) {
            // duration is defined in target keyframe (time to reach it)
            this.camera.script.cameraTransition.moveTo(targetKF.position, targetKF.rotation, targetKF.duration);

            this.currentKeyframeIndex = nextIndex;
            this.isWaiting = true;
            this.waitTimer = targetKF.duration;
        }
    }
}
