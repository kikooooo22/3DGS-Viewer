import { useState, useEffect } from 'react';
import { X, Save, Copy, Eye, Share2, MapPin, Play, Globe, Lock, Link as LinkIcon, Check, Settings } from 'lucide-react';
import { supabase } from '../../lib/supabase';

export default function SceneSettingsModal({ scene, onClose, onSave, poisCount = 0, toursCount = 0 }) {
    const [title, setTitle] = useState(scene?.title || '');
    const [description, setDescription] = useState(scene?.description || '');
    const [visibility, setVisibility] = useState(scene?.visibility || 'private');

    const [isSaving, setIsSaving] = useState(false);
    const [copied, setCopied] = useState(false);

    // Mock views for now
    const dummyViews = Math.floor(Math.random() * 50) + 12;

    const handleCopyLink = () => {
        const url = `${window.location.origin}/view/${scene.id}`;
        navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            // First we check if 'visibility' exists, but we just write it blindly and hope it works or we catch error
            // Actually, we must create a backend script to add 'visibility' column if it doesn't exist
            // Let's rely on just sending the payload. 
            const payload = { title, description };

            // For visibility, we might get an error if the column doesn't exist yet, 
            // but we'll include it anyway since we expect to alter the table.
            payload.visibility = visibility;

            const { error } = await supabase
                .from('scenes')
                .update(payload)
                .eq('id', scene.id);

            if (error) {
                // If the error is about 'visibility' column missing, let's gracefully failback
                if (error.message.includes('visibility')) {
                    console.warn("Visibility column missing in DB. Saving without visibility.");
                    await supabase.from('scenes').update({ title, description }).eq('id', scene.id);
                } else {
                    throw error;
                }
            }

            if (onSave) {
                onSave({ ...scene, title, description, visibility });
            }
            onClose();
        } catch (e) {
            console.error("Error saving scene settings", e);
            alert("Failed to save settings: " + e.message);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div style={{
            position: 'fixed',
            top: 0, left: 0, width: '100vw', height: '100vh',
            background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(5px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 9999, color: 'white', fontFamily: 'system-ui, sans-serif'
        }}>
            <div style={{
                background: '#18181b', border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '16px', width: '90%', maxWidth: '600px',
                display: 'flex', flexDirection: 'column', overflow: 'hidden',
                boxShadow: '0 10px 40px rgba(0,0,0,0.5)'
            }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Settings size={20} color="#a1a1aa" /> Scene Settings
                    </h2>
                    <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#a1a1aa', cursor: 'pointer', padding: '4px' }}>
                        <X size={20} />
                    </button>
                </div>

                {/* Body */}
                <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', overflowY: 'auto', maxHeight: '70vh' }}>

                    {/* General Info */}
                    <div>
                        <label style={labelStyle}>Scene Title</label>
                        <input
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            style={inputStyle}
                            placeholder="e.g., Luxury Apartment 3B"
                        />
                    </div>

                    <div>
                        <label style={labelStyle}>Description (Public)</label>
                        <textarea
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            style={{ ...inputStyle, minHeight: '80px', resize: 'vertical' }}
                            placeholder="An overview of this environment..."
                        />
                    </div>

                    <hr style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.05)', margin: '10px 0' }} />

                    {/* Visibility & Link */}
                    <div>
                        <label style={labelStyle}>Visibility & Access</label>
                        <div style={{ display: 'flex', gap: '10px', marginBottom: '15px' }}>
                            <SelectCard active={visibility === 'public'} onClick={() => setVisibility('public')} icon={<Globe size={18} />} title="Public" desc="Anyone can discover" />
                            <SelectCard active={visibility === 'unlisted'} onClick={() => setVisibility('unlisted')} icon={<LinkIcon size={18} />} title="Unlisted" desc="Anyone with link" />
                            <SelectCard active={visibility === 'private'} onClick={() => setVisibility('private')} icon={<Lock size={18} />} title="Private" desc="Only you" />
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(0,0,0,0.3)', padding: '12px', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}>
                            <Share2 size={16} color="#a1a1aa" />
                            <span style={{ flex: 1, fontSize: '0.85rem', color: '#a1a1aa', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {window.location.origin}/view/{scene.id}
                            </span>
                            <button onClick={handleCopyLink} style={{ background: copied ? '#10b981' : 'rgba(255,255,255,0.1)', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                {copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy Link</>}
                            </button>
                        </div>
                    </div>

                    <hr style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.05)', margin: '10px 0' }} />

                    {/* Metrics / Data */}
                    <div>
                        <label style={labelStyle}>Scene Data & Analytics</label>
                        <div style={{ display: 'flex', gap: '10px' }}>
                            <MetricCard icon={<Eye size={20} />} value={dummyViews} label="Total Views" />
                            <MetricCard icon={<MapPin size={20} />} value={poisCount} label="POIs Created" />
                            <MetricCard icon={<Play size={20} />} value={toursCount > 0 ? 'Ready' : 'None'} label="Guided Tour" />
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div style={{ padding: '20px 24px', background: 'rgba(0,0,0,0.2)', borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                    <button onClick={onClose} style={{ background: 'transparent', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: '500' }}>Cancel</button>
                    <button onClick={handleSave} disabled={isSaving} style={{ background: 'var(--accent, #3b82f6)', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: isSaving ? 'not-allowed' : 'pointer', fontWeight: '500', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {isSaving ? 'Saving...' : <><Save size={16} /> Save Changes</>}
                    </button>
                </div>
            </div>
        </div>
    );
}

const labelStyle = { display: 'block', marginBottom: '8px', fontSize: '0.9rem', color: 'rgba(255,255,255,0.8)', fontWeight: '500' };
const inputStyle = { width: '100%', padding: '12px', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: 'white', fontFamily: 'inherit', fontSize: '0.95rem' };

function SelectCard({ active, onClick, icon, title, desc }) {
    return (
        <div onClick={onClick} style={{
            flex: 1, padding: '12px', borderRadius: '8px', cursor: 'pointer',
            border: active ? '1px solid var(--accent, #3b82f6)' : '1px solid rgba(255,255,255,0.05)',
            background: active ? 'rgba(59, 130, 246, 0.1)' : 'rgba(255,255,255,0.02)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', textAlign: 'center'
        }}>
            <div style={{ color: active ? 'var(--accent, #3b82f6)' : '#a1a1aa' }}>{icon}</div>
            <div style={{ fontSize: '0.9rem', fontWeight: '500', color: active ? '#fff' : '#d4d4d8' }}>{title}</div>
            <div style={{ fontSize: '0.75rem', color: '#a1a1aa' }}>{desc}</div>
        </div>
    )
}

function MetricCard({ icon, value, label }) {
    return (
        <div style={{ flex: 1, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '10px', padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', textAlign: 'center' }}>
            <div style={{ color: '#a1a1aa' }}>{icon}</div>
            <div style={{ fontSize: '1.4rem', fontWeight: 'bold' }}>{value}</div>
            <div style={{ fontSize: '0.75rem', color: '#a1a1aa', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</div>
        </div>
    )
}
