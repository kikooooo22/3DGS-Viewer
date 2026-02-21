'use client';

import dynamic from 'next/dynamic';
import { useRef, useState, useEffect, use } from 'react';
import { supabase } from '../../../lib/supabase';
import { Loader2, MapPin, Play, Pause, Navigation } from 'lucide-react';

const Scene = dynamic(() => import('../../../components/Viewer/Scene'), { ssr: false });

export default function ViewScene({ params }) {
    const unwrappedParams = use(params);
    const sceneId = unwrappedParams.id;

    const sceneRef = useRef(null);
    const [sceneData, setSceneData] = useState(null);
    const [loading, setLoading] = useState(true);

    const [pois, setPois] = useState([]);
    const [hasTour, setHasTour] = useState(false);
    const [tourMode, setTourMode] = useState('loop');
    const [isPlaying, setIsPlaying] = useState(false);

    useEffect(() => {
        if (sceneId) {
            fetchSceneData();
        }
    }, [sceneId]);

    const fetchSceneData = async () => {
        try {
            // Unauthenticated read relies on proper bucket permissions (which we added)
            // But we need to make sure the scenes and pois tables are readable by anon.
            // Wait, we disabled RLS on scenes and pois earlier, so it's readable.
            const { data, error } = await supabase
                .from('scenes')
                .select('*')
                .eq('id', sceneId)
                .single();

            if (error) throw error;
            if (!data) throw new Error("Scene not found.");

            setSceneData(data);

            const { data: poiData } = await supabase.from('pois').select('*').eq('scene_id', sceneId);
            const { data: tourData } = await supabase.from('tours').select('*').eq('scene_id', sceneId).maybeSingle();

            if (sceneRef.current) {
                //Descomentar para usar la escena de la base de datos
                //sceneRef.current.loadModel(data.file_url, 'sog');
                //Para pruebas
                sceneRef.current.loadModel('/test.sog', 'sog');
                if (poiData && poiData.length > 0) {
                    const loadedPois = sceneRef.current.loadPOIs(poiData);
                    if (loadedPois) setPois(loadedPois);
                }
                if (tourData && tourData.keyframes && tourData.keyframes.length > 0) {
                    sceneRef.current.loadTour(tourData.keyframes, tourData.mode);
                    setHasTour(true);
                    setTourMode(tourData.mode || 'loop');
                }
            } else {
                const interval = setInterval(() => {
                    if (sceneRef.current) {
                        //Descomentar para usar la escena de la base de datos
                        //sceneRef.current.loadModel(data.file_url, 'sog');
                        //Para pruebas
                        sceneRef.current.loadModel('/test.sog', 'sog');
                        if (poiData && poiData.length > 0) {
                            const loadedPois = sceneRef.current.loadPOIs(poiData);
                            if (loadedPois) setPois(loadedPois);
                        }
                        if (tourData && tourData.keyframes && tourData.keyframes.length > 0) {
                            sceneRef.current.loadTour(tourData.keyframes, tourData.mode);
                            setHasTour(true);
                            setTourMode(tourData.mode || 'loop');
                        }
                        clearInterval(interval);
                    }
                }, 100);
            }
        } catch (err) {
            console.error("Error fetching scene:", err);
            alert("Error loading scene. It might have been deleted.");
        } finally {
            setLoading(false);
        }
    };

    const handleGoToPOI = (poi) => {
        if (sceneRef.current) {
            sceneRef.current.goToPOI(poi);
            setIsPlaying(false);
            sceneRef.current.stopTour();
        }
    };

    const toggleTour = () => {
        if (!sceneRef.current) return;
        if (isPlaying) {
            sceneRef.current.stopTour();
            setIsPlaying(false);
        } else {
            sceneRef.current.playTour(tourMode);
            setIsPlaying(true);
        }
    };

    const [hoveredPoi, setHoveredPoi] = useState(null);

    if (loading) {
        return (
            <div style={{ width: '100vw', height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#050505', color: '#fff' }}>
                <Loader2 size={48} className="spin" style={{ opacity: 0.5, marginBottom: '20px' }} />
                <p>Loading 3D Environment...</p>
                <style jsx global>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } } .spin { animation: spin 1s linear infinite; }`}</style>
            </div>
        );
    }

    return (
        <main style={{ width: '100vw', height: '100vh', position: 'relative', background: '#000', overflow: 'hidden' }}>
            <Scene ref={sceneRef} onHoverPOI={(data, pos) => setHoveredPoi(data ? { data, screenPos: pos } : null)} />

            {/* Presentation UI Overlay */}
            <div style={{
                position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
                pointerEvents: 'none', display: 'flex', flexDirection: 'column',
                justifyContent: 'space-between', padding: '24px', fontFamily: 'system-ui, sans-serif'
            }}>
                {/* Header */}
                <div style={{ pointerEvents: 'auto', display: 'flex', alignItems: 'center', gap: '16px', background: 'rgba(15,15,18,0.95)', backdropFilter: 'blur(10px)', padding: '16px 24px', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.15)', width: 'fit-content', boxShadow: '0 4px 30px rgba(0,0,0,0.5)' }}>
                    <div style={{ width: '40px', height: '40px', background: 'linear-gradient(135deg, #6366f1 0%, #ec4899 100%)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                        <Navigation size={20} />
                    </div>
                    <div>
                        <h1 style={{ margin: 0, color: '#fff', fontSize: '18px', fontWeight: '600' }}>{sceneData?.title}</h1>
                        <p style={{ margin: 0, color: '#a1a1aa', fontSize: '13px' }}>Presented by Vistae</p>
                    </div>
                </div>

                {/* Bottom Controls */}
                <div style={{ pointerEvents: 'auto', display: 'flex', gap: '16px', alignItems: 'flex-end' }}>

                    {/* POI List */}
                    {pois.length > 0 && (
                        <div style={{ background: 'rgba(15,15,18,0.95)', backdropFilter: 'blur(10px)', padding: '16px', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.15)', display: 'flex', gap: '8px', overflowX: 'auto', maxWidth: '60vw', boxShadow: '0 4px 30px rgba(0,0,0,0.5)' }}>
                            {pois.map((p) => (
                                <button
                                    key={p.data.id}
                                    onClick={() => handleGoToPOI(p)}
                                    style={{
                                        background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                                        color: '#fff', padding: '8px 16px', borderRadius: '100px', cursor: 'pointer',
                                        display: 'flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap',
                                        transition: 'all 0.2s', fontSize: '14px', fontWeight: '500'
                                    }}
                                    onMouseOver={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.15)'}
                                    onMouseOut={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
                                >
                                    <MapPin size={16} color="#00eaff" />
                                    {p.data.name}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Tour Play Button */}
                    {hasTour && (
                        <button
                            onClick={toggleTour}
                            style={{
                                background: isPlaying ? '#ef4444' : '#fff',
                                color: isPlaying ? '#fff' : '#000',
                                border: 'none', padding: '16px 24px', borderRadius: '16px', cursor: 'pointer',
                                display: 'flex', alignItems: 'center', gap: '8px', fontSize: '16px', fontWeight: '600',
                                boxShadow: '0 8px 20px rgba(0,0,0,0.4)', transition: 'all 0.2s'
                            }}
                        >
                            {isPlaying ? <Pause size={20} /> : <Play size={20} />}
                            {isPlaying ? "Stop Tour" : "Play Guided Tour"}
                        </button>
                    )}
                </div>
            </div>

            {/* Hover Tooltip */}
            {hoveredPoi && (
                <div style={{
                    position: 'absolute', top: hoveredPoi.screenPos.y - 40, left: hoveredPoi.screenPos.x,
                    transform: 'translate(-50%, -100%)', background: 'rgba(0, 0, 0, 0.8)', backdropFilter: 'blur(4px)',
                    padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(0, 255, 255, 0.3)',
                    pointerEvents: 'none', color: 'white', display: 'flex', flexDirection: 'column', gap: '2px',
                    textAlign: 'center', zIndex: 100, whiteSpace: 'nowrap', fontFamily: 'system-ui, sans-serif'
                }}>
                    <span style={{ fontWeight: 'bold', fontSize: '14px', color: '#00eaff' }}>{hoveredPoi.data.name}</span>
                    {hoveredPoi.data.description && (
                        <span style={{ fontSize: '12px', opacity: 0.8, maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {hoveredPoi.data.description}
                        </span>
                    )}
                </div>
            )}
        </main>
    );
}
