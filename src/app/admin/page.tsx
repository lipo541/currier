"use client";
import { useEffect, useState } from 'react';
import { supabase } from "../../lib/supabaseClient";
import Link from "next/link";
import { useRouter } from 'next/navigation';

export default function AdminDashboard() {
  const router = useRouter();
  const [status, setStatus] = useState<'loading'|'ok'|'denied'>('loading');

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) { router.replace('/'); return; }
      const { data: prof } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
      if (prof?.role === 'admin') setStatus('ok'); else { setStatus('denied'); router.replace('/'); }
    })();
  }, [router]);

  if (status === 'loading') return <main><div className="container">იტვირთება...</div></main>;
  if (status === 'denied') return null;
  return (
    <main>
      <div className="container" style={{maxWidth:900}}>
        <h1 style={{marginBottom:'1rem'}}>ადმინის პანელი</h1>
        <div className="stack" style={{gap:'0.75rem'}}>
          <Link href="/admin/orders" style={linkStyle}>შეკვეთების სია</Link>
        </div>
      </div>
    </main>
  );
}

const linkStyle: React.CSSProperties = {display:'block', padding:'12px 16px', border:'1px solid #ddd', borderRadius:6, textDecoration:'none'};
