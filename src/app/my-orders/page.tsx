"use client";
import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { OrderPayload } from '../../types/order';

interface OrdersChangePayload { eventType: string; new: (Partial<UserOrder> & { user_id?: string }) | null; old: (Partial<UserOrder> & { user_id?: string }) | null; }

interface UserOrder { id:string; created_at:string; status:string; payload: OrderPayload; }

export default function MyOrdersPage() {
  const [orders, setOrders] = useState<UserOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string|null>(null);
  const [editingId, setEditingId] = useState<string|null>(null);
  const [form, setForm] = useState<Partial<OrderPayload>>({});
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  const load = useCallback(async (uid?: string) => {
    const target = uid || userId;
    if (!target) return;
    const { data, error } = await supabase
      .from('orders')
      .select('id, created_at, status, payload')
      .eq('user_id', target)
      .order('created_at', { ascending:false })
      .limit(200);
    if (error) setError(error.message); else setOrders(data||[]);
  }, [userId]);

  // Auth & initial fetch
  useEffect(() => {
    (async () => {
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) { window.location.href = '/'; return; }
      setUserId(sess.session.user.id);
      await load(sess.session.user.id);
      setLoading(false);
    })();
  }, [load]);

  // Realtime updates (own orders only)
  useEffect(() => {
    if (loading) return;
    const channel = supabase.channel('user-orders')
      .on('postgres_changes', { event:'*', schema:'public', table:'orders' }, (payload: OrdersChangePayload) => {
        const row = payload.new || payload.old;
        if (!row?.id) return;
  const rowUser = (row && 'user_id' in row) ? (row as { user_id?: string }).user_id : undefined;
  if (userId && rowUser && rowUser !== userId) return; // ignore other users' events
        setOrders(prev => {
          if (payload.eventType === 'DELETE') return prev.filter(o => o.id !== row.id);
          const normalized: UserOrder = { id: String(row.id), created_at: String(row.created_at), status: String(row.status), payload: (row.payload || {}) as OrderPayload };
          const idx = prev.findIndex(o => o.id === row.id);
            if (idx >= 0) {
              const clone = [...prev]; clone[idx] = normalized; return clone;
            }
          return [normalized, ...prev];
        });
      }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [loading, userId]);


  const startEdit = (o:UserOrder) => { setEditingId(o.id); setForm(o.payload || {}); };
  const cancelEdit = () => { setEditingId(null); setForm({}); };
  const updateField = (k: keyof OrderPayload, v: unknown) => setForm(f => ({ ...f, [k]: v as OrderPayload[keyof OrderPayload] }));

  const save = async () => {
    if (!editingId) return;
    setSaving(true);
  const { error } = await supabase.from('orders').update({ payload: form as OrderPayload }).eq('id', editingId);
    setSaving(false);
    if (error) { alert(error.message); return; }
    setEditingId(null); setForm({});
  };

  const cancelOrder = async (id:string) => {
    if (!confirm('გადასვლა გაუქმებაზე?')) return;
  const { error } = await supabase.from('orders').update({ status:'canceled' }).eq('id', id);
    if (error) alert(error.message);
  };

  if (loading) return <main><div className="container">იტვირთება...</div></main>;
  return (
    <main>
      <div className="container" style={{maxWidth:1000}}>
        {error && <div style={{color:'red', marginBottom:12, fontSize:13}}>შეცდომა: {error}</div>}
        <h1 style={{marginBottom:'1rem'}}>ჩემი შეკვეთები</h1>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>დრო</th><th>მიმღები</th><th>სტატუსი</th><th></th>
              </tr>
            </thead>
            <tbody>
              {orders.map(o => (
                <OrderRow
                  key={o.id}
                  order={o}
                  isEditing={editingId===o.id}
                  form={form}
                  updateField={updateField}
                  startEdit={startEdit}
                  cancelEdit={cancelEdit}
                  save={save}
                  saving={saving}
                  cancelOrder={cancelOrder}
                  editingId={editingId}
                />
              ))}
              {!orders.length && <tr><td colSpan={4} style={{textAlign:'center', fontStyle:'italic'}}>შეკვეთები არ არის</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}

function Status({ status }: { status:string }) {
  const cls = 'badge ' + (status==='new' ? 'blue' : status==='processing' ? 'amber' : status==='delivered' ? 'green':'red');
  return <span className={cls}>{status}</span>;
}

function OrderRow({ order, isEditing, form, updateField, startEdit, cancelEdit, save, saving, cancelOrder, editingId }: {
  order:UserOrder;
  isEditing:boolean;
  form:Partial<OrderPayload>;
  updateField:(k:keyof OrderPayload,v:unknown)=>void;
  startEdit:(o:UserOrder)=>void;
  cancelEdit:()=>void;
  save:()=>void;
  saving:boolean;
  cancelOrder:(id:string)=>void;
  editingId:string|null;
}) {
  const [open, setOpen] = useState(false);
  const editable = order.status!=='canceled' && order.status!=='delivered';
  const toggle = () => setOpen(o=>!o);
  return (
    <>
      <tr className={isEditing? 'row-editing':''}>
        <td data-label="დრო">{new Date(order.created_at).toLocaleString()}</td>
        <td data-label="მიმღები">{order.payload?.recipientName || order.payload?.customerName}</td>
        <td data-label="სტატუსი"><Status status={order.status} /></td>
        <td data-label="ქმედებები" style={{whiteSpace:'nowrap'}}>
          {isEditing ? (
            <div style={{display:'flex', gap:4}}>
              <button className="btn primary small" disabled={saving} onClick={save}>{saving? '...' : 'შენახვა'}</button>
              <button className="btn small" onClick={cancelEdit}>გაუქმება</button>
              <button className="btn small" onClick={toggle}>{open? 'დახურვა':'დეტალები'}</button>
            </div>
          ) : (
            <div style={{display:'flex', gap:4}}>
              <button className="btn small" disabled={order.status==='canceled' || order.status==='delivered'} onClick={()=>startEdit(order)}>რედაქტირება</button>
              <button className="btn danger small" disabled={order.status==='canceled' || order.status==='delivered'} onClick={()=>cancelOrder(order.id)}>შეჩერება</button>
              <button className="btn small" onClick={toggle}>{open? 'დახურვა':'დეტალები'}</button>
            </div>
          )}
        </td>
      </tr>
      {open && (
        <tr className="expand-row">
          <td colSpan={4} style={{background:'#fff', padding:0}}>
            <div style={{padding:'1rem', borderTop:'1px solid var(--color-border)', display:'grid', gap:'1rem', gridTemplateColumns:'repeat(auto-fill,minmax(180px,1fr))'}}>
              {renderField('კომპანია','company')}
              {renderField('მიმღების სახელი','recipientName')}
              {renderField('ტელეფონის ნომერი','phone')}
              {renderField('მისამართი','address', true)}
              {renderField('ქალაქი','city')}
              {renderField('ასაღები თანხა','amountToCollect', false, 'number')}
              {renderField('კომენტარი','comment', true, 'textarea')}
              <div style={{gridColumn:'1/-1'}}>
                <div style={{fontSize:11, opacity:.7}}>RAW JSON</div>
                <pre style={{background:'#f1f5f9', padding:12, marginTop:4, fontSize:11, border:'1px solid var(--color-border)', borderRadius:6, overflowX:'auto'}}>{JSON.stringify(order.payload,null,2)}</pre>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );

  function renderField(label:string, key:keyof OrderPayload, wide?:boolean, type?:string) {
    const rawVal = isEditing ? form[key] : order.payload?.[key];
    const val = (typeof rawVal === 'string' || typeof rawVal === 'number') ? rawVal : (rawVal ?? '');
    const handleChange = (e: React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>) => {
      const raw = e.target.value;
      const parsed = type==='number' ? (raw ? Number(raw) : undefined) : raw;
      updateField(key, parsed);
    };
    const common = { disabled: !isEditing || !editable, value: val as string | number, onChange: handleChange } as const;
    return (
      <label key={key} style={{display:'flex', flexDirection:'column', gap:4, gridColumn: wide? '1/-1': undefined}}>
        <span style={{fontSize:11, textTransform:'uppercase', letterSpacing:'.5px'}}>{label}</span>
        {type==='textarea' ? <textarea rows={3} {...common} /> : <input type={type||'text'} {...common} />}
      </label>
    );
  }
}