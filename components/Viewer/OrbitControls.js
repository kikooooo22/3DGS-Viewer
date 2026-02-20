import * as pc from 'playcanvas';

export function registerOrbitCamera() {
    const OrbitCamera = class extends pc.ScriptType {
        initialize() {
            // console.log("OrbitCamera Initialized");
            this.orbitSensitivity = 0.2; // Reduced from 0.3
            this.distanceSensitivity = 0.15;
            this.pitch = -15;
            this.yaw = 0;
            this.distance = 5;
            this.target = new pc.Vec3(0, 0, 0);

            // Bind context
            this.onMouseMove = this.onMouseMove.bind(this);
            this.onMouseWheel = this.onMouseWheel.bind(this);
            this.onMouseDown = this.onMouseDown.bind(this);
            this.onMouseUp = this.onMouseUp.bind(this);

            // Use DOM events for reliability
            window.addEventListener('mousedown', this.onMouseDown);
            window.addEventListener('mousemove', this.onMouseMove);
            window.addEventListener('mouseup', this.onMouseUp);
            window.addEventListener('wheel', this.onMouseWheel, { passive: false });

            // Touch
            this.onTouchStart = this.onTouchStart.bind(this);
            this.onTouchMove = this.onTouchMove.bind(this);
            window.addEventListener('touchstart', this.onTouchStart, { passive: false });
            window.addEventListener('touchmove', this.onTouchMove, { passive: false });

            this.lastTouchPoint = new pc.Vec2();
            this.isDragging = false;
            this.lastX = 0;
            this.lastY = 0;

            // Movement state
            this.keys = { w: false, a: false, s: false, d: false, q: false, e: false, shift: false };
            this.moveSpeed = 3.0; // Reduced from 10.0
            this.sprintMultiplier = 5.0; // Speed multiplier when shift is held

            this.onKeyDown = this.onKeyDown.bind(this);
            this.onKeyUp = this.onKeyUp.bind(this);
            window.addEventListener('keydown', this.onKeyDown);
            window.addEventListener('keyup', this.onKeyUp);

            this.updateCamera();
        }

        destroy() {
            window.removeEventListener('mousedown', this.onMouseDown);
            window.removeEventListener('mousemove', this.onMouseMove);
            window.removeEventListener('mouseup', this.onMouseUp);
            window.removeEventListener('wheel', this.onMouseWheel);
            window.removeEventListener('touchstart', this.onTouchStart);
            window.removeEventListener('touchmove', this.onTouchMove);
            window.removeEventListener('keydown', this.onKeyDown);
            window.removeEventListener('keyup', this.onKeyUp);
        }

        onKeyDown(e) {
            // Ignore if typing in an input
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

            const key = e.key.toLowerCase();
            if (this.keys.hasOwnProperty(key)) this.keys[key] = true;
            if (e.key === 'Shift') this.keys.shift = true;
        }

        onKeyUp(e) {
            const key = e.key.toLowerCase();
            if (this.keys.hasOwnProperty(key)) this.keys[key] = false;
            if (e.key === 'Shift') this.keys.shift = false;
        }

        update(dt) {
            // WASD Movement (Drone Mode)
            let moveX = 0;
            let moveZ = 0;
            let moveY = 0;

            if (this.keys.w) moveZ -= 1;
            if (this.keys.s) moveZ += 1;
            if (this.keys.a) moveX -= 1;
            if (this.keys.d) moveX += 1;
            if (this.keys.e) moveY += 1; // Up
            if (this.keys.q) moveY -= 1; // Down

            if (moveX !== 0 || moveZ !== 0 || moveY !== 0) {
                const rot = this.entity.getRotation();
                // Flatten movement vectors if we want "FPS" style, but for Drone we usually want view-relative
                // Let's do view-relative (FLY)

                const currentSpeed = this.keys.shift ? this.moveSpeed * this.sprintMultiplier : this.moveSpeed;
                const speed = currentSpeed * dt;

                // Explicitly break chains and use manual math for 100% safety
                const fwd = new pc.Vec3();
                fwd.copy(this.entity.forward);
                const fwdScale = -moveZ * speed;
                fwd.x *= fwdScale;
                fwd.y *= fwdScale;
                fwd.z *= fwdScale;

                const rgt = new pc.Vec3();
                rgt.copy(this.entity.right);
                const rgtScale = moveX * speed;
                rgt.x *= rgtScale;
                rgt.y *= rgtScale;
                rgt.z *= rgtScale;

                const upVec = new pc.Vec3();
                upVec.copy(this.entity.up);
                const upScale = moveY * speed;
                upVec.x *= upScale;
                upVec.y *= upScale;
                upVec.z *= upScale;

                this.target.add(fwd).add(rgt).add(upVec);
                this.updateCamera();

                this.target.add(fwd).add(rgt).add(upVec);
                this.updateCamera();
            }
        }

        onMouseDown(e) {
            // Filter out interactions with UI
            if (e.target.closest('button') || e.target.closest('input')) return;
            this.isDragging = true;
            this.lastX = e.clientX;
            this.lastY = e.clientY;
        }

        onMouseUp() {
            this.isDragging = false;
        }

        onMouseMove(e) {
            if (!this.isDragging) return;

            const dx = e.clientX - this.lastX;
            const dy = e.clientY - this.lastY;
            this.lastX = e.clientX;
            this.lastY = e.clientY;

            if (e.buttons === 1) {
                this.pitch -= dy * this.orbitSensitivity;
                this.yaw -= dx * this.orbitSensitivity;
                this.pitch = Math.max(-90, Math.min(90, this.pitch));
                this.updateCamera();
            }
        }

        onMouseWheel(e) {
            this.distance += e.deltaY * 0.01 * this.distanceSensitivity * this.distance;
            this.distance = Math.max(0.1, this.distance);
            this.updateCamera();
            e.preventDefault();
        }

        onTouchStart(e) {
            const touch = e.touches[0];
            this.lastTouchPoint.set(touch.clientX, touch.clientY);
        }

        onTouchMove(e) {
            const touch = e.touches[0];
            const dx = touch.clientX - this.lastTouchPoint.x;
            const dy = touch.clientY - this.lastTouchPoint.y;
            this.lastTouchPoint.set(touch.clientX, touch.clientY);

            this.pitch -= dy * this.orbitSensitivity;
            this.yaw -= dx * this.orbitSensitivity;
            this.pitch = Math.max(-90, Math.min(90, this.pitch));
            this.updateCamera();
            e.preventDefault();
        }

        updateCamera() {
            const rot = new pc.Quat().setFromEulerAngles(this.pitch, this.yaw, 0);
            const pos = new pc.Vec3(0, 0, this.distance);
            rot.transformVector(pos, pos); // Transform (0,0,dist) by rotation
            pos.add(this.target); // Add target position

            this.entity.setPosition(pos);
            this.entity.setRotation(rot);
        }

        focus(position, distance = 5) {
            this.target.copy(position);
            this.distance = distance;
            this.updateCamera();
        }

        // Set the pivot point without snapping the camera.
        // It recalculates distance so the camera stays (mostly) in place.
        setPivot(point) {
            // New Target
            this.target.copy(point);

            // Calculate distance from current camera position to new target
            // Camera Pos is this.entity.getPosition()
            this.distance = this.entity.getPosition().distance(point);
            this.distance = Math.max(0.1, this.distance);

            // Update camera to ensure internal state matches (though pos shouldn't change much)
            this.updateCamera();
        }

        // Snap internal state to current camera transform (useful after external transition)
        syncFromView() {
            // Calculate properties from current entity transform
            const rot = this.entity.getRotation();
            const pos = this.entity.getPosition();

            // Get Euler angles
            const eulers = this.entity.getEulerAngles();
            this.pitch = eulers.x;
            this.yaw = eulers.y;

            // Calculate a new target based on current forward and distance
            // Target = Position + Forward * Distance (using safe math)
            const forward = new pc.Vec3();
            forward.copy(this.entity.forward);

            const fwdScale = 1.0 * this.distance; // Positive distance for target in front? 
            // Wtf: updateCamera does: pos = (0,0,dist) transformed + target.
            // So Target is BEHIND camera if camera looks at target.
            // Camera position = target + (back * dist).
            // So Target = Camera Position - (Back * dist) = Camera Position + (Forward * dist)
            // PlayCanvas forward is negative Z.

            // Re-verify updateCamera logic:
            // pos = (0,0,dist) -> transformed by rot -> relative pos
            // worldPos = relativePos + target
            // target = worldPos - relativePos

            // Start with (0,0,this.distance)
            const relativePos = new pc.Vec3(0, 0, this.distance);
            rot.transformVector(relativePos, relativePos);

            this.target.copy(pos).sub(relativePos);
        }
    };

    pc.registerScript(OrbitCamera, 'orbitCamera');
}
