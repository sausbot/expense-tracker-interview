// Test data constants for E2E tests

export const NEW_EXPENSE = {
  amount: "42.50",
  description: "Test lunch expense",
  date: "2025-06-15",
  displayDate: "Jun 15, 2025",
  displayAmount: "$42.50",
  category: "Food",
};

export const EDIT_EXPENSE = {
  amount: "25.00",
  description: "Expense to edit",
  date: "2025-06-10",
  displayDate: "Jun 10, 2025",
  category: "Food",
  updated: {
    description: "Updated expense name",
    amount: "30.00",
    displayAmount: "$30.00",
  },
};

export const DELETE_EXPENSE = {
  amount: "15.00",
  description: "Expense to delete",
  date: "2025-06-20",
};

export const KEEP_EXPENSE = {
  amount: "10.00",
  description: "Keep this expense",
  date: "2025-06-25",
};

export const FILTER_EXPENSES = {
  groceryExpense: { amount: "100.00", description: "Searchable grocery run", date: "2026-03-05" },
  coffeeExpense: { amount: "50.00", description: "Coffee meeting", date: "2026-03-10" },
  oldExpense:   { amount: "200.00", description: "Old purchase", date: "2025-01-15" },
};

// Derived stats for dashboard tests (grocery + coffee, both in current month)
const groceryAmount = parseFloat(FILTER_EXPENSES.groceryExpense.amount);
const coffeeAmount = parseFloat(FILTER_EXPENSES.coffeeExpense.amount);

export const DASHBOARD_STATS = {
  totalCount: "2",
  monthlySpending: `$${(groceryAmount + coffeeAmount).toFixed(2)}`,
  avgExpense: `$${((groceryAmount + coffeeAmount) / 2).toFixed(2)}`,
};
