'use client';

import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import Overlay from '../components/UI/Overlay';

// Dynamically load viewer to avoid SSR issues
const Scene = dynamic(() => import('../components/Viewer/Scene'), { ssr: false });

export default function Home() {
    const sceneRef = useRef(null);
    const [models, setModels] = useState([]);
    const [selectedModel, setSelectedModel] = useState(null);
    const [pois, setPois] = useState([]);
    const [keyframes, setKeyframes] = useState([]);

    const handleUpload = async (file) => {
        // For now, create a local object URL
        const url = URL.createObjectURL(file);
        const newModel = {
            name: file.name,
            size: (file.size / 1024 / 1024).toFixed(2) + ' MB',
            url: url,
            type: file.name.endsWith('.sog') ? 'sog' : 'ply' // naive check
        };

        setModels(prev => [...prev, newModel]);

        // Auto load
        handleSelectModel(newModel);
    };

    const handleSelectModel = async (model) => {
        setSelectedModel(model);
        if (sceneRef.current) {
            try {
                await sceneRef.current.loadModel(model.url, model.type);
            } catch (e) {
                console.error("Failed to load model", e);
                alert("Failed to load model: " + e.message);
            }
        }
    };

    const handleAddPOI = (name, description, explicitPosition) => {
        if (sceneRef.current) {
            const newPOI = sceneRef.current.addPOI(name, description, explicitPosition);
            if (newPOI) {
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

    const handleAddKeyframe = () => {
        if (sceneRef.current) {
            const kfIndex = sceneRef.current.addKeyframe();
            // We just add a dummy entry to UI state for count/viz 
            // Ideally we get the full kf data but Scene just returns index or updates internal state.
            // Let's assume Scene.addKeyframe returns the index.
            if (kfIndex !== undefined) {
                setKeyframes(prev => [...prev, { duration: 2.0 }]); // Default duration
            }
        }
    };

    const handleClearKeyframes = () => {
        if (sceneRef.current) {
            sceneRef.current.clearKeyframes();
            setKeyframes([]);
        }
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

    const handleRemovePOI = (id) => {
        if (sceneRef.current) {
            sceneRef.current.deletePOI(id);
            setPois(prev => prev.filter(p => p.data.id !== id));
        }
    };

    const handleUpdatePOI = (id, name, description) => {
        if (sceneRef.current) {
            sceneRef.current.updatePOI(id, name, description);
            setPois(prev => prev.map(p => p.data.id === id ? { ...p, data: { ...p.data, name, description } } : p));
        }
    };

    const handleSetEditingPOI = (id) => {
        if (sceneRef.current) {
            sceneRef.current.setEditingPOI(id);
        }
    }

    return (
        <main style={{ width: '100vw', height: '100vh', position: 'relative', background: '#000' }}>
            <Scene ref={sceneRef} onHoverPOI={handleHoverPOI} />
            <Overlay
                onUpload={handleUpload}
                onSelectModel={handleSelectModel}
                models={models}
                pois={pois}
                onAddPOI={handleAddPOI}
                onRemovePOI={handleRemovePOI}
                onUpdatePOI={handleUpdatePOI}
                onStartPicking={handleStartPicking}
                onGoToPOI={handleGoToPOI}
                keyframes={keyframes}
                onAddKeyframe={handleAddKeyframe}
                onClearKeyframes={handleClearKeyframes}
                onPlayTour={handlePlayTour}
                onStopTour={handleStopTour}
                hoveredPoi={hoveredPoi}
                onSetEditingPOI={handleSetEditingPOI}
            />
        </main>
    );
}
