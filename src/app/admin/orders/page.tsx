"use client";
import { useEffect, useState, useRef } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import { useRouter } from 'next/navigation';
import { ORDER_STATUSES, OrderPayload } from '../../../types/order';

interface OrdersChangePayload { eventType: string; new: Partial<OrderRow> | null; old: Partial<OrderRow> | null; }
import styles from './AdminOrders.module.css';
import { OrderListItem } from './OrderListItem';

interface OrderRow { id: string; created_at: string; user_id: string; payload: OrderPayload; status: string; }

// Removed unused th/td style constants

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);          // initial auth/profile load
  const [fetching, setFetching] = useState(false);        // data fetch indicator
  const [error, setError] = useState<string|null>(null);
  // could track updating id for spinner (currently unused)
  // const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [userIdFilter, setUserIdFilter] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const [total, setTotal] = useState<number | null>(null);
  const authReadyRef = useRef(false);
  const router = useRouter();

  // Initial auth + role check
  useEffect(() => {
    (async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      if (!user) { router.replace('/'); return; }
      const { data: prof } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
      if (prof?.role !== 'admin') { router.replace('/'); return; }
      authReadyRef.current = true;
      setLoading(false);
    })();
  }, [router]);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  // Fetch orders with filters / pagination
  const fetchOrders = async () => {
    if (!authReadyRef.current) return;
    setFetching(true); setError(null);
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    let query = supabase
      .from('orders')
      .select('id, created_at, user_id, payload, status', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(from, to);
    if (statusFilter !== 'all') query = query.eq('status', statusFilter);
    if (debouncedSearch) {
  // try match on recipientName (fallback customerName) OR phone
      const term = debouncedSearch.replace(/[%_]/g, '');
  query = query.or(`payload->>recipientName.ilike.%${term}%,payload->>customerName.ilike.%${term}%,payload->>phone.ilike.%${term}%`);
    }
    if (userIdFilter) query = query.eq('user_id', userIdFilter.trim());
    if (dateFrom) query = query.gte('created_at', dateFrom + 'T00:00:00.000Z');
    if (dateTo) query = query.lte('created_at', dateTo + 'T23:59:59.999Z');
    const { data, error, count } = await query;
    if (error) setError(error.message); else { setOrders(data || []); setTotal(count ?? null); }
    setFetching(false);
  };

  // Refetch when filters change / page / debounced search
  useEffect(() => {
    if (loading) return;
    fetchOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, debouncedSearch, dateFrom, dateTo, userIdFilter, page, loading]);

  // Reset page when core filters change
  useEffect(() => { setPage(1); }, [statusFilter, debouncedSearch, dateFrom, dateTo, userIdFilter]);

  // Realtime subscription (insert/update) after initial load
  useEffect(() => {
    if (loading) return; // wait initial auth
    const channel = supabase
      .channel('orders-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload: OrdersChangePayload) => {
        const raw = (payload.new || payload.old);
        if (!raw || !raw.id) return;
        const row = {
          id: String(raw.id),
          created_at: String(raw.created_at),
          user_id: String(raw.user_id),
          payload: (raw.payload || {}) as OrderPayload,
          status: String(raw.status || raw.payload?.status || 'new')
        };
        // Determine if row passes current filters; if not, remove from list (if present)
        const passes = (() => {
          if (statusFilter !== 'all' && row.status !== statusFilter) return false;
          if (debouncedSearch) {
            const term = debouncedSearch.toLowerCase();
            const cn = (row.payload?.recipientName || row.payload?.customerName || '').toLowerCase();
            const ph = (row.payload?.phone || '').toLowerCase();
            if (!cn.includes(term) && !ph.includes(term)) return false;
          }
          if (userIdFilter && row.user_id !== userIdFilter.trim()) return false;
          if (dateFrom && row.created_at < dateFrom) return false;
          if (dateTo && row.created_at > dateTo + 'T23:59:59.999Z') return false;
          return true;
        })();
        setOrders(prev => {
          if (payload.eventType === 'DELETE') return prev.filter(o => o.id !== row.id);
          const normalized: OrderRow = { id: row.id, created_at: row.created_at, user_id: row.user_id, payload: row.payload, status: row.status };
          const exists = prev.find(o => o.id === row.id);
            if (!passes) {
              if (exists) return prev.filter(o => o.id !== row.id);
              return prev;
            }
          if (exists) return prev.map(o => o.id === row.id ? normalized : o);
          // insert only if fits current page (simple strategy: prepend; could refetch if beyond page window)
          return [normalized, ...prev].slice(0, pageSize);
        });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [loading, statusFilter, debouncedSearch, userIdFilter, dateFrom, dateTo]);

  const updateStatus = async (row: OrderRow, newStatus: string) => {
    if (row.status === newStatus) return;
  // optionally track updating id
    // keep payload.status in sync (optional redundancy)
    const newPayload = { ...(row.payload||{}), status: newStatus };
    // optimistic update
    setOrders(prev => prev.map(o => o.id === row.id ? { ...o, status: newStatus, payload: newPayload } : o));
    const { error } = await supabase.from('orders').update({ status: newStatus, payload: newPayload }).eq('id', row.id);
    if (error) {
      // revert on failure
      setOrders(prev => prev.map(o => o.id === row.id ? { ...o, status: row.status, payload: row.payload } : o));
      console.error(error.message);
      alert('ვერ განახლდა სტატუსი: '+error.message);
    }
  // updating id cleared (unused)
  };

  if (loading) return <main><div className="container">იტვირთება...</div></main>;
  if (error) return <main><div className="container">შეცდომა: {error}</div></main>;

  return (
    <main>
      <div className="container card fade-in ${styles.wrap}" style={{background:'transparent', border:'none', boxShadow:'none', padding:0}}>
        <h1 className={styles.title}>შეკვეთები</h1>
        <Filters
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          search={search}
          setSearch={setSearch}
          dateFrom={dateFrom}
          dateTo={dateTo}
          setDateFrom={setDateFrom}
          setDateTo={setDateTo}
          userIdFilter={userIdFilter}
          setUserIdFilter={setUserIdFilter}
          fetching={fetching}
          total={total}
          page={page}
          pageSize={pageSize}
          setPage={setPage}
        />
        <div className={styles.list}>
          {orders.map(o => (
            <OrderListItem key={o.id} order={o} onStatusChange={(id, st)=> updateStatus(o, st)} />
          ))}
          {!orders.length && !fetching && <div className={styles.empty}>ცარიელია</div>}
        </div>
        <PaginationBar
          total={total}
          page={page}
          pageSize={pageSize}
          setPage={setPage}
          fetching={fetching}
        />
      </div>
    </main>
  );
}

// (Deprecated) badge component & color map removed as not used after redesign

// --- UI Subcomponents ---
function Filters(props: {
  statusFilter: string; setStatusFilter: (v:string)=>void;
  search: string; setSearch: (v:string)=>void;
  dateFrom: string; dateTo: string; setDateFrom:(v:string)=>void; setDateTo:(v:string)=>void;
  userIdFilter: string; setUserIdFilter:(v:string)=>void;
  fetching: boolean; total: number | null; page:number; pageSize:number; setPage:(p:number)=>void;
}) {
  const { statusFilter, setStatusFilter, search, setSearch, dateFrom, dateTo, setDateFrom, setDateTo, userIdFilter, setUserIdFilter, fetching, total, page, pageSize } = props;
  const totalPages = total ? Math.max(1, Math.ceil(total / pageSize)) : 1;
  return (
    <div className={styles.filters}>
      <div className={styles.filterCol}>
        <label className="text-dim" style={{fontSize:11, textTransform:'uppercase', letterSpacing:'.5px'}}>სტატუსი</label>
        <select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}>
          <option value="all">ყველა</option>
          {ORDER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <div className={styles.filterCol}>
        <label className="text-dim" style={{fontSize:11, textTransform:'uppercase', letterSpacing:'.5px'}}>ძებნა (სახელი/ტელ)</label>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="მაგ: nika" />
      </div>
      <div className={styles.filterCol}>
        <label className="text-dim" style={{fontSize:11, textTransform:'uppercase', letterSpacing:'.5px'}}>თარიღი (დან)</label>
        <input type="date" value={dateFrom} onChange={e=>setDateFrom(e.target.value)} />
      </div>
      <div className={styles.filterCol}>
        <label className="text-dim" style={{fontSize:11, textTransform:'uppercase', letterSpacing:'.5px'}}>თარიღი (მდე)</label>
        <input type="date" value={dateTo} onChange={e=>setDateTo(e.target.value)} />
      </div>
      <div className={styles.filterCol}>
        <label className="text-dim" style={{fontSize:11, textTransform:'uppercase', letterSpacing:'.5px'}}>User ID</label>
        <input value={userIdFilter} onChange={e=>setUserIdFilter(e.target.value)} placeholder="uuid" />
      </div>
      <div className={styles.metric}>
        {fetching ? 'იტვირთება...' : total !== null ? `ჯამი: ${total}` : ''}
        {total && totalPages > 1 && <span style={{marginLeft:8}}>გვერდი {page}/{totalPages}</span>}
      </div>
      <button type="button" disabled={fetching} onClick={()=>{ setStatusFilter('all'); setSearch(''); setDateFrom(''); setDateTo(''); setUserIdFilter(''); }} className={styles.resetBtn}>Reset</button>
    </div>
  );
}

function PaginationBar({ total, page, pageSize, setPage, fetching }: { total: number | null; page:number; pageSize:number; setPage:(n:number)=>void; fetching:boolean }) {
  if (!total || total <= pageSize) return null;
  const totalPages = Math.ceil(total / pageSize);
  const prev = () => setPage(Math.max(1, page - 1));
  const next = () => setPage(Math.min(totalPages, page + 1));
  return (
    <div className={styles.pagination}>
      <button onClick={prev} disabled={page===1 || fetching} className={styles.pagerBtn}>{'<'}</button>
      <span style={{fontSize:12}}>გვერდი {page} / {totalPages}</span>
      <button onClick={next} disabled={page===totalPages || fetching} className={styles.pagerBtn}>{'>'}</button>
    </div>
  );
}

// Removed legacy style placeholders
