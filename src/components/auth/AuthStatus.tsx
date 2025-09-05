"use client";
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface SessionInfo { email: string | null; role?: string | null; }

export function AuthStatus() {
  const router = useRouter();
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) {
        const uid = data.session.user.id;
        const { data: prof } = await supabase.from('profiles').select('role').eq('id', uid).maybeSingle();
        setSession({ email: data.session.user.email ?? null, role: prof?.role ?? null });
      }
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange(async (_e, sess) => {
      if (sess) {
        const { data: prof } = await supabase.from('profiles').select('role').eq('id', sess.user.id).maybeSingle();
        setSession({ email: sess.user.email ?? null, role: prof?.role ?? null });
      } else setSession(null);
    });
    return () => { sub.subscription.unsubscribe(); };
  }, []);

  const logout = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  // Detect mobile (under 700px) once mounted
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 700px)');
    const handler = (e:MediaQueryListEvent|MediaQueryList) => setIsMobile((e as MediaQueryList).matches ?? (e as MediaQueryListEvent).matches);
    handler(mq);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Mobile menu state MUST be declared before any early returns to keep hook order stable
  const [open, setOpen] = useState(false);
  const toggle = () => setOpen(o=>!o);
  const close = () => setOpen(false);
  useEffect(() => {
    const onEsc = (e:KeyboardEvent) => { if (e.key==='Escape') setOpen(false); };
    window.addEventListener('keydown', onEsc); return () => window.removeEventListener('keydown', onEsc);
  }, []);

  if (loading) return <span style={{fontSize:14}}>...</span>;
  if (!session) return <div style={{display:'flex', gap:12, fontSize:14}}><Link href="/register">რეგისტრაცია</Link><Link href="/">შესვლა</Link></div>;

  return (
    <div style={{display:'flex', alignItems:'center', gap:16, fontSize:14, position:'relative'}}>
      {!isMobile && (
        <>
          {session.role !== 'admin' && (
            <nav className="desktop-links" style={{display:'flex', gap:14}}>
              <Link href="/my-orders">ჩემი შეკვეთები</Link>
              <Link href="/order">ახალი შეკვეთა</Link>
            </nav>
          )}
          <span className="session-email" style={{opacity:.8}}>{session.email}</span>
          <button className="logout-btn" onClick={logout} style={{background:'#111', color:'#fff', border:'none', padding:'6px 10px', borderRadius:4}}>გასვლა</button>
        </>
      )}
      {/* Burger */}
      <button aria-label="მენიუ" className="mobile-nav-toggle" onClick={toggle}>
        <span></span><span></span><span></span>
      </button>
      {/* Overlay */}
      <div className={`mobile-menu-overlay ${open? 'open':''}`} onClick={close}></div>
      <div className={`mobile-menu ${open? 'open':''}`}>
        <div style={{position:'absolute', top:16, right:16}}>
          <button aria-label="დახურვა" onClick={close} style={{background:'none', border:'none', fontSize:24, lineHeight:1, cursor:'pointer'}}>&times;</button>
        </div>
        <div className="email">{session.email}</div>
        {session.role !== 'admin' && (
          <>
            <Link onClick={close} href="/my-orders">ჩემი შეკვეთები</Link>
            <Link onClick={close} href="/order">ახალი შეკვეთა</Link>
          </>
        )}
        <button className="logout" onClick={()=>{ logout(); close(); }}>გასვლა</button>
      </div>
    </div>
  );
}
