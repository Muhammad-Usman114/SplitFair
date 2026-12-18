export interface MemberBalance {
  member: number;
  member_name: string;
  balance: string;
}

export interface GroupMember {
  id: number;
  display_name: string;
  email: string;
}

export interface Group {
  id: number;
  name: string;
  description: string;
  base_currency: string;
  members: GroupMember[];
  member_count: number;
  total_spent: string;
  balances: MemberBalance[];
}

export interface ExpenseSplit {
  id: number;
  member: number;
  member_name: string;
  share_amount: string;
}

export interface Expense {
  id: number;
  group: number;
  group_name: string;
  paid_by?: number;
  paid_by_name: string;
  title: string;
  category: string;
  amount: string;
  currency: string;
  converted_amount: string;
  base_currency: string;
  date: string;
  note?: string;
  created_at?: string;
  splits?: ExpenseSplit[];
}

export interface Settlement {
  id: number;
  group: number;
  group_name?: string;
  from_member?: number;
  from_member_name: string;
  to_member?: number;
  to_member_name: string;
  amount: string;
  currency: string;
  converted_amount: string;
  base_currency?: string;
  note: string;
  created_at: string;
}
