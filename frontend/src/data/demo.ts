import type { Expense, Group, Settlement } from "../types";

// Same data the backend seed_demo command creates. Used as a fallback when
// the API is not running, so the pages still show something real.
export const demoGroups: Group[] = [
  {
    id: 1,
    name: "Murree Trip",
    description: "Weekend trip to Murree with friends",
    base_currency: "PKR",
    members: [
      { id: 1, display_name: "Usman", email: "" },
      { id: 2, display_name: "Ahmed", email: "" },
      { id: 3, display_name: "Bilal", email: "" },
      { id: 4, display_name: "Sara", email: "" },
    ],
    member_count: 4,
    total_spent: "53220.00",
    balances: [
      { member: 1, member_name: "Usman", balance: "12095.00" },
      { member: 2, member_name: "Ahmed", balance: "-2805.00" },
      { member: 3, member_name: "Bilal", balance: "-2185.00" },
      { member: 4, member_name: "Sara", balance: "-7105.00" },
    ],
  },
  {
    id: 2,
    name: "Flat 5B",
    description: "Shared flat bills and groceries",
    base_currency: "PKR",
    members: [
      { id: 5, display_name: "Usman", email: "" },
      { id: 6, display_name: "Ahmed", email: "" },
      { id: 7, display_name: "Hina", email: "" },
    ],
    member_count: 3,
    total_spent: "65800.00",
    balances: [
      { member: 5, member_name: "Usman", balance: "26566.67" },
      { member: 6, member_name: "Ahmed", balance: "-12433.33" },
      { member: 7, member_name: "Hina", balance: "-14133.34" },
    ],
  },
  {
    id: 3,
    name: "Office Lunch",
    description: "Team lunch orders",
    base_currency: "PKR",
    members: [
      { id: 8, display_name: "Usman", email: "" },
      { id: 9, display_name: "Ahmed", email: "" },
      { id: 10, display_name: "Bilal", email: "" },
      { id: 11, display_name: "Hina", email: "" },
    ],
    member_count: 4,
    total_spent: "12600.00",
    balances: [
      { member: 8, member_name: "Usman", balance: "3450.00" },
      { member: 9, member_name: "Ahmed", balance: "-3150.00" },
      { member: 10, member_name: "Bilal", balance: "-1050.00" },
      { member: 11, member_name: "Hina", balance: "750.00" },
    ],
  },
];

export const demoExpenses: Expense[] = [
  { id: 12, group: 3, group_name: "Office Lunch", paid_by_name: "Usman", title: "Pizza Friday", category: "food", amount: "6600.00", currency: "PKR", converted_amount: "6600.00", base_currency: "PKR", date: "2026-12-12" },
  { id: 11, group: 3, group_name: "Office Lunch", paid_by_name: "Hina", title: "Biryani for the team", category: "food", amount: "4800.00", currency: "PKR", converted_amount: "4800.00", base_currency: "PKR", date: "2026-12-11" },
  { id: 10, group: 3, group_name: "Office Lunch", paid_by_name: "Bilal", title: "Cold drinks and raita", category: "food", amount: "1200.00", currency: "PKR", converted_amount: "1200.00", base_currency: "PKR", date: "2026-12-11" },
  { id: 8, group: 2, group_name: "Flat 5B", paid_by_name: "Usman", title: "Internet bill", category: "home", amount: "3500.00", currency: "PKR", converted_amount: "3500.00", base_currency: "PKR", date: "2026-12-11" },
  { id: 9, group: 2, group_name: "Flat 5B", paid_by_name: "Ahmed", title: "Weekly groceries", category: "food", amount: "9500.00", currency: "PKR", converted_amount: "9500.00", base_currency: "PKR", date: "2026-12-10" },
  { id: 5, group: 1, group_name: "Murree Trip", paid_by_name: "Usman", title: "Breakfast and chai", category: "food", amount: "3400.00", currency: "PKR", converted_amount: "3400.00", base_currency: "PKR", date: "2026-12-09" },
  { id: 4, group: 1, group_name: "Murree Trip", paid_by_name: "Bilal", title: "Chairlift tickets", category: "travel", amount: "40.00", currency: "USD", converted_amount: "11120.00", base_currency: "PKR", date: "2026-12-09" },
  { id: 3, group: 1, group_name: "Murree Trip", paid_by_name: "Sara", title: "Dinner at Mall Road", category: "food", amount: "6200.00", currency: "PKR", converted_amount: "6200.00", base_currency: "PKR", date: "2026-12-08" },
  { id: 2, group: 1, group_name: "Murree Trip", paid_by_name: "Ahmed", title: "Petrol for the drive", category: "travel", amount: "8500.00", currency: "PKR", converted_amount: "8500.00", base_currency: "PKR", date: "2026-12-08" },
  { id: 1, group: 1, group_name: "Murree Trip", paid_by_name: "Usman", title: "Hotel booking", category: "stay", amount: "24000.00", currency: "PKR", converted_amount: "24000.00", base_currency: "PKR", date: "2026-12-07" },
  { id: 7, group: 2, group_name: "Flat 5B", paid_by_name: "Hina", title: "Electricity bill", category: "home", amount: "7800.00", currency: "PKR", converted_amount: "7800.00", base_currency: "PKR", date: "2026-12-05" },
  { id: 6, group: 2, group_name: "Flat 5B", paid_by_name: "Usman", title: "Monthly rent", category: "home", amount: "45000.00", currency: "PKR", converted_amount: "45000.00", base_currency: "PKR", date: "2026-12-03" },
];

export const demoSettlements: Settlement[] = [
  {
    id: 1,
    group: 1,
    group_name: "Murree Trip",
    base_currency: "PKR",
    from_member_name: "Ahmed",
    to_member_name: "Usman",
    amount: "2000.00",
    currency: "PKR",
    converted_amount: "2000.00",
    note: "Part of hotel share",
    created_at: "2026-12-10T10:00:00Z",
  },
  {
    id: 2,
    group: 3,
    group_name: "Office Lunch",
    base_currency: "PKR",
    from_member_name: "Bilal",
    to_member_name: "Hina",
    amount: "900.00",
    currency: "PKR",
    converted_amount: "900.00",
    note: "Lunch share",
    created_at: "2026-12-11T15:00:00Z",
  },
];
