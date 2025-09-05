"use client";
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { isOrdersTableMissing, ORDERS_TABLE_SQL } from '../../lib/errors';
import { useRouter } from 'next/navigation';
import type { OrderPayload } from '../../types/order';

const empty: OrderPayload = {
  company: '',
  recipientName: '',
  phone: '',
  address: '',
  city: '',
  amountToCollect: undefined,
  comment: '',
  status: 'new'
};

export default function OrderPage() {
  const router = useRouter();
  const [payload, setPayload] = useState<OrderPayload>(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [recent, setRecent] = useState<Array<{id:string; created_at:string; status:string; payload:OrderPayload}>>([]);
  const [recentLoading, setRecentLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) { router.replace('/'); return; }
      setLoading(false);
      await loadRecent(data.session.user.id);
    });
  }, [router]);

  const loadRecent = async (uid: string) => {
    setRecentLoading(true);
    const { data, error } = await supabase
      .from('orders')
      .select('id, created_at, status, payload')
      .eq('user_id', uid)
      .order('created_at', { ascending:false })
      .limit(10);
  if (!error && data) setRecent(data as Array<{id:string; created_at:string; status:string; payload:OrderPayload}>);
    setRecentLoading(false);
  };

  const update = (field: keyof OrderPayload, value: unknown) => {
    setPayload(p => ({ ...p, [field]: value }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null); setSuccess(false);
    setSaving(true);
    const sessionRes = await supabase.auth.getSession();
    const uid = sessionRes.data.session?.user.id;
    if (!uid) { setSaving(false); router.replace('/'); return; }
  const record = { user_id: uid, payload: { ...payload, customerName: payload.recipientName }, status: payload.status ?? 'new' };
  const { error } = await supabase.from('orders').insert(record);
    setSaving(false);
    if (error) {
      if (isOrdersTableMissing(error.message)) {
        setError("Orders ცხრილი არ არსებობს. ჩაუშვი SQL (იხ. ქვემოთ) Supabase-ში და განაახლე გვერდი.");
      } else {
        setError(error.message);
      }
      return;
    }
  setSuccess(true); setPayload(empty);
  loadRecent(uid);
  };

  if (loading) return <main><div className="container">Ტვირთვა...</div></main>;

  return (
    <main>
      <div className="container" style={{maxWidth:700}}>
        <h1 style={{marginBottom:'1rem', fontSize:'1.4rem'}}>ახალი შეკვეთა</h1>
        <form onSubmit={submit} className="stack" style={{gap:'0.75rem'}}>
          <Row label="კომპანია">
            <input value={payload.company||''} onChange={e=>update('company', e.target.value)} style={input} />
          </Row>
          <Row label="მიმღების სახელი">
            <input required value={payload.recipientName} onChange={e=>update('recipientName', e.target.value)} style={input} />
          </Row>
          <Row label="ტელეფონის ნომერი">
            <input required value={payload.phone} onChange={e=>update('phone', e.target.value)} style={input} />
          </Row>
          <Row label="მისამართი">
            <input required value={payload.address} onChange={e=>update('address', e.target.value)} style={input} />
          </Row>
          <Row label="ქალაქი">
            <input value={payload.city||''} onChange={e=>update('city', e.target.value)} style={input} />
          </Row>
          <Row label="ასაღები თანხა">
            <input type="number" min={0} value={payload.amountToCollect ?? ''} onChange={e=>update('amountToCollect', e.target.value ? Number(e.target.value) : undefined)} style={input} />
          </Row>
          <Row label="კომენტარი">
            <textarea rows={3} value={payload.comment||''} onChange={e=>update('comment', e.target.value)} style={{...input, resize:'vertical'}} />
          </Row>
          {error && <div style={{color:'red', fontSize:13, whiteSpace:'pre-wrap'}}>{error}{isOrdersTableMissing(error) && '\n\n'+ORDERS_TABLE_SQL}</div>}
          {success && <div style={{color:'green', fontSize:13}}>შეკვეთა გაიგზავნა</div>}
          <button disabled={saving} style={btn}>{saving ? 'გაგზავნა...' : 'გაგზავნა'}</button>
        </form>
  {/* Removed debug JSON preview */}

        <div style={{marginTop:'2.25rem'}}>
          <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8}}>
            <h2 style={{margin:0, fontSize:'1.1rem'}}>ჩემი ბოლო შეკვეთები</h2>
            <a href="/my-orders" style={{fontSize:13, textDecoration:'underline'}}>ყველა ნახვა</a>
          </div>
          {recentLoading && <div style={{fontSize:13}}>იტვირთება...</div>}
          {!recentLoading && !recent.length && <div style={{fontSize:13, opacity:.7}}>ჯერ არ გაგიგზავნია შეკვეთა.</div>}
          <ul style={{listStyle:'none', padding:0, margin:0, display:'flex', flexDirection:'column', gap:6}}>
            {recent.map(r => (
              <li key={r.id} style={{border:'1px solid #e5e7eb', padding:'10px 12px', borderRadius:6, background:'#fafafa'}}>
                <div style={{display:'flex', justifyContent:'space-between', gap:12, flexWrap:'wrap'}}>
                  <div style={{fontWeight:500}}>{r.payload.recipientName || r.payload.customerName || '—'}</div>
                  <span style={{fontSize:12, opacity:.7}}>{new Date(r.created_at).toLocaleString()}</span>
                </div>
                <div style={{marginTop:4, display:'flex', gap:10, alignItems:'center', flexWrap:'wrap'}}>
                  <StatusBadge status={r.status} />
                  {r.payload.address && <span style={{fontSize:12}}>{r.payload.address}</span>}
                  {typeof r.payload.amountToCollect === 'number' && <span style={{fontSize:12}}>₾{r.payload.amountToCollect}</span>}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="stack" style={{gap:4}}>
      <span style={{fontSize:13, fontWeight:500}}>{label}</span>
      {children}
    </label>
  );
}
// Removed unused Small component after field redesign

const input: React.CSSProperties = { width:'100%', padding:'10px 12px', border:'1px solid #ccc', borderRadius:6, fontSize:14 };
const btn: React.CSSProperties = { padding:'12px 18px', background:'#111', color:'#fff', border:'none', borderRadius:6, fontSize:15, marginTop:'0.5rem' };

function StatusBadge({ status }: { status:string }) {
  const color = status === 'new' ? '#1d4ed8' : status==='processing' ? '#b45309' : status==='delivered' ? '#15803d' : '#991b1b';
  return <span style={{background:color, color:'#fff', padding:'2px 8px', borderRadius:12, fontSize:11, textTransform:'uppercase', letterSpacing:'.5px'}}>{status}</span>;
}
