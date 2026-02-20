import { useState, useRef } from 'react';
import { Upload, MapPin, Play, Pause, List, Settings, HelpCircle, X } from 'lucide-react';

export default function Overlay({
    onUpload, onSelectModel, models,
    pois, onAddPOI, onGoToPOI, onRemovePOI, onUpdatePOI, onStartPicking,
    keyframes, onAddKeyframe, onClearKeyframes, onPlayTour, onStopTour,
    hoveredPoi, onSetEditingPOI
}) {
    const fileInputRef = useRef(null);
    const [activeTab, setActiveTab] = useState('models'); // 'models' | 'pois' | 'tour'
    const [showAddPOI, setShowAddPOI] = useState(false);
    const [showHelp, setShowHelp] = useState(false);
    const [poiForm, setPoiForm] = useState({ name: '', description: '' });
    const [playMode, setPlayMode] = useState('loop');

    // Simple debug State (could be passed prop but let's keep it simple)
    const [debugInfo, setDebugInfo] = useState({ x: 0, y: 0, dragging: false });

    // We can hook into window events here too for UI feedback if we wanted,
    // but the controls are in canvas. Let's just trust the console log
    // or add a transparent overlay that passes through but shows info?
    // Actually, asking the user to check console is unreliable.
    // Let's add a small debug info box at bottom left.

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file && onUpload) {
            onUpload(file);
        }
    };

    const [pickedPoint, setPickedPoint] = useState(null);

    const submitPOI = () => {
        if (poiForm.name) {
            onAddPOI(poiForm.name, poiForm.description, pickedPoint);
            setPoiForm({ name: '', description: '' });
            setPickedPoint(null);
            setShowAddPOI(false);
        }
    };

    return (
        <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none', // Allow clicks to pass through to canvas
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '20px'
        }}>
            {/* Header / Top Bar */}
            <div style={{
                pointerEvents: 'auto',
                background: 'var(--glass-bg)',
                backdropFilter: 'blur(10px)',
                border: '1px solid var(--glass-border)',
                borderRadius: '12px',
                padding: '12px 20px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                color: 'white',
                width: 'fit-content'
            }}>
                <h1 style={{ fontSize: '1.2rem', fontWeight: '600', marginRight: '20px' }}>3DGS Viewer</h1>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button onClick={() => setShowHelp(true)} style={{ ...btnStyle, background: 'transparent', padding: '8px' }}>
                        <HelpCircle size={20} />
                    </button>
                    <button onClick={() => fileInputRef.current?.click()} style={btnStyle}>
                        <Upload size={18} /> Upload .sog/.ply
                    </button>
                    <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        accept=".ply,.sog"
                        style={{ display: 'none' }}
                    />
                </div>
            </div>

            {/* Help Modal */}
            {showHelp && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    width: '100vw',
                    height: '100vh',
                    background: 'rgba(0,0,0,0.6)',
                    backdropFilter: 'blur(5px)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 1000,
                    pointerEvents: 'auto'
                }}>
                    <div style={{
                        background: '#1a1a1a',
                        border: '1px solid var(--glass-border)',
                        borderRadius: '12px',
                        padding: '30px',
                        width: '90%',
                        maxWidth: '500px',
                        position: 'relative',
                        color: 'white'
                    }}>
                        <button
                            onClick={() => setShowHelp(false)}
                            style={{ position: 'absolute', top: '15px', right: '15px', background: 'transparent', border: 'none', color: 'white', cursor: 'pointer' }}
                        >
                            <X size={20} />
                        </button>
                        <h2 style={{ fontSize: '1.5rem', marginBottom: '20px' }}>Controls</h2>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                            <div>
                                <h3 style={{ fontSize: '1.1rem', color: 'var(--accent)', marginBottom: '5px' }}>Navigation</h3>
                                <ul style={{ paddingLeft: '20px', opacity: 0.8, fontSize: '0.9rem' }}>
                                    <li><strong>Rotate:</strong> Left Click + Drag</li>
                                    <li><strong>Pan:</strong> Right Click + Drag (or Shift + Left Click)</li>
                                    <li><strong>Zoom:</strong> Mouse Wheel</li>
                                    <li><strong>Fly:</strong> WASD + Q/E (Shift to sprint)</li>
                                </ul>
                            </div>
                            <div>
                                <h3 style={{ fontSize: '1.1rem', color: 'var(--accent)', marginBottom: '5px' }}>Points of Interest (POIs)</h3>
                                <p style={{ opacity: 0.8, fontSize: '0.9rem' }}>Navigate to a view, then go to the "POIs" tab and click "+ Add Current View" to save it.</p>
                            </div>
                            <div>
                                <h3 style={{ fontSize: '1.1rem', color: 'var(--accent)', marginBottom: '5px' }}>Tours</h3>
                                <p style={{ opacity: 0.8, fontSize: '0.9rem' }}>Record keyframes in the "Tour" tab to create automated camera paths. Choose Loop, Boomerang, or Linear modes.</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Debug Info (Temporary) */}
            <div style={{
                position: 'absolute',
                bottom: '10px',
                left: '10px',
                color: 'rgba(255,255,255,0.3)',
                fontSize: '10px',
                pointerEvents: 'none'
            }}>
                Controls: Direct DOM Events Active
            </div>

            {/* Right Sidebar */}
            <div style={{
                pointerEvents: 'auto',
                position: 'absolute',
                top: '20px',
                right: '20px',
                width: '300px',
                height: 'calc(100% - 40px)',
                background: 'var(--glass-bg)',
                backdropFilter: 'blur(10px)',
                border: '1px solid var(--glass-border)',
                borderRadius: '12px',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
            }}>
                {/* Tabs */}
                <div style={{ display: 'flex', borderBottom: '1px solid var(--glass-border)' }}>
                    <TabButton active={activeTab === 'models'} onClick={() => setActiveTab('models')} icon={<List size={16} />} label="Models" />
                    <TabButton active={activeTab === 'pois'} onClick={() => setActiveTab('pois')} icon={<MapPin size={16} />} label="POIs" />
                    <TabButton active={activeTab === 'tour'} onClick={() => setActiveTab('tour')} icon={<Play size={16} />} label="Tour" />
                </div>

                {/* Content */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '15px' }}>
                    {activeTab === 'models' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {models.length === 0 && <p style={{ opacity: 0.5, fontSize: '0.9rem' }}>No models loaded.</p>}
                            {models.map((m, i) => (
                                <div key={i} onClick={() => onSelectModel(m)} style={itemStyle}>
                                    <span style={{ fontWeight: 500 }}>{m.name}</span>
                                    <span style={{ fontSize: '0.8rem', opacity: 0.7 }}>{m.size}</span>
                                </div>
                            ))}
                        </div>
                    )}
                    {activeTab === 'pois' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {!showAddPOI ? (
                                <>
                                    <div style={{ display: 'flex', gap: '5px' }}>
                                        <button onClick={() => {
                                            setPoiForm({ id: null, name: '', description: '' });
                                            setPickedPoint(null);
                                            setShowAddPOI(true);
                                        }} style={{ ...btnStyle, flex: 1, justifyContent: 'center', background: 'var(--accent)' }}>
                                            + Capture View
                                        </button>
                                        <button onClick={() => {
                                            // Start Picking
                                            if (onStartPicking) {
                                                onStartPicking((point) => {
                                                    // Instant Create for Real-time preview
                                                    const newPoi = onAddPOI("New Point", "", point);
                                                    if (newPoi) {
                                                        setPickedPoint(null);
                                                        setPoiForm({ id: newPoi.data.id, name: newPoi.data.name, description: '' });
                                                        setShowAddPOI(true);
                                                    }
                                                });
                                            }
                                        }} style={{ ...btnStyle, flex: 1, justifyContent: 'center', background: 'rgba(255,255,255,0.1)' }}>
                                            <MapPin size={16} /> Pick Scene
                                        </button>
                                    </div>

                                    <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        {pois && pois.map((p) => (
                                            <div key={p.data.id} style={itemStyle}>
                                                <div style={{ flex: 1, cursor: 'pointer' }} onClick={() => onGoToPOI(p)}>
                                                    <div style={{ fontWeight: 500 }}>{p.data.name}</div>
                                                    {p.data.description && <div style={{ fontSize: '0.8rem', opacity: 0.7 }}>{p.data.description}</div>}
                                                </div>
                                                <div style={{ display: 'flex', gap: '5px' }}>
                                                    <button onClick={(e) => {
                                                        e.stopPropagation();
                                                        onGoToPOI(p);
                                                        setPoiForm({ id: p.data.id, name: p.data.name, description: p.data.description || '' });
                                                        setShowAddPOI(true);
                                                    }} style={{ background: 'transparent', border: 'none', color: 'rgba(255,255,255,0.7)', cursor: 'pointer', padding: '4px' }}>
                                                        <Settings size={14} />
                                                    </button>
                                                    <button onClick={(e) => {
                                                        e.stopPropagation();
                                                        if (onRemovePOI) onRemovePOI(p.data.id);
                                                    }} style={{ background: 'transparent', border: 'none', color: '#ff6b6b', cursor: 'pointer', padding: '4px' }}>
                                                        <X size={14} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                        {(!pois || pois.length === 0) && <p style={{ opacity: 0.5, fontSize: '0.9rem', textAlign: 'center' }}>No POIs yet.</p>}
                                    </div>
                                </>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    <h3 style={{ fontSize: '1rem', marginBottom: '5px' }}>{poiForm.id ? 'Edit POI' : 'New POI'}</h3>
                                    <input
                                        placeholder="Point Name"
                                        value={poiForm.name}
                                        onChange={e => {
                                            const newName = e.target.value;
                                            setPoiForm({ ...poiForm, name: newName });
                                            if (poiForm.id && onUpdatePOI) {
                                                onUpdatePOI(poiForm.id, newName, poiForm.description);
                                            }
                                        }}
                                        style={inputStyle}
                                        autoFocus
                                    />
                                    <textarea
                                        placeholder="Description"
                                        value={poiForm.description}
                                        onChange={e => {
                                            const newDesc = e.target.value;
                                            setPoiForm({ ...poiForm, description: newDesc });
                                            if (poiForm.id && onUpdatePOI) {
                                                onUpdatePOI(poiForm.id, poiForm.name, newDesc);
                                            }
                                        }}
                                        style={{ ...inputStyle, minHeight: '60px', resize: 'vertical' }}
                                    />
                                    <div style={{ display: 'flex', gap: '5px' }}>
                                        <button onClick={() => {
                                            // Already updated in real-time
                                            if (!poiForm.id && pickedPoint) {
                                                // Fallback for non-instant creation if somehow we got here without ID
                                                onAddPOI(poiForm.name, poiForm.description, pickedPoint);
                                            }
                                            setPoiForm({ id: null, name: '', description: '' });
                                            setPickedPoint(null);
                                            setShowAddPOI(false);
                                        }} style={{ ...btnStyle, flex: 1, background: 'var(--accent)', justifyContent: 'center' }}>
                                            Done
                                        </button>
                                        <button onClick={() => {
                                            // If we were creating a new point (via pick), cancel deletes it
                                            if (poiForm.id && onRemovePOI) {
                                                // Check if it was "just created"? 
                                                // For simplicity, "Cancel" while editing removes it if it was a "New Point" flow?
                                                // Or maybe just "Cancel" discards changes? 
                                                // If we updated in real-time, "Discard Changes" is hard without history.
                                                // Let's assume Cancel = Delete Draft if it was a new picking action.
                                                // But here we don't know if it was picking or editing existing.
                                                // We can check if name is default "New Point".
                                                // Or just let user manage it.
                                                // BETTER: Just hide form. User can delete manually.
                                            }
                                            setPoiForm({ id: null, name: '', description: '' });
                                            setShowAddPOI(false);
                                        }} style={{ ...btnStyle, flex: 1, justifyContent: 'center' }}>Back</button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                    {activeTab === 'tour' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                            <div style={{ display: 'flex', gap: '5px' }}>
                                <button onClick={onAddKeyframe} style={{ ...btnStyle, flex: 1, background: 'var(--accent)', justifyContent: 'center' }}>
                                    + Add Keyframe
                                </button>
                                <button onClick={onClearKeyframes} style={{ ...btnStyle, background: 'rgba(255, 50, 50, 0.2)', color: '#ff6b6b' }}>
                                    Clear
                                </button>
                            </div>

                            <div style={{ maxHeight: '150px', overflowY: 'auto', background: 'rgba(0,0,0,0.2)', borderRadius: '6px', padding: '10px' }}>
                                <p style={{ fontSize: '0.8rem', opacity: 0.7, marginBottom: '8px' }}>Keyframes: {keyframes ? keyframes.length : 0}</p>
                                {keyframes && keyframes.map((k, i) => (
                                    <div key={i} style={{ padding: '4px 0', fontSize: '0.8rem', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                                        Keyframe {i + 1} ({k.duration}s)
                                    </div>
                                ))}
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                <label style={{ fontSize: '0.8rem', opacity: 0.8 }}>Playback Mode</label>
                                <div style={{ display: 'flex', gap: '5px' }}>
                                    {['loop', 'boomerang', 'linear'].map(mode => (
                                        <button
                                            key={mode}
                                            onClick={() => setPlayMode(mode)}
                                            style={{
                                                ...btnStyle,
                                                flex: 1,
                                                fontSize: '0.8rem',
                                                background: playMode === mode ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.05)',
                                                justifyContent: 'center'
                                            }}
                                        >
                                            {mode.charAt(0).toUpperCase() + mode.slice(1)}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: '5px', marginTop: '10px' }}>
                                <button onClick={() => onPlayTour(playMode)} style={{ ...btnStyle, flex: 1, background: '#10b981', justifyContent: 'center' }}>
                                    <Play size={16} /> Play
                                </button>
                                <button onClick={onStopTour} style={{ ...btnStyle, flex: 1, background: '#ef4444', justifyContent: 'center' }}>
                                    <Pause size={16} /> Stop
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Tooltip for Hovered POI */}
            {
                hoveredPoi && (
                    <div style={{
                        position: 'absolute',
                        top: hoveredPoi.screenPos.y - 40,
                        left: hoveredPoi.screenPos.x,
                        transform: 'translate(-50%, -100%)',
                        background: 'rgba(0, 0, 0, 0.8)',
                        backdropFilter: 'blur(4px)',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        border: '1px solid rgba(0, 255, 255, 0.3)',
                        pointerEvents: 'none',
                        color: 'white',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '2px',
                        textAlign: 'center',
                        zIndex: 100,
                        whiteSpace: 'nowrap'
                    }}>
                        <span style={{ fontWeight: 'bold', fontSize: '0.9rem', color: '#00eaff' }}>{hoveredPoi.data.name}</span>
                        {hoveredPoi.data.description && (
                            <span style={{ fontSize: '0.75rem', opacity: 0.8, maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {hoveredPoi.data.description}
                            </span>
                        )}
                    </div>
                )
            }
        </div >
    );
}

const btnStyle = {
    background: 'rgba(255,255,255,0.1)',
    border: 'none',
    color: 'white',
    padding: '8px 16px',
    borderRadius: '6px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '0.9rem',
    transition: 'background 0.2s'
};

const itemStyle = {
    padding: '10px',
    background: 'rgba(255,255,255,0.05)',
    borderRadius: '6px',
    cursor: 'pointer',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '0.9rem'
};

const inputStyle = {
    background: 'rgba(0,0,0,0.3)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '6px',
    padding: '8px',
    color: 'white',
    width: '100%',
    fontFamily: 'inherit'
};

function TabButton({ active, onClick, icon, label }) {
    return (
        <button
            onClick={onClick}
            style={{
                flex: 1,
                background: active ? 'rgba(255,255,255,0.1)' : 'transparent',
                border: 'none',
                color: active ? 'white' : 'rgba(255,255,255,0.5)',
                padding: '12px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                fontSize: '0.9rem',
                borderBottom: active ? '2px solid white' : '2px solid transparent'
            }}
        >
            {icon} {label}
        </button>
    )
}
