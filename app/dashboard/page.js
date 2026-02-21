'use client';

import { useEffect, useState, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../components/Auth/AuthProvider';
import { LogOut, Plus, Image as ImageIcon, Loader2, UploadCloud, X, FileBox, Settings } from 'lucide-react';
import { useRouter } from 'next/navigation';
import SceneSettingsModal from '../../components/UI/SceneSettingsModal';

export default function Dashboard() {
    const { user } = useAuth();
    const router = useRouter();
    const [scenes, setScenes] = useState([]);
    const [loading, setLoading] = useState(true);

    // Upload state
    const [showModal, setShowModal] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState('');
    const [title, setTitle] = useState('');
    const [file, setFile] = useState(null);
    const fileInputRef = useRef(null);

    // Settings Modal State
    const [editingScene, setEditingScene] = useState(null);

    useEffect(() => {
        if (user) {
            fetchScenes();
        }
    }, [user]);

    const fetchScenes = async () => {
        setLoading(true);
        const { data, error } = await supabase
            .from('scenes')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

        if (!error && data) {
            setScenes(data);
        }
        setLoading(false);
    };

    const handleSignOut = async () => {
        await supabase.auth.signOut();
        router.push('/login');
    };

    const handleCreateNew = () => {
        setShowModal(true);
        setTitle('');
        setFile(null);
        setUploadProgress('');
    };

    const handleFileSelect = (e) => {
        const selected = e.target.files[0];
        if (!selected) return;

        if (!selected.name.toLowerCase().endsWith('.sog')) {
            alert("Only .sog files are allowed for optimal performance.");
            return;
        }
        setFile(selected);
        if (!title) {
            // Auto fill title without extension
            setTitle(selected.name.replace(/\.[^/.]+$/, ""));
        }
    };

    const handleUploadSubmit = async (e) => {
        e.preventDefault();
        if (!file || !title) return;

        setUploading(true);
        setUploadProgress('Preparing upload...');

        try {
            const fileExt = file.name.split('.').pop();
            const fileName = `${user.id}/${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;

            setUploadProgress('Uploading 3D model to cloud...');
            // 1. Upload to Storage
            const { data: storageData, error: storageError } = await supabase.storage
                .from('scenes')
                .upload(fileName, file, {
                    cacheControl: '3600',
                    upsert: false
                });

            if (storageError) throw storageError;

            setUploadProgress('Saving environment data...');
            // 2. Insert into DB
            const { data: publicUrlData } = supabase.storage.from('scenes').getPublicUrl(fileName);

            const { data: dbData, error: dbError } = await supabase
                .from('scenes')
                .insert([
                    {
                        user_id: user.id,
                        title: title,
                        description: '',
                        file_url: publicUrlData.publicUrl
                    }
                ])
                .select();

            if (dbError) throw dbError;

            // 3. Success -> Close Modal & Refresh
            setShowModal(false);
            setUploading(false);

            // Redirect to editor immediately
            if (dbData && dbData[0]) {
                router.push(`/edit/${dbData[0].id}`);
            } else {
                fetchScenes();
            }

        } catch (error) {
            console.error("Upload error:", error);
            alert("Error uploading scene: " + error.message);
            setUploading(false);
        }
    };

    if (!user) return null; // AuthProvider handles logic

    return (
        <div style={styles.container}>
            <header style={styles.header}>
                <div style={styles.headerLeft}>
                    <h1 style={styles.logo}>Vistae</h1>
                    <span style={styles.greeting}>Welcome, {user.email}</span>
                </div>
                <button onClick={handleSignOut} style={styles.signOutBtn}>
                    <LogOut size={16} />
                    <span>Sign Out</span>
                </button>
            </header>

            <main style={styles.main}>
                <div style={styles.mainHeader}>
                    <h2 style={styles.title}>Your Environments</h2>
                    <button onClick={handleCreateNew} style={styles.createBtn}>
                        <Plus size={18} />
                        New Scene
                    </button>
                </div>

                {loading ? (
                    <div style={styles.loadingState}>
                        <Loader2 size={32} className="spin" style={{ opacity: 0.5 }} />
                    </div>
                ) : scenes.length === 0 ? (
                    <div style={styles.emptyState}>
                        <div style={styles.emptyIconWrapper}>
                            <ImageIcon size={48} color="rgba(255,255,255,0.2)" />
                        </div>
                        <h3>No scenes yet</h3>
                        <p>Upload your first 3D `.sog` environment to get started.</p>
                        <button onClick={handleCreateNew} style={styles.createBtnEmpty}>
                            <Plus size={18} /> Upload Scene
                        </button>
                    </div>
                ) : (
                    <div style={styles.grid}>
                        {scenes.map(scene => (
                            <div key={scene.id} style={styles.card}>
                                <div style={styles.cardThumb} onClick={() => router.push(`/edit/${scene.id}`)}>
                                    <ImageIcon size={32} color="rgba(255,255,255,0.2)" />
                                </div>
                                <div style={styles.cardInfo}>
                                    <div style={{ flex: 1, cursor: 'pointer' }} onClick={() => router.push(`/edit/${scene.id}`)}>
                                        <h4 style={{ margin: '0 0 4px 0', fontSize: '16px' }}>{scene.title}</h4>
                                        <p style={{ margin: 0, fontSize: '12px', color: '#a1a1aa' }}>{new Date(scene.created_at).toLocaleDateString()}</p>
                                    </div>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); setEditingScene(scene); }}
                                        style={{ background: 'transparent', border: 'none', color: '#a1a1aa', cursor: 'pointer', padding: '8px', zIndex: 10 }}
                                    >
                                        <Settings size={18} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </main>

            {/* Upload Modal */}
            {showModal && (
                <div style={styles.modalOverlay}>
                    <div style={styles.modal}>
                        <div style={styles.modalHeader}>
                            <h3 style={styles.modalTitle}>Upload New Scene</h3>
                            {!uploading && (
                                <button onClick={() => setShowModal(false)} style={styles.closeBtn}>
                                    <X size={20} />
                                </button>
                            )}
                        </div>

                        <form onSubmit={handleUploadSubmit} style={styles.modalBody}>
                            <div style={styles.inputGroup}>
                                <label style={styles.label}>Environment Title</label>
                                <input
                                    type="text"
                                    style={styles.input}
                                    placeholder="e.g. Luxury Apartment 3B"
                                    value={title}
                                    onChange={e => setTitle(e.target.value)}
                                    required
                                    disabled={uploading}
                                />
                            </div>

                            <div style={styles.inputGroup}>
                                <label style={styles.label}>3D Model File (.sog)</label>
                                <div
                                    style={{ ...styles.fileDropArea, ...(file ? styles.fileDropAreaActive : {}) }}
                                    onClick={() => !uploading && fileInputRef.current?.click()}
                                >
                                    <input
                                        type="file"
                                        ref={fileInputRef}
                                        onChange={handleFileSelect}
                                        accept=".sog"
                                        style={{ display: 'none' }}
                                    />
                                    {file ? (
                                        <div style={styles.fileSelected}>
                                            <FileBox size={32} color="#6366f1" />
                                            <span style={styles.fileName}>{file.name}</span>
                                            <span style={styles.fileSize}>{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                                        </div>
                                    ) : (
                                        <div style={styles.fileDropContent}>
                                            <UploadCloud size={32} color="#a1a1aa" />
                                            <span>Click to select a .sog file</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <button
                                type="submit"
                                style={{ ...styles.submitBtn, opacity: (!file || !title || uploading) ? 0.5 : 1 }}
                                disabled={!file || !title || uploading}
                            >
                                {uploading ? (
                                    <>
                                        <Loader2 size={18} className="spin" />
                                        {uploadProgress}
                                    </>
                                ) : (
                                    <>Create & Edit Scene</>
                                )}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Scene Settings Modal */}
            {editingScene && (
                <SceneSettingsModal
                    scene={editingScene}
                    onClose={() => setEditingScene(null)}
                    onSave={() => { setEditingScene(null); fetchScenes(); }}
                />
            )}
        </div>
    );
}

const styles = {
    container: {
        minHeight: '100vh',
        backgroundColor: '#050505',
        color: '#fff',
        fontFamily: 'system-ui, -apple-system, sans-serif'
    },
    header: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '24px 48px',
        borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
        background: 'rgba(20, 20, 22, 0.8)',
        backdropFilter: 'blur(10px)',
        position: 'sticky',
        top: 0,
        zIndex: 10
    },
    headerLeft: {
        display: 'flex',
        alignItems: 'baseline',
        gap: '24px'
    },
    logo: {
        margin: 0,
        fontSize: '24px',
        fontWeight: '700',
        letterSpacing: '-1px',
    },
    greeting: {
        color: '#a1a1aa',
        fontSize: '14px'
    },
    signOutBtn: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        background: 'transparent',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        color: '#d4d4d8',
        padding: '8px 16px',
        borderRadius: '8px',
        cursor: 'pointer',
        fontSize: '14px',
        transition: 'all 0.2s ease',
    },
    main: {
        padding: '48px',
        maxWidth: '1200px',
        margin: '0 auto'
    },
    mainHeader: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '40px'
    },
    title: {
        margin: 0,
        fontSize: '28px',
        fontWeight: '600',
        letterSpacing: '-1px'
    },
    createBtn: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        background: '#fff',
        color: '#000',
        border: 'none',
        padding: '10px 20px',
        borderRadius: '10px',
        fontSize: '15px',
        fontWeight: '600',
        cursor: 'pointer',
        boxShadow: '0 4px 12px rgba(255, 255, 255, 0.1)',
        transition: 'transform 0.1s ease',
    },
    loadingState: {
        display: 'flex',
        justifyContent: 'center',
        padding: '100px 0'
    },
    emptyState: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '120px 0',
        border: '1px dashed rgba(255, 255, 255, 0.1)',
        borderRadius: '24px',
        textAlign: 'center'
    },
    emptyIconWrapper: {
        width: '80px',
        height: '80px',
        borderRadius: '50%',
        background: 'rgba(255, 255, 255, 0.03)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: '24px'
    },
    createBtnEmpty: {
        marginTop: '24px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        background: 'rgba(255, 255, 255, 0.1)',
        color: '#fff',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        padding: '10px 20px',
        borderRadius: '10px',
        fontSize: '15px',
        fontWeight: '500',
        cursor: 'pointer',
    },
    grid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
        gap: '24px'
    },
    card: {
        background: 'rgba(30, 30, 34, 0.5)',
        border: '1px solid rgba(255, 255, 255, 0.05)',
        borderRadius: '16px',
        overflow: 'hidden',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
    },
    cardThumb: {
        height: '160px',
        background: 'linear-gradient(135deg, rgba(255,255,255,0.02) 0%, rgba(255,255,255,0.05) 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderBottom: '1px solid rgba(255, 255, 255, 0.03)'
    },
    cardInfo: {
        padding: '16px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
    },
    modalOverlay: {
        position: 'fixed',
        top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.8)',
        backdropFilter: 'blur(5px)',
        zIndex: 100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
    },
    modal: {
        width: '100%',
        maxWidth: '480px',
        background: '#141416',
        borderRadius: '24px',
        border: '1px solid rgba(255,255,255,0.1)',
        overflow: 'hidden',
        boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)'
    },
    modalHeader: {
        padding: '24px',
        borderBottom: '1px solid rgba(255,255,255,0.05)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
    },
    modalTitle: {
        margin: 0,
        fontSize: '20px',
        fontWeight: '600'
    },
    closeBtn: {
        background: 'none', border: 'none', color: '#a1a1aa', cursor: 'pointer', padding: 0
    },
    modalBody: {
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '20px'
    },
    inputGroup: {
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
    },
    label: {
        fontSize: '14px',
        color: '#d4d4d8',
        fontWeight: '500'
    },
    input: {
        width: '100%', padding: '12px 16px',
        background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: '12px', color: '#fff', fontSize: '15px', outline: 'none', boxSizing: 'border-box'
    },
    fileDropArea: {
        border: '2px dashed rgba(255,255,255,0.1)',
        borderRadius: '12px',
        padding: '32px',
        textAlign: 'center',
        cursor: 'pointer',
        background: 'rgba(255,255,255,0.01)',
        transition: 'all 0.2s'
    },
    fileDropAreaActive: {
        borderColor: '#6366f1',
        background: 'rgba(99,102,241,0.05)'
    },
    fileDropContent: {
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', color: '#a1a1aa', fontSize: '14px'
    },
    fileSelected: {
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px'
    },
    fileName: {
        fontWeight: '500', fontSize: '15px', color: '#fff'
    },
    fileSize: {
        fontSize: '13px', color: '#a1a1aa'
    },
    submitBtn: {
        width: '100%', padding: '14px', background: '#fff', color: '#000',
        border: 'none', borderRadius: '12px', fontSize: '15px', fontWeight: '600',
        cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px'
    }
};
