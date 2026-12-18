/**
 * UK SHOWROOM MANAGEMENT SYSTEM - EXPENSES CONTROLLER
 * Clean & minimal expense management with Font Awesome icons.
 */

class ExpensesController {
    constructor() {
        this.categories = [
            { id: 'bodywork', label: 'Body Work & Paint', icon: '<i class="fa-solid fa-paint-roller"></i>' },
            { id: 'mechanical', label: 'Mechanical & Engine', icon: '<i class="fa-solid fa-wrench"></i>' },
            { id: 'tyres', label: 'Tyres & Alignment', icon: '<i class="fa-solid fa-circle-dot"></i>' },
            { id: 'valeting', label: 'Detailing & Valeting', icon: '<i class="fa-solid fa-spray-can-sparkles"></i>' },
            { id: 'mot_inspection', label: 'MOT & Inspection', icon: '<i class="fa-solid fa-clipboard-check"></i>' },
            { id: 'parts', label: 'Parts & Accessories', icon: '<i class="fa-solid fa-screwdriver-wrench"></i>' },
            { id: 'transport', label: 'Transport / Collection', icon: '<i class="fa-solid fa-truck-pickup"></i>' },
            { id: 'other', label: 'Other Expenses', icon: '<i class="fa-solid fa-receipt"></i>' }
        ];
    }

    getCategoryInfo(categoryId) {
        return this.categories.find(c => c.id === categoryId) || { id: categoryId, label: categoryId, icon: '<i class="fa-solid fa-tag"></i>' };
    }

    async getCarSummary(carId) {
        try {
            const summary = await window.ShowroomSupabase.callRpc('rpc_get_car_summary', { p_car_id: carId });
            return summary;
        } catch (err) {
            console.error('Failed to get car summary:', err);
            throw err;
        }
    }

    async addExpense(carId, expenseData) {
        try {
            const params = {
                p_car_id: carId,
                p_category: expenseData.category,
                p_amount: Number(expenseData.amount),
                p_description: expenseData.description,
                p_expense_date: expenseData.expense_date || new Date().toISOString().split('T')[0],
                p_vendor_garage: expenseData.vendor_garage || '',
                p_receipt_ref: expenseData.receipt_ref || ''
            };

            const result = await window.ShowroomSupabase.callRpc('rpc_add_car_expense', params);
            return result;
        } catch (err) {
            console.error('Failed to add car expense:', err);
            throw err;
        }
    }

    async deleteExpense(expenseId) {
        try {
            await window.ShowroomSupabase.callRpc('rpc_delete_car_expense', { p_expense_id: expenseId });
            return true;
        } catch (err) {
            console.error('Failed to delete expense:', err);
            throw err;
        }
    }

    renderExpenseList(expenses) {
        if (!expenses || expenses.length === 0) {
            return `
                <div style="text-align: center; padding: 24px 12px; color: var(--text-muted); font-size: 13px;">
                    <i class="fa-solid fa-receipt" style="font-size: 24px; margin-bottom: 6px; display: block; opacity: 0.5;"></i>
                    No refurbishment expenses recorded yet for this car.
                </div>
            `;
        }

        const canDelete = window.ShowroomSupabase && window.ShowroomSupabase.canDelete();
        const escapeHtml = (v) => window.ShowroomCars ? window.ShowroomCars.escapeHtml(v) : String(v ?? '');

        return expenses.map(exp => {
            const cat = this.getCategoryInfo(exp.category);
            const amount = window.ShowroomCars.formatCurrency(exp.amount);
            const dateStr = exp.expense_date ? new Date(exp.expense_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
            const safeId = escapeHtml(exp.id);
            const deleteBtn = canDelete
                ? `<button class="icon-btn" style="width: 28px; height: 28px; font-size: 11px; color: var(--color-danger);" onclick="window.ShowroomApp.handleDeleteExpense('${safeId}', event)" title="Delete expense">
                            <i class="fa-solid fa-trash"></i>
                        </button>`
                : '';
            
            return `
                <div class="expense-item" data-expense-id="${safeId}">
                    <div class="expense-item-left">
                        <div class="expense-cat-icon">
                            ${cat.icon}
                        </div>
                        <div>
                            <div class="expense-desc">${escapeHtml(exp.description)}</div>
                            <div class="expense-meta">
                                <span>${escapeHtml(cat.label)}</span> • <span>${dateStr}</span>
                                ${exp.vendor_garage ? ` • <span>${escapeHtml(exp.vendor_garage)}</span>` : ''}
                            </div>
                        </div>
                    </div>
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <span class="expense-amount">${amount}</span>
                        ${deleteBtn}
                    </div>
                </div>
            `;
        }).join('');
    }
}

window.ShowroomExpenses = new ExpensesController();
