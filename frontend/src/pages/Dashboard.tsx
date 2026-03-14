import { useState } from 'react';
import { useExpenses, useMonthlyTotal, useDeleteExpense, useUpdateExpense } from '../hooks/useExpenses';
import { ExpenseList } from '../components/ExpenseList';
import { Confirm } from '../components/Confirm';
import { ExpenseForm } from '../components/ExpenseForm';
import { Modal } from '../components/Modal';
import { DollarSign, TrendingUp, TrendingDown, Receipt } from 'lucide-react';

export function Dashboard() {
  const { data: expenses, isLoading: expensesLoading } = useExpenses();
  const { data: monthlyTotal, isLoading: totalLoading } = useMonthlyTotal();

  const now = new Date();
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const { data: lastMonthTotal, isLoading: lastMonthLoading } = useMonthlyTotal(
    lastMonth.getFullYear(),
    lastMonth.getMonth() + 1
  );

  const recentExpenses = expenses?.slice(0, 5) || [];
  const deleteExpense = useDeleteExpense();
  const updateExpense = useUpdateExpense();
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<any | null>(null);
  const totalExpenses = expenses?.length || 0;

  const monthName = new Date().toLocaleDateString('en-US', { month: 'long' });

  const currentTotal = monthlyTotal?.total || 0;
  const previousTotal = lastMonthTotal?.total || 0;
  const difference = currentTotal - previousTotal;
  const percentChange = previousTotal > 0 ? (difference / previousTotal) * 100 : 0;

  return (
    <div className="space-y-6">
      <h1 data-testid="dashboard-heading" className="text-2xl font-bold text-gray-900">Dashboard</h1>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <DollarSign className="h-6 w-6 text-gray-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt data-testid="monthly-spending-label" className="text-sm font-medium text-gray-500 truncate">
                    {monthName} Spending
                  </dt>
                  <dd data-testid="monthly-spending-value" className="text-lg font-semibold text-gray-900">
                    {totalLoading ? '...' : `$${monthlyTotal?.total.toFixed(2) || '0.00'}`}
                  </dd>
                  {!totalLoading && !lastMonthLoading && previousTotal > 0 && (
                    <dd className={`flex items-center text-sm ${difference >= 0 ? 'text-red-600' : 'text-green-600'}`}>
                      {difference >= 0 ? (
                        <TrendingUp className="h-4 w-4 mr-1" />
                      ) : (
                        <TrendingDown className="h-4 w-4 mr-1" />
                      )}
                      {Math.abs(percentChange).toFixed(1)}% vs last month
                    </dd>
                  )}
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <Receipt className="h-6 w-6 text-gray-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt data-testid="total-expenses-label" className="text-sm font-medium text-gray-500 truncate">Total Expenses</dt>
                  <dd data-testid="total-expenses-value" className="text-lg font-semibold text-gray-900">
                    {expensesLoading ? '...' : totalExpenses}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <TrendingUp className="h-6 w-6 text-gray-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt data-testid="avg-expense-label" className="text-sm font-medium text-gray-500 truncate">Avg per Expense</dt>
                  <dd data-testid="avg-expense-value" className="text-lg font-semibold text-gray-900">
                    {expensesLoading || !expenses?.length
                      ? '$0.00'
                      : `$${(expenses.reduce((sum, e) => sum + e.amount, 0) / expenses.length).toFixed(2)}`}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Expenses */}
      <div>
        <h2 data-testid="recent-expenses-heading" className="text-lg font-medium text-gray-900 mb-4">Recent Expenses</h2>
        {expensesLoading ? (
          <div className="text-center py-8 text-gray-500">Loading...</div>
        ) : (
          <ExpenseList
            expenses={recentExpenses}
            onEdit={(expense) => {
              setEditingExpense(expense);
              setIsModalOpen(true);
            }}
            onDelete={(id) => setDeleteConfirmId(id)}
          />
        )}
      </div>

      <Confirm
        isOpen={deleteConfirmId !== null}
        onClose={() => setDeleteConfirmId(null)}
        onConfirm={() => {
          if (!deleteConfirmId) return;
          deleteExpense.mutate(deleteConfirmId, {
            onSuccess: () => setDeleteConfirmId(null),
          });
        }}
        isPending={deleteExpense.isPending}
        title="Delete Expense"
        message="Are you sure you want to delete this expense? This action cannot be undone."
        confirmLabel="Delete"
      />
      {/* Edit modal for dashboard recent items */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingExpense(null);
        }}
        title={editingExpense ? 'Edit Expense' : 'Edit Expense'}
      >
        <ExpenseForm
          onSubmit={(data) => {
            if (!editingExpense) return;
            updateExpense.mutate(
              { id: editingExpense.id, data },
              {
                onSuccess: () => {
                  setIsModalOpen(false);
                  setEditingExpense(null);
                },
              }
            );
          }}
          onCancel={() => {
            setIsModalOpen(false);
            setEditingExpense(null);
          }}
          initialData={editingExpense || undefined}
          isLoading={updateExpense.isPending}
        />
      </Modal>
    </div>
  );
}
