// Order payload structure (JSON only)
// საჭირო ველები შეკვეთის თითოეული ჩანაწერისთვის.
export interface OrderPayload {
  // ახალი ველები (საჭირო მოთხოვნის მიხედვით)
  company?: string;          // კომპანია (გამგზავნი ან მიმწოდებელი)
  recipientName: string;     // მიმღების სახელი / გვარი
  address: string;           // მისამართი
  city?: string;             // ქალაქი
  phone: string;             // ტელეფონი
  amountToCollect?: number;  // ასაღები თანხა (COD)
  comment?: string;          // კომენტარი

  // სტატუსის დუბლირება payload-ში (განახლდება ადმინის მოქმედებაზე)
  status?: string;

  // ძველი/დეპრეცირებული ველები (შევინარჩუნოთ უკუ თავსებადობისთვის)
  /** @deprecated გამოიყენეთ recipientName */
  customerName?: string;
  /** @deprecated გამოიყენეთ comment */
  note?: string;
  /** @deprecated გამოიყენეთ amountToCollect */
  price?: number;
  region?: string;           // შესაძლოა ისევ დაგვჭირდეს
  quantity?: number;         // თუ საჭიროა რაოდენობა
  weightKg?: number;         // წონა (კგ)
  tags?: string[];
  extra?: Record<string, unknown>;
}

export interface OrderRecord {
  id: string;                // uuid (DB)
  user_id: string;           // დამკვეთის auth.users.id
  created_at: string;        // ISO თარიღი
  payload: OrderPayload;     // ზემოაღნიშნული JSON
  status: string;            // დუბლიკატი სწრაფი ფილტრისთვის (denormalized)
}

// რეკომენდებული საწყისი სტატუსები
export const ORDER_STATUSES = ["new", "processing", "delivered", "canceled"] as const;
export type OrderStatus = typeof ORDER_STATUSES[number];
