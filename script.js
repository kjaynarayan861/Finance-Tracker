const LS_KEY = 'finance-tracker-data-v1';

// Default transactions
const defaults = [
  { id: uid(), date: todayISO(-3), desc: 'Salary', category: 'Salary', type: 'income', amount: 30000 },
  { id: uid(), date: todayISO(-2), desc: 'Groceries', category: 'Food', type: 'expense', amount: 2500 },
  { id: uid(), date: todayISO(-2), desc: 'Metro card', category: 'Transport', type: 'expense', amount: 300 },
  { id: uid(), date: todayISO(-1), desc: 'Freelance', category: 'Salary', type: 'income', amount: 6000 },
  { id: uid(), date: todayISO(0), desc: 'Movie', category: 'Entertainment', type: 'expense', amount: 450 }
];

let transactions = load() || defaults.slice();

// Elements
const txForm = document.getElementById('txForm');
const descEl = document.getElementById('desc');
const amountEl = document.getElementById('amount');
const dateEl = document.getElementById('date');
const categoryEl = document.getElementById('category');
const typeEl = document.getElementById('type');
const txTable = document.getElementById('txTable');
const totalBalance = document.getElementById('totalBalance');
const totalIncome = document.getElementById('totalIncome');
const totalExpense = document.getElementById('totalExpense');
const monthNet = document.getElementById('monthNet');
const monthRange = document.getElementById('monthRange');
const filterMonth = document.getElementById('filterMonth');
const exportBtn = document.getElementById('exportBtn');
const importBtn = document.getElementById('importBtn');
const resetBtn = document.getElementById('resetBtn');
const addIncomeQuick = document.getElementById('addIncomeQuick');
const addExpenseQuick = document.getElementById('addExpenseQuick');
const downloadCSV = document.getElementById('downloadCSV');

// Charts
const categoryCtx = document.getElementById('categoryChart').getContext('2d');
const monthlyCtx = document.getElementById('monthlyChart').getContext('2d');
let categoryChart, monthlyChart;

// Init date input to today
dateEl.value = todayISO();
filterMonth.value = '';

renderAll();

// ---------- Form Handlers ----------
txForm.addEventListener('submit', e => {
  e.preventDefault();
  const tx = {
    id: uid(),
    date: dateEl.value,
    desc: descEl.value.trim() || '—',
    category: categoryEl.value,
    type: typeEl.value,
    amount: Math.abs(Number(amountEl.value)) || 0
  };
  if (!tx.amount || !tx.date) return alert('Please provide date and amount');
  transactions.push(tx);
  save();
  txForm.reset();
  dateEl.value = todayISO();
  renderAll();
});

document.getElementById('clearForm').addEventListener('click', () => {
  txForm.reset();
  dateEl.value = todayISO();
});

addIncomeQuick.addEventListener('click', () => {
  typeEl.value = 'income';
  descEl.value = 'Quick income';
  amountEl.value = 1000;
  dateEl.value = todayISO();
});

addExpenseQuick.addEventListener('click', () => {
  typeEl.value = 'expense';
  descEl.value = 'Quick expense';
  amountEl.value = 100;
  dateEl.value = todayISO();
});

exportBtn.addEventListener('click', () => {
  const data = JSON.stringify(transactions, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'finance-data.json';
  a.click();
  URL.revokeObjectURL(url);
});

importBtn.addEventListener('click', () => {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json';
  input.onchange = () => {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const d = JSON.parse(reader.result);
        if (Array.isArray(d)) {
          transactions = d;
          save();
          renderAll();
          alert('Imported successfully!');
        } else alert('Invalid file format');
      } catch (err) {
        alert('Could not parse file');
      }
    };
    reader.readAsText(file);
  };
  input.click();
});

resetBtn.addEventListener('click', () => {
  if (confirm('Clear all data and restore defaults?')) {
    transactions = defaults.slice();
    save();
    renderAll();
  }
});

downloadCSV.addEventListener('click', () => {
  const csv = toCSV(transactions);
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'finance-data.csv';
  a.click();
  URL.revokeObjectURL(url);
});

filterMonth.addEventListener('change', renderAll);

// ---------- Rendering ----------
function renderAll() {
  renderTable();
  renderTotals();
  renderCharts();
}

function renderTable() {
  const fm = filterMonth.value;
  const rows = transactions
    .slice()
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .filter(tx => !fm || tx.date.startsWith(fm));

  txTable.innerHTML =
    rows
      .map(
        tx => `
        <tr>
          <td>${tx.date}</td>
          <td>${escapeHtml(tx.desc)}</td>
          <td><span class="tag">${escapeHtml(tx.category)} • ${tx.type}</span></td>
          <td>${tx.type === 'income'
            ? '₹' + formatMoney(tx.amount)
            : '- ₹' + formatMoney(tx.amount)
          }</td>
          <td><button data-id="${tx.id}" class="secondary">Delete</button></td>
        </tr>`
      )
      .join('') ||
    `<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:18px">No transactions</td></tr>`;

  txTable.querySelectorAll('button[data-id]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      if (!confirm('Delete this transaction?')) return;
      transactions = transactions.filter(t => t.id !== id);
      save();
      renderAll();
    });
  });
}

function renderTotals() {
  const totalInc = transactions
    .filter(t => t.type === 'income')
    .reduce((s, t) => s + Number(t.amount), 0);
  const totalExp = transactions
    .filter(t => t.type === 'expense')
    .reduce((s, t) => s + Number(t.amount), 0);
  const balance = totalInc - totalExp;

  totalIncome.textContent = '₹' + formatMoney(totalInc);
  totalExpense.textContent = '₹' + formatMoney(totalExp);
  totalBalance.textContent = '₹' + formatMoney(balance);

  const now = new Date();
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthTx = transactions.filter(t => t.date.startsWith(ym));
  const inM = monthTx
    .filter(t => t.type === 'income')
    .reduce((s, t) => s + Number(t.amount), 0);
  const exM = monthTx
    .filter(t => t.type === 'expense')
    .reduce((s, t) => s + Number(t.amount), 0);

  monthNet.textContent = '₹' + formatMoney(inM - exM);
  monthRange.textContent = ym;
}

function renderCharts() {
  const byCat = {};
  transactions.forEach(t => {
    const key = t.category + '|' + t.type;
    byCat[key] = (byCat[key] || 0) + Number(t.amount);
  });

  const labels = Object.keys(byCat).map(k => k.replace('|', ' — '));
  const data = Object.values(byCat).map(n => Number(n));

  if (categoryChart) categoryChart.destroy();
  categoryChart = new Chart(categoryCtx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{ data, backgroundColor: generateColors(labels.length) }]
    },
    options: {
      plugins: {
        legend: { position: 'bottom', labels: { color: '#cfeaf6' } }
      }
    }
  });

  const months = lastNMonths(6);
  const incomeSeries = months.map(m => sumForMonth(m, 'income'));
  const expenseSeries = months.map(m => sumForMonth(m, 'expense'));

  if (monthlyChart) monthlyChart.destroy();
  monthlyChart = new Chart(monthlyCtx, {
    type: 'bar',
    data: {
      labels: months.map(m => m.slice(0, 7)),
      datasets: [
        { label: 'Income', data: incomeSeries, backgroundColor: generateColors(months.length, 0.65) },
        { label: 'Expense', data: expenseSeries, backgroundColor: generateColors(months.length, 0.25) }
      ]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { labels: { color: '#cfeaf6' } },
        tooltip: { mode: 'index' }
      },
      scales: { y: { ticks: { color: '#cfeaf6' } } }
    }
  });
}

// ---------- Helpers ----------
function save() {
  localStorage.setItem(LS_KEY, JSON.stringify(transactions));
}
function load() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}
function uid() {
  return 'tx_' + Math.random().toString(36).slice(2, 9);
}
function todayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}
function formatMoney(n) {
  return Number(n).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}
function escapeHtml(s) {
  return (s + '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function lastNMonths(n) {
  const res = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    res.push(d.toISOString().slice(0, 7));
  }
  return res;
}
function sumForMonth(ym, type) {
  return transactions
    .filter(t => t.date.startsWith(ym) && t.type === type)
    .reduce((s, t) => s + Number(t.amount), 0);
}
function generateColors(count, alpha = 1) {
  const base = ['#06b6d4', '#7c3aed', '#06b6d4', '#f97316', '#ef4444', '#10b981', '#f59e0b', '#06b6d4'];
  const out = [];
  for (let i = 0; i < count; i++) {
    const c = base[i % base.length];
    if (alpha === 1) out.push(c);
    else out.push(hexToRgba(c, alpha));
  }
  return out;
}
function hexToRgba(hex, a) {
  const h = hex.replace('#', '');
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}
function toCSV(arr) {
  const hdr = ['id', 'date', 'desc', 'category', 'type', 'amount'];
  const rows = arr.map(r =>
    hdr.map(h => `"${String(r[h] ?? '')}"`).join(',')
  );
  return hdr.join(',') + '\n' + rows.join('\n');
}
