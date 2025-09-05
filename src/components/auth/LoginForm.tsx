"use client";
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import styles from './LoginForm.module.css';

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) {
        const uid = data.session.user.id;
        const { data: prof } = await supabase.from('profiles').select('role').eq('id', uid).maybeSingle();
        if (prof?.role === 'admin') router.replace('/admin'); else router.replace('/order');
      }
    });
  }, [router]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      if (error.message.toLowerCase().includes('email not confirmed')) {
        setUnconfirmed(true);
      }
      return setError(error.message);
    }
    if (data?.user && !data.user.confirmed_at) {
      setUnconfirmed(true);
      setError('Email not confirmed');
      return;
    }
    // Check role and redirect accordingly
    const userId = data?.user?.id;
    if (userId) {
      const { data: prof } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle();
      if (prof?.role === 'admin') {
        router.push('/admin');
        return;
      }
    }
    router.push('/order');
  };

  const resend = async () => {
    setResending(true); setError(null);
    const { error } = await supabase.auth.resend({ type:'signup', email });
    setResending(false);
    if (error) setError(error.message);
  };

  return (
    <div className={`card fade-in ${styles.wrapper}`}>
      <h1 className={styles.title}>შესვლა</h1>
      <form onSubmit={onSubmit} className="stack" style={{gap: '0.85rem'}}>
        <label className="stack" style={{gap:4}}>
          <span className={styles.fieldLabel}>Email</span>
          <input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" />
        </label>
        <label className="stack" style={{gap:4}}>
          <span className={styles.fieldLabel}>პაროლი</span>
          <input required type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••" />
        </label>
        {error && <div className={styles.error}>{error}</div>}
        {unconfirmed && (
          <div className={styles.notice}>
            ელფოსტა არ არის დადასტურებული.
            {email && <button type="button" disabled={resending} onClick={resend} className={styles.resendBtn}>{resending? '...' : 'ხელახლა გაგზავნა'}</button>}
          </div>
        )}
        <button disabled={loading} className="btn primary full" style={{marginTop:4}}>{loading ? ' იტვირთება... ' : 'შესვლა'}</button>
      </form>
      <p style={{marginTop:16, fontSize:13}}>არ გაქვს ანგარიში? <Link href="/register">რეგისტრაცია</Link></p>
    </div>
  );
}
