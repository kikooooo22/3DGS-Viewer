'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useRouter, usePathname } from 'next/navigation';

const AuthContext = createContext({});

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [session, setSession] = useState(null);
    const [loading, setLoading] = useState(true);
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        const setData = async () => {
            const { data: { session }, error } = await supabase.auth.getSession();
            if (error) throw error;
            setSession(session);
            setUser(session?.user ?? null);
            setLoading(false);
        };

        const { data: listener } = supabase.auth.onAuthStateChange(
            (event, session) => {
                setSession(session);
                setUser(session?.user ?? null);

                // Optional: handle redirects based on auth state changes
                if (event === 'SIGNED_IN' && pathname === '/login') {
                    router.push('/dashboard');
                } else if (event === 'SIGNED_OUT') {
                    router.push('/login');
                }
            }
        );

        setData();

        return () => {
            listener?.subscription.unsubscribe();
        };
    }, [pathname, router]);

    // Simple Route Guard
    useEffect(() => {
        if (!loading) {
            const isProtected = pathname.startsWith('/dashboard') || pathname.startsWith('/edit');
            const isPublic = pathname === '/login' || pathname.startsWith('/view');

            if (isProtected && !user) {
                router.push('/login');
            }
        }
    }, [user, loading, pathname, router]);

    return (
        <AuthContext.Provider value={{ user, session, loading }}>
            {!loading ? children : (
                <div style={{ width: '100vw', height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#000', color: '#fff' }}>
                    Loading...
                </div>
            )}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
