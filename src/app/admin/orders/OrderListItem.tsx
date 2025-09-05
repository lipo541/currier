"use client";
import { useState } from 'react';
import styles from './AdminOrders.module.css';
import { ORDER_STATUSES, OrderPayload } from '../../../types/order';

export interface CompactOrder {
  id: string;
  created_at: string;
  payload: OrderPayload;
  status: string;
  user_id: string;
}

interface Props {
  order: CompactOrder;
  onStatusChange?: (id: string, newStatus: string) => void;
}

export function OrderListItem({ order, onStatusChange }: Props) {
  const [open, setOpen] = useState(false);
  const toggle = () => setOpen(o=>!o);
  const customer = order.payload?.recipientName || order.payload?.customerName || '—';
  const created = new Date(order.created_at).toLocaleString();
  return (
    <div className={styles.cardRow + ' fade-in'}>
      <button className={styles.rowMain} onClick={toggle} aria-expanded={open}>
        <div className={styles.rowTitle}>{customer}</div>
        <div className={styles.rowMeta}>{created}</div>
        <div className={styles.rowStatus}>{order.status}</div>
      </button>
      {open && (
        <div className={styles.rowDetails}>
          <div className={styles.detailGrid}>
            <Field label="ID" value={order.id} copy />
            <Field label="სტატუსი" value={order.status} />
            <Field label="მომხმარებელი" value={order.user_id} copy />
            <Field label="კომპანია" value={order.payload?.company} />
            <Field label="მიმღები" value={order.payload?.recipientName || order.payload?.customerName} />
            <Field label="ტელეფონი" value={order.payload?.phone} />
            <Field label="მისამართი" value={order.payload?.address} wide />
            <Field label="ქალაქი" value={order.payload?.city} />
            <Field label="ასაღები თანხა" value={order.payload?.amountToCollect} />
            <Field label="კომენტარი" value={order.payload?.comment || order.payload?.note} wide />
          </div>
          {onStatusChange && (
            <div className={styles.statusActions}>
              {ORDER_STATUSES.map(s => (
                <button key={s} className={"btn small" + (s===order.status? ' primary':'')} onClick={()=> onStatusChange(order.id, s)}>{s}</button>
              ))}
            </div>
          )}
          <pre className={styles.jsonRaw}>{JSON.stringify(order.payload, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}

function Field({ label, value, copy, wide }: { label: string; value: unknown; copy?: boolean; wide?: boolean }) {
  if (value === undefined || value === null || value === '') return null;
  const val = String(value);
  const doCopy = (e: React.MouseEvent) => { e.stopPropagation(); navigator.clipboard.writeText(val); };
  return (
    <div className={styles.field + (wide? ' '+styles.fieldWide:'')}>
      <span className={styles.fieldLabel}>{label}</span>
      <span className={styles.fieldValue}>{val}</span>
      {copy && <button className={styles.copyBtn} onClick={doCopy} title="კოპირება">⧉</button>}
    </div>
  );
}