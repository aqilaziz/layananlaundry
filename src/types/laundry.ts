export type OrderStatus = "pending" | "processing" | "ready" | "completed" | "cancelled";

export type PaymentStatus = "unpaid" | "partial" | "paid";

export interface Customer {
  id: string;
  name: string;
  code?: string | null;
  phone?: string | null;
  address?: string | null;
  created_at: string;
}

export interface Service {
  id: string;
  name: string;
  description?: string | null;
  unit: string;
  price_per_unit: number;
  is_active: boolean;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id: string | null;
  status: OrderStatus;
  payment_status: PaymentStatus;
  total_amount: number;
  discount: number;
  net_amount: number;
  notes?: string | null;
  received_at: string;
  due_at?: string | null;
  completed_at?: string | null;
  created_by?: string | null;
  created_at: string;
}

export interface OrderWithCustomer extends Order {
  customers: Customer | null;
}

export interface OrderItem {
  id: string;
  order_id: string;
  service_id: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  created_at: string;
  services?: Service | null;
}

export interface StoreSettings {
  id: number;
  store_name: string;
  store_address: string;
  store_phone: string;
  logo_url?: string | null;
}

export interface Payment {
  id: number;
  order_id: string;
  amount: number;
  payment_date: string;
  payment_method: string;
  notes?: string | null;
  created_at?: string;
}

