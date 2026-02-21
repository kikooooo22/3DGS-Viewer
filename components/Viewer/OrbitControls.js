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
            // Prevent context menu on right click to allow dragging ONLY ON CANVAS
            window.addEventListener('contextmenu', e => {
                if (e.target.tagName === 'CANVAS') e.preventDefault()
            });
            window.addEventListener('wheel', this.onMouseWheel, { passive: false });

            // Touch
            this.onTouchStart = this.onTouchStart.bind(this);
            this.onTouchMove = this.onTouchMove.bind(this);
            window.addEventListener('touchstart', this.onTouchStart, { passive: false });
            window.addEventListener('touchmove', this.onTouchMove, { passive: false });

            this.lastTouchPoint = new pc.Vec2();
            this.isDragging = false;
            this.isPanning = false; // For right/middle click pan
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

            this.onVisibilityChange = this.onVisibilityChange.bind(this);
            window.addEventListener('visibilitychange', this.onVisibilityChange);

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
            window.removeEventListener('visibilitychange', this.onVisibilityChange);
        }

        onVisibilityChange() {
            if (document.hidden) {
                // When hiding, we might be mid-move. Forcibly clear movement states so it doesn't fly away.
                this.keys = { w: false, a: false, s: false, d: false, q: false, e: false, shift: false };
                this.isDragging = false;
                this.isPanning = false;
            }
        }

        onKeyDown(e) {
            // Ignore if typing in an input
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

            const key = e.key.toLowerCase();
            if (this.keys.hasOwnProperty(key)) {
                this.keys[key] = true;
                this.interruptTransition();
            }
            if (e.key === 'Shift') this.keys.shift = true;
        }

        onKeyUp(e) {
            const key = e.key.toLowerCase();
            if (this.keys.hasOwnProperty(key)) this.keys[key] = false;
            if (e.key === 'Shift') this.keys.shift = false;
        }

        interruptTransition() {
            if (this.entity.script && this.entity.script.cameraTransition) {
                this.entity.script.cameraTransition.interrupt();
            }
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
                // Cap the DT to a maximum of 0.1 seconds. 
                // If a user alt-tabs or the browser lags, dt could become 5.0 seconds. 
                // Applying 5.0s of continuous movement instantly would teleport and "reset" the scene.
                const safeDt = Math.min(dt, 0.1);

                const currentSpeed = this.keys.shift ? this.moveSpeed * this.sprintMultiplier : this.moveSpeed;
                const speed = currentSpeed * safeDt;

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
            // ONLY start interacting if clicking exactly on the Canvas
            if (e.target.tagName !== 'CANVAS') return;

            if (e.button === 0) {
                this.isDragging = true; // Left click orbit
            } else if (e.button === 1 || e.button === 2) {
                this.isPanning = true; // Middle or Right click pan
            }

            this.lastX = e.clientX;
            this.lastY = e.clientY;
        }

        onMouseUp(e) {
            if (e.button === 0) this.isDragging = false;
            if (e.button === 1 || e.button === 2) this.isPanning = false;
        }

        onMouseMove(e) {
            if (!this.isDragging && !this.isPanning) return;

            const dx = e.clientX - this.lastX;
            const dy = e.clientY - this.lastY;
            this.lastX = e.clientX;
            this.lastY = e.clientY;

            if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
                this.interruptTransition();
            }

            if (this.isDragging && e.buttons === 1) { // Left click: Orbit
                this.pitch -= dy * this.orbitSensitivity;
                this.yaw -= dx * this.orbitSensitivity;
                this.pitch = Math.max(-90, Math.min(90, this.pitch));
                this.updateCamera();
            } else if (this.isPanning && (e.buttons === 4 || e.buttons === 2)) { // Mid/Right click: Pan
                // Pan speed relative to distance
                const panSpeed = this.distance * 0.002;

                const right = new pc.Vec3();
                right.copy(this.entity.right).scale(-dx * panSpeed);

                const up = new pc.Vec3();
                up.copy(this.entity.up).scale(dy * panSpeed);

                this.target.add(right).add(up);
                this.updateCamera();
            }
        }

        onMouseWheel(e) {
            // Don't capture scroll if interacting with menus/overlays
            if (e.target.tagName !== 'CANVAS' && !e.target.closest('canvas')) return;

            this.interruptTransition();
            this.distance += e.deltaY * 0.01 * this.distanceSensitivity * this.distance;
            this.distance = Math.max(0.1, this.distance);
            this.updateCamera();
            e.preventDefault();
        }

        onTouchStart(e) {
            if (e.target.tagName !== 'CANVAS') return;
            const touch = e.touches[0];
            this.lastTouchPoint.set(touch.clientX, touch.clientY);
        }

        onTouchMove(e) {
            const touch = e.touches[0];
            const dx = touch.clientX - this.lastTouchPoint.x;
            const dy = touch.clientY - this.lastTouchPoint.y;
            this.lastTouchPoint.set(touch.clientX, touch.clientY);

            if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
                this.interruptTransition();
            }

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
            const forward = this.entity.forward;

            // Calculate pitch and yaw from forward vector to guarantee pitch is in [-90, 90]
            this.pitch = Math.asin(Math.max(-1, Math.min(1, forward.y))) * pc.math.RAD_TO_DEG;
            this.yaw = Math.atan2(-forward.x, -forward.z) * pc.math.RAD_TO_DEG;

            // Clamp pitch just to be safe
            this.pitch = Math.max(-90, Math.min(90, this.pitch));

            // Generate a clean rotation based on these clamped values
            const rot = new pc.Quat().setFromEulerAngles(this.pitch, this.yaw, 0);
            const pos = this.entity.getPosition();

            // Set the target based on this clean orientation
            const relativePos = new pc.Vec3(0, 0, this.distance);
            rot.transformVector(relativePos, relativePos);

            this.target.copy(pos).sub(relativePos);

            // Enforce the clean rotation back on the entity so its internal eulers match perfectly
            this.entity.setRotation(rot);
        }
    };

    pc.registerScript(OrbitCamera, 'orbitCamera');
}
