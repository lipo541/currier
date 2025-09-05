"use client";
// NOTE: ეს კომპონენტი მხოლოდ დროებითი დათვალიერებისთვისაა.
// რეალურ პროექტში ვიზუალური დიზაინი ჩანაცვლდება თქვენი სტილით.
import React from 'react';

export type OrderRow = {
  id: string;
  customer_name: string; // კლიენტის სახელი
  phone: string;         // ტელეფონი
  address: string;       // მისამართი
  weight?: number;       // წონა (თუ გჭირდება)
  quantity?: number;     // რაოდენობა
  price?: number;        // ფასი
  note?: string;         // შენიშვნა
  status?: string;       // სტატუსი
  created_at: string;    // თარიღი
};

interface OrdersTableProps {
  data: OrderRow[];
  loading?: boolean;
}

export const OrdersTable: React.FC<OrdersTableProps> = ({ data, loading }) => {
  if (loading) return <div>იტვირთება...</div>;
  if (!data.length) return <div>ჩანაწერი არ არის</div>;
  return (
    <div style={{overflowX:'auto'}}>
      <table style={{borderCollapse:'collapse', width:'100%', fontSize:14}}>
        <thead>
          <tr style={{background:'#f2f2f2'}}>
            <th style={th}>#</th>
            <th style={th}>დრო</th>
            <th style={th}>კლიენტი</th>
            <th style={th}>ტელეფონი</th>
            <th style={th}>მისამართი</th>
            <th style={th}>წონა</th>
            <th style={th}>რაოდ.</th>
            <th style={th}>ფასი</th>
            <th style={th}>შენიშვნა</th>
            <th style={th}>სტატუსი</th>
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={row.id} style={{background: i % 2 ? '#fafafa' : 'white'}}>
              <td style={td}>{i+1}</td>
              <td style={td}>{new Date(row.created_at).toLocaleString('ka-GE')}</td>
              <td style={td}>{row.customer_name}</td>
              <td style={td}>{row.phone}</td>
              <td style={td}>{row.address}</td>
              <td style={td}>{row.weight ?? ''}</td>
              <td style={td}>{row.quantity ?? ''}</td>
              <td style={td}>{row.price ?? ''}</td>
              <td style={td}>{row.note ?? ''}</td>
              <td style={td}>{row.status ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const th: React.CSSProperties = { border:'1px solid #ddd', padding:'4px 6px', textAlign:'left', whiteSpace:'nowrap' };
const td: React.CSSProperties = { border:'1px solid #eee', padding:'4px 6px', verticalAlign:'top', whiteSpace:'nowrap' };
