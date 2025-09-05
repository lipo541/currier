"use client";
import { useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import styles from './Register.module.css';

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [resending, setResending] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    if (password !== password2) {
      setError('პაროლები არ ემთხვევა');
      return;
    }
    if (password.length < 6) {
      setError('პაროლი უნდა იყოს მინიმუმ 6 სიმბოლო');
      return;
    }
    const { data, error } = await supabase.auth.signUp({ email, password });
    setLoading(false);
    if (error) return setError(error.message);
    if (data.session) {
      // auto confirmed
      router.push('/order');
      return;
    }
    if (data.user && !data.user.confirmed_at) {
      setConfirmationSent(true);
      return; // show message
    }
    router.push('/');
  };

  const resend = async () => {
    setResending(true); setError(null);
    const { error } = await supabase.auth.resend({ type:'signup', email });
    setResending(false);
    if (error) setError(error.message);
  };

  return (
    <main>
      <div className="container" style={{display:'flex', justifyContent:'center', alignItems:'center', minHeight:'calc(100vh - 2rem)'}}>
        <div className={`card fade-in ${styles.wrapper}`}>
          <h1 className={styles.title}>რეგისტრაცია</h1>
          {!confirmationSent && <form onSubmit={onSubmit} className="stack">
            <label className="stack" style={{gap:4}}>
              <span style={{fontSize:14}}>Email</span>
              <input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" />
            </label>
            <label className="stack" style={{gap:4}}>
              <span style={{fontSize:14}}>პაროლი</span>
              <input required type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••" />
            </label>
            <label className="stack" style={{gap:4}}>
              <span style={{fontSize:14}}>გაიმეორე პაროლი</span>
              <input required type="password" value={password2} onChange={e=>setPassword2(e.target.value)} placeholder="••••••••" />
            </label>
            {error && <div className={styles.error}>{error}</div>}
            <button disabled={loading} className="btn primary full">{loading ? ' იტვირთება... ' : 'რეგისტრაცია'}</button>
          </form>}
          {confirmationSent && (
            <div className="stack" style={{gap:12}}>
              <div className={styles.info}>
                დასადასტურებელი ბმული გაიგზავნა თქვენს ელფოსტაზე. შეამოწმე Inbox / Spam.<br/>
                დადასტურების შემდეგ დაბრუნდი შესვლის გვერდზე.
              </div>
              <div>
                <button onClick={resend} disabled={resending} className="btn primary full">{resending? 'იგზავნება...' : 'ხელახლა გაგზავნა'}</button>
              </div>
            </div>
          )}
          <p style={{marginTop:16, fontSize:13}}>უკვე გაქვს ანგარიში? <Link href="/login">შესვლა</Link></p>
        </div>
      </div>
    </main>
  );
}

// moved styling to CSS / global utility classes
