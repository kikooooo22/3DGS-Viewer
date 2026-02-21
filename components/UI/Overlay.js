import { useState, useRef, useEffect } from 'react';
import { MapPin, Play, Pause, Settings, X, ChevronLeft, HelpCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function Overlay({
    sceneData, onOpenSettings,
    pois, onAddPOI, onGoToPOI, onRemovePOI, onUpdatePOI, onStartPicking,
    keyframes, tours, activeTourId, onCreateTour, onSelectTour, onDeleteTour, onUpdateKeyframe,
    onAddKeyframe, onClearKeyframes, onPlayTour, onStopTour,
    hoveredPoi, onSetEditingPOI
}) {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState('pois'); // 'pois' | 'tour'
    const [showAddPOI, setShowAddPOI] = useState(false);
    const [poiForm, setPoiForm] = useState({ id: null, name: '', description: '', isNew: false });
    const [playMode, setPlayMode] = useState('loop');
    const [showHelp, setShowHelp] = useState(false);

    useEffect(() => {
        if (onSetEditingPOI) {
            if (showAddPOI && poiForm.id) {
                onSetEditingPOI(poiForm.id);
            } else {
                onSetEditingPOI(null);
            }
        }
    }, [showAddPOI, poiForm.id, onSetEditingPOI]);

    // Simple debug State (could be passed prop but let's keep it simple)
    const [debugInfo, setDebugInfo] = useState({ x: 0, y: 0, dragging: false });

    // We can hook into window events here too for UI feedback if we wanted,
    // but the controls are in canvas. Let's just trust the console log
    // or add a transparent overlay that passes through but shows info?
    // Actually, asking the user to check console is unreliable.
    // Let's add a small debug info box at bottom left.

    // We can hook into window events here too for UI feedback if we wanted,
    // but the controls are in canvas. Let's just trust the console log
    // or add a transparent overlay that passes through but shows info?
    // Actually, asking the user to check console is unreliable.
    // Let's add a small debug info box at bottom left.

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
                width: 'fit-content',
                gap: '20px'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                    <button onClick={() => router.push('/dashboard')} style={{ ...btnStyle, background: 'rgba(255,255,255,0.1)', padding: '8px' }}>
                        <ChevronLeft size={20} /> Dashboard
                    </button>
                    <h1 style={{ fontSize: '1.2rem', fontWeight: '600', margin: 0 }}>
                        {sceneData ? sceneData.title : 'Loading...'}
                    </h1>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                    <button onClick={onOpenSettings} style={{ ...btnStyle, background: 'var(--accent)' }}>
                        <Settings size={18} /> Settings
                    </button>
                </div>
            </div>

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
                    <TabButton active={activeTab === 'pois'} onClick={() => setActiveTab('pois')} icon={<MapPin size={16} />} label="POIs" />
                    <TabButton active={activeTab === 'tour'} onClick={() => setActiveTab('tour')} icon={<Play size={16} />} label="Tour" />
                </div>

                {/* Content */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '15px', paddingBottom: '50px' }}>
                    {activeTab === 'pois' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            {!showAddPOI ? (
                                <>
                                    <div style={{ display: 'flex', gap: '5px' }}>
                                        <button onClick={async () => {
                                            try {
                                                const newPoi = await onAddPOI("New Point", "");
                                                if (newPoi) {
                                                    setPickedPoint(null);
                                                    setPoiForm({ id: newPoi.data.id, name: newPoi.data.name, description: '', isNew: true });
                                                    setShowAddPOI(true);
                                                }
                                            } catch (e) {
                                                console.error(e);
                                            }
                                        }} style={{ ...btnStyle, flex: 1, justifyContent: 'center', background: 'var(--accent)' }}>
                                            + Capture View
                                        </button>
                                        <button onClick={() => {
                                            // Start Picking
                                            if (onStartPicking) {
                                                onStartPicking(async (point) => {
                                                    try {
                                                        const newPoi = await onAddPOI("New Point", "", point);
                                                        if (newPoi) {
                                                            setPickedPoint(null);
                                                            setPoiForm({ id: newPoi.data.id, name: newPoi.data.name, description: '', isNew: true });
                                                            setShowAddPOI(true);
                                                        }
                                                    } catch (e) {
                                                        console.error(e);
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
                                                        setPoiForm({ id: p.data.id, name: p.data.name, description: p.data.description || '', isNew: false });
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
                                            setPoiForm({ id: null, name: '', description: '', isNew: false });
                                            setPickedPoint(null);
                                            setShowAddPOI(false);
                                        }} style={{ ...btnStyle, flex: 1, background: 'var(--accent)', justifyContent: 'center' }}>
                                            Done
                                        </button>
                                        <button onClick={() => {
                                            if (poiForm.isNew && poiForm.id && onRemovePOI) {
                                                onRemovePOI(poiForm.id);
                                            }
                                            setPoiForm({ id: null, name: '', description: '', isNew: false });
                                            setShowAddPOI(false);
                                        }} style={{ ...btnStyle, flex: 1, justifyContent: 'center' }}>Back</button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                    {activeTab === 'tour' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                            {/* Tour Management */}
                            <div style={{ display: 'flex', gap: '5px' }}>
                                <select
                                    value={activeTourId || ''}
                                    onChange={(e) => onSelectTour(e.target.value)}
                                    style={{ ...inputStyle, flex: 1, padding: '6px' }}
                                >
                                    <option value="" disabled>Select a Tour...</option>
                                    {tours && tours.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                                </select>
                                <button onClick={() => {
                                    const name = prompt('Enter new tour name:');
                                    if (name) onCreateTour(name);
                                }} style={{ ...btnStyle, padding: '6px 10px' }} title="Create New Tour">+</button>
                                {activeTourId && (
                                    <button onClick={() => {
                                        if (confirm('Delete this tour?')) onDeleteTour(activeTourId);
                                    }} style={{ ...btnStyle, padding: '6px 10px', color: '#ff6b6b' }} title="Delete Tour">
                                        <X size={14} />
                                    </button>
                                )}
                            </div>

                            {activeTourId ? (
                                <>
                                    <div style={{ display: 'flex', gap: '5px' }}>
                                        <button onClick={onAddKeyframe} style={{ ...btnStyle, flex: 1, background: 'var(--accent)', justifyContent: 'center' }}>
                                            + Add Keyframe
                                        </button>
                                        <button onClick={onClearKeyframes} style={{ ...btnStyle, background: 'rgba(255, 50, 50, 0.2)', color: '#ff6b6b' }}>
                                            Clear
                                        </button>
                                    </div>

                                    <div style={{ maxHeight: '250px', overflowY: 'auto', background: 'rgba(0,0,0,0.2)', borderRadius: '6px', padding: '10px' }}>
                                        <p style={{ fontSize: '0.8rem', opacity: 0.7, marginBottom: '8px' }}>Keyframes: {keyframes ? keyframes.length : 0}</p>
                                        {keyframes && keyframes.map((k, i) => (
                                            <div key={i} style={{ padding: '10px 4px', fontSize: '0.8rem', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                                <div style={{ fontWeight: 'bold' }}>Keyframe {i + 1}</div>
                                                <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                                                    <label style={{ width: '50px', opacity: 0.7 }}>Travel:</label>
                                                    <input type="number" step="0.5" min="0.1" value={k.duration} onChange={(e) => onUpdateKeyframe(i, { duration: parseFloat(e.target.value) || 0.1 })} style={{ ...inputStyle, padding: '4px', width: '60px' }} /> s
                                                </div>
                                                <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                                                    <label style={{ width: '50px', opacity: 0.7 }}>Pause:</label>
                                                    <input type="number" step="0.5" min="0" value={k.pause || 0} onChange={(e) => onUpdateKeyframe(i, { pause: parseFloat(e.target.value) || 0 })} style={{ ...inputStyle, padding: '4px', width: '60px' }} /> s
                                                </div>
                                                <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                                                    <label style={{ width: '50px', opacity: 0.7 }}>Ease:</label>
                                                    <select value={k.easing || 'easeInOut'} onChange={(e) => onUpdateKeyframe(i, { easing: e.target.value })} style={{ ...inputStyle, padding: '4px', flex: 1 }}>
                                                        <option value="linear">Linear</option>
                                                        <option value="easeIn">Ease In</option>
                                                        <option value="easeOut">Ease Out</option>
                                                        <option value="easeInOut">Ease In-Out</option>
                                                    </select>
                                                </div>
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
                                </>
                            ) : (
                                <div style={{ textAlign: 'center', opacity: 0.6, fontSize: '0.9rem', padding: '20px 0' }}>
                                    Select or create a Tour to begin.
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Help Popover & Button */}
                <div style={{ position: 'absolute', bottom: '10px', right: '10px', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', zIndex: 50 }}>
                    {showHelp && (
                        <div style={{ marginBottom: '10px', width: '260px', padding: '15px', background: 'rgba(20, 20, 25, 0.95)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '12px', fontSize: '0.85rem', lineHeight: '1.5', boxShadow: '0 10px 30px rgba(0,0,0,0.5)', backdropFilter: 'blur(10px)' }}>
                            <div style={{ fontWeight: 600, marginBottom: '8px', color: 'var(--accent, #3b82f6)' }}>Editor Guide</div>
                            <ul style={{ margin: 0, paddingLeft: '15px', display: 'flex', flexDirection: 'column', gap: '6px', color: 'rgba(255,255,255,0.8)' }}>
                                <li><strong>Navigation:</strong> Drag to rotate, Scroll to zoom, <kbd style={kbdStyle}>W</kbd><kbd style={kbdStyle}>A</kbd><kbd style={kbdStyle}>S</kbd><kbd style={kbdStyle}>D</kbd> to fly.</li>
                                <li><strong>POIs:</strong> Move camera to view and hit "Capture View", or "Pick Scene" to click on a 3D point.</li>
                                <li><strong>Tours:</strong> Build a cinematic path by dropping keyframes at each camera angle.</li>
                            </ul>
                        </div>
                    )}
                    <button
                        onClick={() => setShowHelp(!showHelp)}
                        style={{ background: showHelp ? 'var(--accent, #3b82f6)' : 'rgba(255,255,255,0.1)', border: 'none', color: 'white', width: '36px', height: '36px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s', boxShadow: '0 4px 12px rgba(0,0,0,0.2)' }}
                    >
                        {showHelp ? <X size={18} /> : <HelpCircle size={18} />}
                    </button>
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

const kbdStyle = {
    background: 'rgba(255,255,255,0.2)',
    padding: '1px 4px',
    borderRadius: '4px',
    margin: '0 2px',
    fontSize: '0.7rem'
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
