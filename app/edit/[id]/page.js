'use client';

import dynamic from 'next/dynamic';
import { useRef, useState, useEffect, use } from 'react';
import { supabase } from '../../../lib/supabase';
import Overlay from '../../../components/UI/Overlay';
import SceneSettingsModal from '../../../components/UI/SceneSettingsModal';
import { useAuth } from '../../../components/Auth/AuthProvider';
import { Loader2 } from 'lucide-react';

// Dynamically load viewer to avoid SSR issues
const Scene = dynamic(() => import('../../../components/Viewer/Scene'), { ssr: false });

export default function EditScene({ params }) {
    const unwrappedParams = use(params);
    const sceneId = unwrappedParams.id;
    const { user } = useAuth();

    const sceneRef = useRef(null);
    const [sceneData, setSceneData] = useState(null);
    const [loading, setLoading] = useState(true);

    const [pois, setPois] = useState([]);
    const [keyframes, setKeyframes] = useState([]);
    const [tours, setTours] = useState([]);
    const [activeTourId, setActiveTourId] = useState(null);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);

    useEffect(() => {
        if (user?.id && sceneId) {
            fetchSceneData();
        }
    }, [user?.id, sceneId]);

    const fetchSceneData = async () => {
        try {
            const { data, error } = await supabase
                .from('scenes')
                .select('*')
                .eq('id', sceneId)
                .single();

            if (error) throw error;
            if (!data) throw new Error("Scene not found.");

            setSceneData(data);

            // Fetch corresponding POIs
            const { data: poiData, error: poiError } = await supabase
                .from('pois')
                .select('*')
                .eq('scene_id', sceneId);

            // Fetch corresponding Tours
            const { data: tourData, error: tourError } = await supabase
                .from('tours')
                .select('*')
                .eq('scene_id', sceneId);

            if (tourData && tourData.length > 0) {
                setTours(tourData);
                setActiveTourId(tourData[0].id);
            }

            if (sceneRef.current) {
                //Descomentar para usar la escena de la base de datos
                //sceneRef.current.loadModel(data.file_url, 'sog');
                //Para pruebas
                sceneRef.current.loadModel('/test.sog', 'sog');
                if (!poiError && poiData && poiData.length > 0) {
                    const loadedPois = sceneRef.current.loadPOIs(poiData);
                    if (loadedPois) setPois(loadedPois);
                }
                if (tourData && tourData.length > 0 && tourData[0].keyframes) {
                    sceneRef.current.loadTour(tourData[0].keyframes, tourData[0].mode);
                    setKeyframes(tourData[0].keyframes);
                }
                sceneRef.current.setShowPath(true); // Enable visual rendering lines in Editor
            } else {
                // If scene component hasn't mounted yet, wait for it
                const interval = setInterval(() => {
                    if (sceneRef.current) {
                        //Descomentar para usar la escena de la base de datos
                        //sceneRef.current.loadModel(data.file_url, 'sog');
                        //Para pruebas
                        sceneRef.current.loadModel('/test.sog', 'sog');
                        if (!poiError && poiData && poiData.length > 0) {
                            const loadedPois = sceneRef.current.loadPOIs(poiData);
                            if (loadedPois) setPois(loadedPois);
                        }
                        if (tourData && tourData.length > 0 && tourData[0].keyframes) {
                            sceneRef.current.loadTour(tourData[0].keyframes, tourData[0].mode);
                            setKeyframes(tourData[0].keyframes);
                        }
                        sceneRef.current.setShowPath(true);
                        clearInterval(interval);
                    }
                }, 100);
            }
        } catch (err) {
            console.error("Error fetching scene:", err);
            alert("Error loading scene: " + err.message);
        } finally {
            setLoading(false);
        }
    };

    // We no longer need local handleUpload / models list for the editor, 
    // as it's tied to a single remote scene. In the future you might allow swapping.

    const handleSelectModel = async (url, type = 'sog') => {
        if (sceneRef.current) {
            try {
                await sceneRef.current.loadModel(url, type);
            } catch (e) {
                console.error("Failed to load model", e);
                alert("Failed to load model: " + e.message);
            }
        }
    };

    const handleAddPOI = async (name, description, explicitPosition) => {
        if (sceneRef.current) {
            const newPOI = sceneRef.current.addPOI(name, description, explicitPosition);
            if (newPOI) {
                // Instantly update DB
                try {
                    const { error } = await supabase.from('pois').insert([{
                        id: newPOI.data.id,
                        scene_id: sceneId,
                        title: newPOI.data.name,
                        description: newPOI.data.description,
                        world_position: newPOI.data.camTransform ? newPOI.data.position : {},
                        // Note: world_position is the physical point, camTransform is the view.
                        // Wait, Scene addPOI populates position within newPOI.data.position.
                        cam_transform: newPOI.data.camTransform,
                    }]);
                    if (error) console.error("Error saving POI to DB:", error);
                } catch (e) { console.error(e); }

                setPois(prev => [...prev, newPOI]);
                return newPOI;
            }
        }
    };

    const handleStartPicking = (callback) => {
        if (sceneRef.current) {
            sceneRef.current.startPicking(callback);
        }
    };

    const handleGoToPOI = (poi) => {
        if (sceneRef.current) {
            sceneRef.current.goToPOI(poi);
        }
    };

    const handleAddKeyframe = async () => {
        if (sceneRef.current) {
            const kfIndex = sceneRef.current.addKeyframe(2.0, 0.0, 'easeInOut');
            if (kfIndex !== undefined) {
                const currentKfs = sceneRef.current.getKeyframes();
                setKeyframes([...currentKfs]);

                // Sync to DB
                try {
                    if (activeTourId) {
                        await supabase.from('tours').update({ keyframes: currentKfs }).eq('id', activeTourId);
                    } else {
                        const { data } = await supabase.from('tours').insert([{
                            scene_id: sceneId,
                            name: 'Standard Tour',
                            keyframes: currentKfs,
                            mode: 'loop'
                        }]).select().single();
                        if (data) {
                            setTours([{ ...data }]);
                            setActiveTourId(data.id);
                        }
                    }
                } catch (e) { console.error(e); }
            }
        }
    };

    const handleUpdateKeyframe = async (index, updates) => {
        if (sceneRef.current) {
            sceneRef.current.updateKeyframe(index, updates);
            const currentKfs = sceneRef.current.getKeyframes();
            setKeyframes([...currentKfs]);

            if (activeTourId) {
                await supabase.from('tours').update({ keyframes: currentKfs }).eq('id', activeTourId);
            }
        }
    };

    const handleClearKeyframes = async () => {
        if (sceneRef.current) {
            sceneRef.current.clearKeyframes();
            setKeyframes([]);
            if (activeTourId) {
                await supabase.from('tours').update({ keyframes: [] }).eq('id', activeTourId);
            }
        }
    };

    const handleCreateTour = async (name) => {
        try {
            const { data, error } = await supabase.from('tours').insert([{
                scene_id: sceneId,
                name: name,
                keyframes: [],
                mode: 'loop'
            }]).select().single();

            if (data && !error) {
                setTours(prev => [...prev, data]);
                setActiveTourId(data.id);
                setKeyframes([]);
                sceneRef.current?.clearKeyframes();
            }
        } catch (e) { console.error(e) }
    };

    const handleSelectTour = (tourId) => {
        setActiveTourId(tourId);
        const tour = tours.find(t => t.id === tourId);
        if (tour && sceneRef.current) {
            sceneRef.current.loadTour(tour.keyframes || [], tour.mode);
            setKeyframes(tour.keyframes || []);
        }
    };

    const handleDeleteTour = async (tourId) => {
        setTours(prev => prev.filter(t => t.id !== tourId));
        if (activeTourId === tourId) {
            setActiveTourId(null);
            setKeyframes([]);
            sceneRef.current?.clearKeyframes();
        }
        await supabase.from('tours').delete().eq('id', tourId);
    };

    const handlePlayTour = (mode) => {
        if (sceneRef.current) {
            sceneRef.current.playTour(mode);
        }
    };

    const handleStopTour = () => {
        if (sceneRef.current) {
            sceneRef.current.stopTour();
        }
    };

    const [hoveredPoi, setHoveredPoi] = useState(null); // { data, screenPos }

    const handleHoverPOI = (data, screenPos) => {
        if (data) {
            setHoveredPoi({ data, screenPos });
        } else {
            setHoveredPoi(null);
        }
    };

    const handleRemovePOI = async (id) => {
        if (sceneRef.current) {
            sceneRef.current.deletePOI(id);
            setPois(prev => prev.filter(p => p.data.id !== id));
            // Remove from DB
            await supabase.from('pois').delete().eq('id', id);
        }
    };

    const handleUpdatePOI = async (id, name, description) => {
        if (sceneRef.current) {
            sceneRef.current.updatePOI(id, name, description);
            setPois(prev => prev.map(p => p.data.id === id ? { ...p, data: { ...p.data, name, description } } : p));
            // Update in DB
            await supabase.from('pois').update({ title: name, description }).eq('id', id);
        }
    };

    const handleSetEditingPOI = (id) => {
        if (sceneRef.current) {
            sceneRef.current.setEditingPOI(id);
        }
    }

    if (loading) {
        return (
            <div style={{ width: '100vw', height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#050505', color: '#fff' }}>
                <Loader2 size={48} className="spin" style={{ opacity: 0.5, marginBottom: '20px' }} />
                <p>Loading {sceneId} from cloud...</p>
                <style jsx global>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } } .spin { animation: spin 1s linear infinite; }`}</style>
            </div>
        );
    }

    return (
        <main style={{ width: '100vw', height: '100vh', position: 'relative', background: '#000' }}>
            <Scene ref={sceneRef} onHoverPOI={handleHoverPOI} />
            <Overlay
                sceneData={sceneData}
                onOpenSettings={() => setIsSettingsOpen(true)}
                pois={pois}
                onAddPOI={handleAddPOI}
                onRemovePOI={handleRemovePOI}
                onUpdatePOI={handleUpdatePOI}
                onStartPicking={handleStartPicking}
                onGoToPOI={handleGoToPOI}
                keyframes={keyframes}
                tours={tours}
                activeTourId={activeTourId}
                onCreateTour={handleCreateTour}
                onSelectTour={handleSelectTour}
                onDeleteTour={handleDeleteTour}
                onUpdateKeyframe={handleUpdateKeyframe}
                onAddKeyframe={handleAddKeyframe}
                onClearKeyframes={handleClearKeyframes}
                onPlayTour={handlePlayTour}
                onStopTour={handleStopTour}
                hoveredPoi={hoveredPoi}
                onSetEditingPOI={handleSetEditingPOI}
            />
            {isSettingsOpen && (
                <SceneSettingsModal
                    scene={sceneData}
                    onClose={() => setIsSettingsOpen(false)}
                    onSave={(updatedScene) => setSceneData(updatedScene)}
                    poisCount={pois.length}
                    toursCount={keyframes.length}
                />
            )}
        </main>
    );
}
