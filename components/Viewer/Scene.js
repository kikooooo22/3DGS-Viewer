import { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import * as pc from 'playcanvas';
import { registerOrbitCamera } from './OrbitControls';
import { registerCameraTransition } from './CameraTransition';
import { SplatManager } from './SplatManager';
import { POIManager, registerBillboard, registerPulse } from './POIManager';
import { TourManager } from './TourManager';

const Scene = forwardRef((props, ref) => {
    const canvasRef = useRef(null);
    const appRef = useRef(null);
    const splatManagerRef = useRef(null);
    const poiManagerRef = useRef(null);
    const tourManagerRef = useRef(null);
    const cameraRef = useRef(null);

    useImperativeHandle(ref, () => ({
        loadModel: async (url, type) => {
            if (splatManagerRef.current) {
                const entity = await splatManagerRef.current.loadModel(url, type);

                // Auto focus
                if (cameraRef.current && cameraRef.current.script && cameraRef.current.script.orbitCamera) {
                    // Frame the model.
                    // Assume model is at 0,0,0 and has some size.
                    // For now, reset camera to a reasonable distance.
                    cameraRef.current.script.orbitCamera.focus(new pc.Vec3(0, 0, 0), 5); // Distance 5 default
                } else {
                    console.warn("OrbitCamera script not ready for auto-focus");
                }
                return entity;
            }
        },
        addPOI: (name, description, explicitPosition, existingId = null, existingCamTransform = null) => {
            if (!cameraRef.current || !poiManagerRef.current) return;

            let poiPos;
            let camTransform;

            const cam = cameraRef.current;

            if (explicitPosition) {
                // "Pick" mode POI
                poiPos = new pc.Vec3(explicitPosition.x, explicitPosition.y, explicitPosition.z);

                // Camera transform is current view (user looks AT the point)
                // Or should camera move to look at it? 
                // Saved transform is just metadata for "Go To". 
                // Ideally "Go To" creates a view LOOKING AT the point.
                // Current camera logic: GoTo moves camera to 'camTransform'. 
                // If we pick a point, we want the "Go To" view to be: 
                // Position: Current Cam Pos, Rotation: LookAt(Point).

                // Let's calc lookAt rotation
                const currentPos = cam.getPosition().clone();
                // We create a dummy entity to calc lookAt
                const dummy = new pc.Entity();
                dummy.setPosition(currentPos);
                dummy.lookAt(poiPos);

                camTransform = existingCamTransform || {
                    position: { x: currentPos.x, y: currentPos.y, z: currentPos.z },
                    rotation: { x: dummy.getRotation().x, y: dummy.getRotation().y, z: dummy.getRotation().z, w: dummy.getRotation().w }
                };
                dummy.destroy();

            } else {
                // "Capture View" mode
                const pos = cam.getPosition();

                // Safe vector math - avoiding chain failures
                const forwardOffset = new pc.Vec3();
                forwardOffset.copy(cam.forward);

                // Manual scale to be safe (or explicit methods in separate steps)
                const scale = 5;
                forwardOffset.x *= scale;
                forwardOffset.y *= scale;
                forwardOffset.z *= scale;

                poiPos = new pc.Vec3();
                poiPos.copy(pos).add(forwardOffset);

                camTransform = existingCamTransform || {
                    position: { x: pos.x, y: pos.y, z: pos.z },
                    rotation: { x: cam.getRotation().x, y: cam.getRotation().y, z: cam.getRotation().z, w: cam.getRotation().w }
                };
            }

            const id = existingId || crypto.randomUUID();
            const data = { id, name, description, camTransform };
            return poiManagerRef.current.addPOI(poiPos, data);
        },
        loadPOIs: (poiList) => {
            if (!poiManagerRef.current || !poiList) return;
            const loadedPois = [];
            poiList.forEach(poi => {
                const pos = new pc.Vec3(poi.world_position.x, poi.world_position.y, poi.world_position.z);
                const newPOI = poiManagerRef.current.addPOI(pos, {
                    id: poi.id,
                    name: poi.title,
                    description: poi.description,
                    camTransform: poi.cam_transform
                });
                loadedPois.push(newPOI);
            });
            return loadedPois;
        },
        startPicking: (callback) => {
            if (appRef.current) {
                appRef.current.pickingState = { active: true, callback };
            }
        },
        goToPOI: (poi) => {
            if (!cameraRef.current) return;
            // Handle both wrapper and raw data
            const data = poi.data || poi;
            if (!data.camTransform) return;

            const cam = cameraRef.current;
            const targetPos = new pc.Vec3(data.camTransform.position.x, data.camTransform.position.y, data.camTransform.position.z);
            const targetRot = new pc.Quat(data.camTransform.rotation.x, data.camTransform.rotation.y, data.camTransform.rotation.z, data.camTransform.rotation.w);

            if (cam.script && cam.script.cameraTransition) {
                cam.script.cameraTransition.moveTo(targetPos, targetRot);
            }
        },
        addKeyframe: (duration = 2.0, pause = 0.0, easing = 'easeInOut') => {
            if (!cameraRef.current || !tourManagerRef.current) return;
            return tourManagerRef.current.addKeyframe(cameraRef.current.getPosition(), cameraRef.current.getRotation(), duration, pause, easing);
        },
        updateKeyframe: (index, updates) => {
            if (tourManagerRef.current && tourManagerRef.current.keyframes[index]) {
                const kf = tourManagerRef.current.keyframes[index];
                if (updates.duration !== undefined) kf.duration = updates.duration;
                if (updates.pause !== undefined) kf.pause = updates.pause;
                if (updates.easing !== undefined) kf.easing = updates.easing;
            }
        },
        getKeyframes: () => {
            if (tourManagerRef.current) return tourManagerRef.current.getKeyframes();
            return [];
        },
        loadTour: (keyframes, mode = 'loop') => {
            if (tourManagerRef.current) {
                tourManagerRef.current.clearKeyframes();
                keyframes.forEach(kf => {
                    const pos = new pc.Vec3(kf.position.x, kf.position.y, kf.position.z);
                    const rot = new pc.Quat(kf.rotation.x, kf.rotation.y, kf.rotation.z, kf.rotation.w);
                    tourManagerRef.current.addKeyframe(pos, rot, kf.duration, kf.pause || 0.0, kf.easing || 'easeInOut');
                });
                tourManagerRef.current.mode = mode;
            }
        },
        setShowPath: (show) => {
            if (tourManagerRef.current) {
                tourManagerRef.current.showPath = show;
            }
        },
        playTour: (mode) => {
            if (tourManagerRef.current) {
                tourManagerRef.current.mode = mode;
                tourManagerRef.current.play();
            }
        },
        stopTour: () => {
            if (tourManagerRef.current) tourManagerRef.current.stop();
        },
        updatePOI: (id, name, description) => {
            if (poiManagerRef.current) {
                poiManagerRef.current.updatePOI(id, { name, description });
            }
        },
        deletePOI: (id) => {
            if (poiManagerRef.current) {
                poiManagerRef.current.removePOI(id);
            }
        },
        clearKeyframes: () => {
            if (tourManagerRef.current) tourManagerRef.current.clearKeyframes();
        },
        setEditingPOI: (id) => {
            if (poiManagerRef.current) poiManagerRef.current.setEditingPOI(id);
        }
    }));

    useEffect(() => {
        if (!canvasRef.current) return;

        // Initialize PlayCanvas Application
        const canvas = canvasRef.current;
        const app = new pc.Application(canvas, {
            mouse: new pc.Mouse(canvas),
            touch: new pc.TouchDevice(canvas),
            keyboard: new pc.Keyboard(window),
            elementInput: new pc.ElementInput(canvas),
            graphicsDeviceOptions: {
                alpha: true,
                antialias: false, // Fix MSAA Framebuffer Error
                preserveDrawingBuffer: false,
                preferWebGl2: true
            }
        });

        app.start();
        appRef.current = app;

        // Register Update Loop
        app.on('update', (dt) => {
            if (poiManagerRef.current && poiManagerRef.current.update) {
                poiManagerRef.current.update(dt);
            }
        });

        // Register scripts AFTER app start to ensure pc.app is available
        try {
            registerOrbitCamera();
            registerCameraTransition();
            registerBillboard();
            registerPulse();
        } catch (e) {
            console.warn("Script registration warning:", e);
        }

        splatManagerRef.current = new SplatManager(app);

        // Fill the window
        app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
        app.setCanvasResolution(pc.RESOLUTION_AUTO);

        // Create camera
        // Note: Waiting a tick or ensuring scripts are registered before adding component
        const camera = new pc.Entity('Camera');
        camera.addComponent('camera', {
            clearColor: new pc.Color(0.05, 0.05, 0.05),
        });

        // Add script component and create instances
        camera.addComponent('script');
        try {
            camera.script.create('orbitCamera');
            camera.script.create('cameraTransition');
        } catch (e) {
            console.error("Failed to create scripts on camera:", e);
        }

        camera.translate(0, 5, 10);
        camera.lookAt(0, 0, 0);
        app.root.addChild(camera);
        cameraRef.current = camera;

        // onHoverChange callback
        const onHoverChange = (data, screenPos) => {
            if (props.onHoverPOI) props.onHoverPOI(data, screenPos);
        };

        // onPOISelect callback (Click marker to go)
        const onPOISelect = (data) => {
            // Go there
            const pos = new pc.Vec3(data.camTransform.position.x, data.camTransform.position.y, data.camTransform.position.z);
            const rot = new pc.Quat(data.camTransform.rotation.x, data.camTransform.rotation.y, data.camTransform.rotation.z, data.camTransform.rotation.w);

            if (camera.script && camera.script.cameraTransition) {
                camera.script.cameraTransition.moveTo(pos, rot);
            }
        };

        poiManagerRef.current = new POIManager(app, camera, onHoverChange, onPOISelect);
        tourManagerRef.current = new TourManager(app, camera);

        // ... light code ...

        // Resize handler
        const handleResize = () => {
            app.resizeCanvas();
        };
        window.addEventListener('resize', handleResize);

        // Picking Handler
        const onMouseDown = (e) => {
            // Only handle if we are in "Picking Mode" (exposed prop/flag?)
            // Or if we expose a method `pickPoint(x,y)` called by Overlay?
            // Overlay has DOM events. Scene is Canvas.
            // If picking mode is ON, Overlay blocks clicks? Or passes through?
            // Overlay says "pointerEvents: none" on container, "auto" on UI. 
            // So clicks on canvas pass through.

            // We need a state "isPicking".
            // Let's rely on a ref or prop passed to Scene? 
            // Actually, exposing `setPickingMode(bool, callback)` via ImperativeHandle is cleanest.
        };

        appRef.current.pickingState = { active: false, callback: null };

        // Raycast against Splat Points
        const raycastSplat = (entity, start, end) => {
            if (!entity || !entity.gsplat) {
                console.log("raycastSplat: No entity or gsplat component");
                return null;
            }

            // We need access to splat centers. 
            // PlayCanvas standard gsplat component structure:
            // entity.gsplat.splat.centers (Float32Array)
            // Or entity.gsplat.resource.splatData.centers

            let centers = null;
            // Check likely paths for splat data
            // Accessing internal properties might be necessary if not publicly documented
            const splatInstance = entity.gsplat;
            if (splatInstance.splat && splatInstance.splat.centers) {
                centers = splatInstance.splat.centers;
            } else if (splatInstance.resource && splatInstance.resource.splatData && splatInstance.resource.splatData.centers) {
                centers = splatInstance.resource.splatData.centers;
            } else if (splatInstance.instance) {
                if (splatInstance.instance.splat && splatInstance.instance.splat.centers) {
                    centers = splatInstance.instance.splat.centers;
                } else if (splatInstance.instance.resource) {
                    if (splatInstance.instance.resource.splatData && splatInstance.instance.resource.splatData.centers) {
                        centers = splatInstance.instance.resource.splatData.centers;
                    } else if (splatInstance.instance.resource.centers) {
                        centers = splatInstance.instance.resource.centers;
                    }
                }
            }
            if (!centers) {
                return null;
            }

            // console.log("Raycasting Splat with centers count:", centers.length / 3);

            const invMat = entity.getWorldTransform().clone().invert();
            const localOrigin = new pc.Vec3();
            invMat.transformPoint(start, localOrigin);

            const localEnd = new pc.Vec3();
            invMat.transformPoint(end, localEnd);

            const localDir = localEnd.clone().sub(localOrigin).normalize();

            // Ray-Point intersection with threshold
            let closestDist = Infinity;
            let bestIndex = -1;

            const p = new pc.Vec3();
            const diff = new pc.Vec3();
            const threshold = 0.02; // Back to reasonable threshold
            const thresholdSq = threshold * threshold;

            for (let i = 0; i < centers.length; i += 3) {
                p.x = centers[i];
                p.y = centers[i + 1];
                p.z = centers[i + 2];

                // Project p onto line defined by localOrigin and localDir
                // Closest point on line to p: Q = origin + t * dir
                // t = (p - origin) . dir

                diff.sub2(p, localOrigin);
                const t = diff.dot(localDir);

                if (t < 0) continue; // Behind start
                if (t > closestDist) continue; // Further than best so far (approx)

                // Perpendicular distance squared
                // distSq = |p - Q|^2
                // Q = localOrigin + t * localDir

                const qx = localOrigin.x + t * localDir.x;
                const qy = localOrigin.y + t * localDir.y;
                const qz = localOrigin.z + t * localDir.z;

                const dx = p.x - qx;
                const dy = p.y - qy;
                const dz = p.z - qz;

                const distSq = dx * dx + dy * dy + dz * dz;

                if (distSq < thresholdSq) {
                    if (t < closestDist) {
                        closestDist = t;
                        bestIndex = i;
                    }
                }
            }

            if (bestIndex !== -1) {
                const pLocal = new pc.Vec3(centers[bestIndex], centers[bestIndex + 1], centers[bestIndex + 2]);
                const pWorld = new pc.Vec3();
                entity.getWorldTransform().transformPoint(pLocal, pWorld);
                return pWorld;
            }

            return null;
        };

        // Export raycast functionality for POIManager occlusion testing
        app.raycastSplat = (start, end) => {
            if (splatManagerRef.current && splatManagerRef.current.splatEntity) {
                return raycastSplat(splatManagerRef.current.splatEntity, start, end);
            }
            return null;
        };

        // Use standard input for scene picking
        app.mouse.on(pc.EVENT_MOUSEDOWN, (e) => {
            // Block click if hovering UI
            if (e.event && (e.event.target.tagName === 'BUTTON' || e.event.target.closest('button') || e.event.target.closest('input') || e.event.target.closest('textarea'))) {
                return;
            }

            if (e.button === pc.MOUSEBUTTON_LEFT && appRef.current.pickingState && appRef.current.pickingState.active) {
                // Raycast
                const from = camera.getPosition();
                const to = camera.camera.screenToWorld(e.x, e.y, camera.camera.farClip);

                let hitPoint = null;

                // 1. Try Splat Raycast (Priority)
                if (splatManagerRef.current && splatManagerRef.current.splatEntity) {
                    const splatHit = raycastSplat(splatManagerRef.current.splatEntity, from, to);
                    if (splatHit) {
                        hitPoint = splatHit;
                    }
                }

                // 2. Try Physics Raycast (Secondary)
                if (!hitPoint && appRef.current.systems && appRef.current.systems.rigidbody) {
                    try {
                        const result = appRef.current.systems.rigidbody.raycastFirst(from, to);
                        if (result) {
                            hitPoint = result.point;
                        }
                    } catch (err) {
                        // ignore
                    }
                }


                // 3. Fallback: Place 5 units away (or better ray plane)
                if (!hitPoint) {
                    const dir = to.clone().sub(from).normalize();
                    const normal = new pc.Vec3(0, 1, 0); // Y-up
                    const t = -from.y / dir.y; // intersect y=0
                    if (t > 0) {
                        hitPoint = from.clone().add(dir.clone().scale(t));
                    } else {
                        hitPoint = from.clone().add(dir.clone().scale(5));
                    }
                }

                if (hitPoint) {
                    // Set Pivot on Click
                    if (camera.script && camera.script.orbitCamera) {
                        camera.script.orbitCamera.setPivot(hitPoint);
                    }

                    // Visual Feedback
                    if (poiManagerRef.current) {
                        poiManagerRef.current.createPulse(hitPoint);
                    }

                    // Disable picking immediately before callback to prevent ghost-state if callback throws error
                    appRef.current.pickingState.active = false;

                    if (appRef.current.pickingState.callback) {
                        appRef.current.pickingState.callback(hitPoint);
                    }

                    // Clear Tooltip immediately
                    if (props.onHoverPOI) {
                        props.onHoverPOI(null, null);
                    }
                } else {
                    // Disable picking even on miss
                    appRef.current.pickingState.active = false;
                }

                // Hide preview immediately
                if (poiManagerRef.current) {
                    poiManagerRef.current.hidePreview();
                }
            }
        });

        // Double Click to Focus
        const onDoubleClick = (e) => {
            if (e.target.tagName === 'BUTTON' || e.target.closest('button')) return;

            if (e.button === 0) { // Left click
                // Handle coordinate conversion for window event
                if (!canvasRef.current) return;
                const rect = canvasRef.current.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;

                const from = camera.getPosition();
                const to = camera.camera.screenToWorld(x, y, camera.camera.farClip);

                let hitPoint = null;

                // 0. Try Exact Splat Raycast (Highest Priority)
                if (splatManagerRef.current && splatManagerRef.current.splatEntity) {
                    const splatHit = raycastSplat(splatManagerRef.current.splatEntity, from, to);
                    if (splatHit) {
                        hitPoint = splatHit;
                    }
                }

                // 1. Try Physics Raycast (Fallback / Collision mesh)
                if (!hitPoint && appRef.current.systems && appRef.current.systems.rigidbody) {
                    try {
                        const result = appRef.current.systems.rigidbody.raycastFirst(from, to);
                        if (result) {
                            hitPoint = result.point;
                        }
                    } catch (err) {
                        console.warn("Physics raycast failed:", err);
                    }
                }

                // 2. Fallback Ray-Plane check (Floor)
                if (!hitPoint) {
                    const dir = to.clone().sub(from).normalize();
                    const normal = new pc.Vec3(0, 1, 0); // Y-up
                    const t = -from.y / dir.y; // intersect y=0
                    if (t > 0) {
                        hitPoint = from.clone().add(dir.clone().scale(t));
                    } else {
                        // Fallback
                        hitPoint = from.clone().add(dir.clone().scale(5));
                    }
                }

                if (hitPoint) {
                    if (camera.script && camera.script.orbitCamera) {
                        // Set pivot ONLY, no zoom
                        camera.script.orbitCamera.setPivot(hitPoint);
                    }

                    // Visual Feedback (Pulse)
                    if (poiManagerRef.current) {
                        poiManagerRef.current.createPulse(hitPoint);
                    }
                }
            }
        };
        window.addEventListener('dblclick', onDoubleClick);

        // Mouse Move for Preview
        app.mouse.on(pc.EVENT_MOUSEMOVE, (e) => {
            // Check if picking is active
            if (appRef.current.pickingState && appRef.current.pickingState.active) {
                const from = camera.getPosition();
                const to = camera.camera.screenToWorld(e.x, e.y, camera.camera.farClip);

                let hitPoint = null;

                // 1. Try Splat Raycast (Priority)
                if (splatManagerRef.current && splatManagerRef.current.splatEntity) {
                    hitPoint = raycastSplat(splatManagerRef.current.splatEntity, from, to);
                }

                // 2. Fallback to Physics
                if (!hitPoint && appRef.current.systems && appRef.current.systems.rigidbody) {
                    try {
                        const result = appRef.current.systems.rigidbody.raycastFirst(from, to);
                        if (result) hitPoint = result.point;
                    } catch (err) { }
                }

                // 3. Fallback to Plane
                if (!hitPoint) {
                    const dir = to.clone().sub(from).normalize();
                    const normal = new pc.Vec3(0, 1, 0);
                    const t = -from.y / dir.y;
                    if (t > 0) {
                        hitPoint = from.clone().add(dir.clone().scale(t));
                    } else {
                        hitPoint = from.clone().add(dir.clone().scale(5));
                    }
                }

                if (poiManagerRef.current) {
                    poiManagerRef.current.updatePreview(hitPoint);
                }

                // Show Tooltip for picking (only if NOT currently editing something else)
                if (props.onHoverPOI && (!poiManagerRef.current || !poiManagerRef.current.editingPoiId)) {
                    props.onHoverPOI({ name: "New POI", description: "Click to set location" }, { x: e.x, y: e.y });
                }
            } else {
                if (poiManagerRef.current && poiManagerRef.current.hidePreview) {
                    poiManagerRef.current.hidePreview();
                    // Don't clear a tooltip if we're actively editing a POI
                    if (props.onHoverPOI && !poiManagerRef.current.editingPoiId) {
                        props.onHoverPOI(null, null);
                    }
                }
            }
        });

        return () => {
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('dblclick', onDoubleClick);
            app.destroy();
        };
    }, []);

    return <canvas ref={canvasRef} style={{ width: '100%', height: '100%', display: 'block' }} />;
});

Scene.displayName = 'Scene';

export default Scene;
