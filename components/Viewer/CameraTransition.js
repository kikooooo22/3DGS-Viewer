import * as pc from 'playcanvas';

export function registerCameraTransition() {
    const CameraTransition = class extends pc.ScriptType {
        initialize() {
            this.targetPosition = new pc.Vec3();
            this.targetRotation = new pc.Quat();
            this.startPosition = new pc.Vec3();
            this.startRotation = new pc.Quat();
            this.isTransitioning = false;
            this.timer = 0;
            this.duration = 1.0;
            this.easing = 'easeOut';
        }

        update(dt) {
            if (!this.isTransitioning) return;

            this.timer += dt;
            const t = Math.min(this.timer / this.duration, 1.0);

            let alpha = t;
            switch (this.easing) {
                case 'linear':
                    alpha = t;
                    break;
                case 'easeIn':
                    alpha = t * t * t; // Cubic ease in
                    break;
                case 'easeInOut':
                    // Cubic ease in-out
                    alpha = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
                    break;
                case 'easeOut':
                default:
                    alpha = 1 - Math.pow(1 - t, 3); // Cubic ease out
                    break;
            }

            const currentPos = new pc.Vec3();
            const currentRot = new pc.Quat();

            currentPos.lerp(this.startPosition, this.targetPosition, alpha);
            currentRot.slerp(this.startRotation, this.targetRotation, alpha);

            this.entity.setPosition(currentPos);
            this.entity.setRotation(currentRot);

            if (t >= 1.0) {
                this.isTransitioning = false;

                // Sync OrbitCamera if present
                if (this.entity.script && this.entity.script.orbitCamera) {
                    this.entity.script.orbitCamera.syncFromView();
                }
            }
        }

        moveTo(position, rotation, duration = 1.5, easing = 'easeOut') {
            this.startPosition.copy(this.entity.getPosition());
            this.startRotation.copy(this.entity.getRotation());

            if (position.x !== undefined) {
                this.targetPosition.copy(position);
            }

            if (rotation instanceof pc.Quat) {
                this.targetRotation.copy(rotation);
            } else if (rotation.x !== undefined) {
                this.targetRotation.copy(rotation);
            }

            this.duration = duration;
            this.easing = easing || 'easeOut';
            this.timer = 0;
            this.isTransitioning = true;
        }

        interrupt() {
            if (this.isTransitioning) {
                this.isTransitioning = false;
                // Sync OrbitCamera immediately
                if (this.entity.script && this.entity.script.orbitCamera) {
                    this.entity.script.orbitCamera.syncFromView();
                }
            }
        }
    };

    pc.registerScript(CameraTransition, 'cameraTransition');
}
