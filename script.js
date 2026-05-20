/**
 * Smart Expense Tracker
 * Premium offline finance app — HTML, CSS, JS only
 * All data stored in LocalStorage
 */

(function () {
  'use strict';

  const STORAGE_KEY = 'smartExpenseData';
  const PIN_KEY = 'smartExpensePin';

  const CURRENCIES = {
    INR: { symbol: '₹', name: 'INR' },
    USD: { symbol: '$', name: 'USD' },
    EUR: { symbol: '€', name: 'EUR' },
    GBP: { symbol: '£', name: 'GBP' },
  };

  const DEFAULT_CATEGORIES = [
    { id: 'food', name: 'Food', icon: '🍔', deletable: false },
    { id: 'travel', name: 'Travel', icon: '✈️', deletable: false },
    { id: 'shopping', name: 'Shopping', icon: '🛍️', deletable: false },
    { id: 'bills', name: 'Bills', icon: '📄', deletable: false },
    { id: 'entertainment', name: 'Entertainment', icon: '🎬', deletable: false },
    { id: 'education', name: 'Education', icon: '📚', deletable: false },
    { id: 'health', name: 'Health', icon: '💊', deletable: false },
    { id: 'rent', name: 'Rent', icon: '🏠', deletable: false },
    { id: 'other', name: 'Other', icon: '📦', deletable: false },
  ];

  const DEFAULT_WALLETS = [
    { id: 'cash', name: 'Cash', icon: '💵', type: 'cash' },
    { id: 'bank', name: 'Bank', icon: '🏦', type: 'bank' },
    { id: 'upi', name: 'UPI', icon: '📱', type: 'upi' },
    { id: 'savings', name: 'Savings', icon: '🐷', type: 'savings' },
    { id: 'crypto', name: 'Crypto', icon: '₿', type: 'crypto' },
  ];

  const DEFAULT_TAGS = [
    { id: 'personal', name: 'Personal', color: '#3b82f6' },
    { id: 'business', name: 'Business', color: '#8b5cf6' },
    { id: 'family', name: 'Family', color: '#22c55e' },
    { id: 'urgent', name: 'Urgent', color: '#ef4444' },
  ];

  const ACHIEVEMENTS_DEF = [
    { id: 'budget_master', name: 'Budget Master', icon: '🏆', desc: 'Stay under budget for a month' },
    { id: 'streak_7', name: '7-Day Saver', icon: '🔥', desc: '7 days of positive savings' },
    { id: 'expense_control', name: 'Expense Control', icon: '🎯', desc: 'Reduce spending vs last month' },
    { id: 'goal_achiever', name: 'Goal Achiever', icon: '⭐', desc: 'Complete a savings goal' },
    { id: 'first_tx', name: 'First Step', icon: '🚀', desc: 'Add your first transaction' },
    { id: 'tracker_30', name: 'Dedicated', icon: '📊', desc: '30 transactions logged' },
  ];

  const NAV_ITEMS = [
    { id: 'dashboard', icon: '📊', label: 'Dashboard' },
    { id: 'transactions', icon: '💳', label: 'Transactions' },
    { id: 'analytics', icon: '📈', label: 'Analytics' },
    { id: 'calendar', icon: '📅', label: 'Calendar' },
    { id: 'goals', icon: '🎯', label: 'Goals' },
    { id: 'recurring', icon: '🔄', label: 'Recurring' },
    { id: 'reports', icon: '📋', label: 'Reports' },
    { id: 'settings', icon: '⚙️', label: 'Settings' },
  ];

  let state = loadState();
  let pinBuffer = '';
  let pinMode = 'unlock'; // unlock | setup | confirm | change
  let deletedTx = null;
  let undoTimer = null;
  let calYear = new Date().getFullYear();
  let calMonth = new Date().getMonth();
  let animatedValues = {};

  // ─── Storage ───────────────────────────────────────────────
  function defaultState() {
    return {
      transactions: [],
      categories: [...DEFAULT_CATEGORIES],
      wallets: [...DEFAULT_WALLETS],
      tags: [...DEFAULT_TAGS],
      budget: { monthly: 50000, month: monthKey(new Date()) },
      recurring: [],
      goals: [],
      achievements: [],
      settings: {
        colorMode: 'dark',
        theme: 'minimal',
        currency: 'INR',
        privacyBlur: true,
        privacyHide: false,
        privacyOn: false,
        widgetOrder: ['balance', 'budget', 'insights', 'chart-mini', 'goals-mini', 'heatmap'],
      },
      notifications: [],
      initialized: false,
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return { ...defaultState(), ...parsed,
        categories: parsed.categories?.length ? parsed.categories : DEFAULT_CATEGORIES,
        wallets: parsed.wallets?.length ? parsed.wallets : DEFAULT_WALLETS,
        tags: parsed.tags?.length ? parsed.tags : DEFAULT_TAGS,
      };
    } catch {
      return defaultState();
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function hashPin(pin) {
    let h = 0;
    for (let i = 0; i < pin.length; i++) h = ((h << 5) - h) + pin.charCodeAt(i) | 0;
    return 'p' + Math.abs(h).toString(36) + pin.length;
  }

  function getPin() {
    return localStorage.getItem(PIN_KEY);
  }

  function setPin(pin) {
    localStorage.setItem(PIN_KEY, hashPin(pin));
  }

  // ─── Utilities ─────────────────────────────────────────────
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function monthKey(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function formatMoney(n, hide) {
    if (hide) return '••••';
    const c = CURRENCIES[state.settings.currency] || CURRENCIES.INR;
    const val = Math.abs(n).toLocaleString(undefined, { maximumFractionDigits: 2 });
    const sign = n < 0 ? '-' : '';
    return `${sign}${c.symbol}${val}`;
  }

  function formatDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  function privacyActive() {
    return state.settings.privacyOn;
  }

  function hideAmounts() {
    return privacyActive() && state.settings.privacyHide;
  }

  // ─── Finance calculations ────────────────────────────────────
  function getTransactions(filterFn) {
    let list = [...state.transactions].sort((a, b) => new Date(b.date) - new Date(a.date));
    if (filterFn) list = list.filter(filterFn);
    return list;
  }

  function walletBalance(walletId) {
    return state.transactions
      .filter(t => t.walletId === walletId)
      .reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0);
  }

  function totalsForMonth(key = monthKey(new Date())) {
    const txs = state.transactions.filter(t => t.date.startsWith(key));
    const income = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return { income, expense, net: income - expense, txs };
  }

  function totalBalance() {
    return state.wallets.reduce((s, w) => s + walletBalance(w.id), 0);
  }

  function savingsRemaining() {
    const { income, expense } = totalsForMonth();
    return Math.max(0, income - expense);
  }

  function budgetRemaining() {
    const spent = totalsForMonth().expense;
    return Math.max(0, state.budget.monthly - spent);
  }

  function budgetPercent() {
    const spent = totalsForMonth().expense;
    return state.budget.monthly ? Math.min(100, (spent / state.budget.monthly) * 100) : 0;
  }

  // ─── Recurring processor ─────────────────────────────────────
  function processRecurring() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let added = 0;

    state.recurring.forEach(rule => {
      if (!rule.active) return;
      const last = rule.lastRun ? new Date(rule.lastRun) : null;
      const shouldRun = (() => {
        if (!last) return true;
        const diff = (today - last) / 86400000;
        if (rule.frequency === 'daily') return diff >= 1;
        if (rule.frequency === 'weekly') return diff >= 7;
        if (rule.frequency === 'monthly') {
          return today.getMonth() !== last.getMonth() || today.getFullYear() !== last.getFullYear();
        }
        return false;
      })();

      if (shouldRun) {
        const tx = {
          id: uid(),
          type: rule.type,
          amount: rule.amount,
          categoryId: rule.categoryId,
          walletId: rule.walletId,
          date: todayISO(),
          description: rule.description || rule.name,
          tags: rule.tags || [],
          recurringId: rule.id,
          receipt: null,
          createdAt: Date.now(),
        };
        state.transactions.push(tx);
        rule.lastRun = today.toISOString();
        added++;
      }
    });

    if (added) {
      saveState();
      toast(`🔄 ${added} recurring transaction(s) added`, 'success');
    }
  }

  // ─── Smart parser ────────────────────────────────────────────
  function parseSmartEntry(text) {
    const lower = text.toLowerCase().trim();
    const result = { type: 'expense', amount: 0, categoryId: 'other', date: todayISO(), description: text };

    if (/\b(earn|earned|income|salary|received|got)\b/.test(lower)) result.type = 'income';
    if (/\b(spent|spend|paid|bought|expense)\b/.test(lower)) result.type = 'expense';

    const amountMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:rs|rupees|inr|₹|\$|usd|eur|gbp)?/i) ||
      lower.match(/(?:₹|rs\.?)\s*(\d+(?:\.\d+)?)/i);
    if (amountMatch) result.amount = parseFloat(amountMatch[1]);

    const catMap = {
      food: 'food', meal: 'food', lunch: 'food', dinner: 'food', breakfast: 'food', restaurant: 'food',
      travel: 'travel', trip: 'travel', flight: 'travel', uber: 'travel', taxi: 'travel',
      shop: 'shopping', shopping: 'shopping', amazon: 'shopping',
      bill: 'bills', bills: 'bills', electricity: 'bills', water: 'bills',
      movie: 'entertainment', netflix: 'entertainment', game: 'entertainment',
      school: 'education', course: 'education', book: 'education',
      health: 'health', doctor: 'health', medicine: 'health', hospital: 'health',
      rent: 'rent', housing: 'rent',
      salary: 'other', freelance: 'other',
    };
    for (const [kw, id] of Object.entries(catMap)) {
      if (lower.includes(kw)) {
        const cat = state.categories.find(c => c.id === id);
        if (cat) { result.categoryId = id; break; }
      }
    }

    if (/\byesterday\b/.test(lower)) {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      result.date = d.toISOString().slice(0, 10);
    } else if (/\btoday\b/.test(lower) || !/\b\d{4}-\d{2}-\d{2}\b/.test(lower)) {
      result.date = todayISO();
    }

    const dateIso = lower.match(/(\d{4}-\d{2}-\d{2})/);
    if (dateIso) result.date = dateIso[1];

    result.description = text.slice(0, 80);
    return result;
  }

  // ─── Insights ────────────────────────────────────────────────
  function generateInsights() {
    const insights = [];
    const thisMonth = totalsForMonth();
    const lastKey = (() => {
      const d = new Date();
      d.setMonth(d.getMonth() - 1);
      return monthKey(d);
    })();
    const lastMonth = totalsForMonth(lastKey);

    const expenses = thisMonth.txs.filter(t => t.type === 'expense');
    const byCat = {};
    expenses.forEach(t => {
      byCat[t.categoryId] = (byCat[t.categoryId] || 0) + t.amount;
    });
    const topCat = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
    if (topCat) {
      const cat = state.categories.find(c => c.id === topCat[0]);
      insights.push({ icon: '📊', title: 'Top Category', text: `${cat?.icon || ''} ${cat?.name || 'Unknown'} — ${formatMoney(topCat[1], hideAmounts())}` });
    }

    const byDay = {};
    expenses.forEach(t => {
      byDay[t.date] = (byDay[t.date] || 0) + t.amount;
    });
    const topDay = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0];
    if (topDay) {
      insights.push({ icon: '📅', title: 'Most Expensive Day', text: `${formatDate(topDay[0])} — ${formatMoney(topDay[1], hideAmounts())}` });
    }

    if (lastMonth.expense > 0) {
      const change = ((thisMonth.expense - lastMonth.expense) / lastMonth.expense) * 100;
      const dir = change > 0 ? 'increased' : 'decreased';
      insights.push({
        icon: change > 0 ? '📈' : '📉',
        title: 'Month over Month',
        text: `Spending ${dir} ${Math.abs(change).toFixed(0)}% vs last month`,
      });
    }

    const pct = budgetPercent();
    if (pct >= 90) insights.push({ icon: '⚠️', title: 'Budget Alert', text: `You've used ${pct.toFixed(0)}% of your monthly budget!` });
    else if (pct >= 75) insights.push({ icon: '💡', title: 'Budget Watch', text: `${pct.toFixed(0)}% of budget used — plan ahead` });

    if (thisMonth.net > lastMonth.net && lastMonth.income > 0) {
      insights.push({ icon: '✨', title: 'Saving Up', text: 'Your savings improved compared to last month!' });
    }

    if (!insights.length) {
      insights.push({ icon: '👋', title: 'Welcome', text: 'Add transactions to unlock personalized insights' });
    }

    return insights.slice(0, 4);
  }

  // ─── Predictions ─────────────────────────────────────────────
  function getPredictions() {
    const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
    const dayNow = new Date().getDate();
    const { expense, income } = totalsForMonth();
    const dailyAvg = dayNow > 0 ? expense / dayNow : 0;
    const projectedExpense = dailyAvg * daysInMonth;
    const projectedSavings = income - projectedExpense;
    const last3 = [];
    for (let i = 0; i < 3; i++) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      last3.push(totalsForMonth(monthKey(d)).expense);
    }
    const trend = last3[0] > last3[1] ? 'rising' : 'falling';

    return {
      projectedExpense,
      projectedSavings,
      dailyAvg,
      trend,
      daysLeft: daysInMonth - dayNow,
    };
  }

  // ─── Achievements ────────────────────────────────────────────
  function checkAchievements() {
    const unlocked = new Set(state.achievements);
    const { expense } = totalsForMonth();
    const pct = budgetPercent();

    if (state.transactions.length >= 1 && !unlocked.has('first_tx')) unlocked.add('first_tx');
    if (state.transactions.length >= 30 && !unlocked.has('tracker_30')) unlocked.add('tracker_30');
    if (pct < 100 && expense > 0 && !unlocked.has('budget_master')) unlocked.add('budget_master');

    const lastKey = (() => { const d = new Date(); d.setMonth(d.getMonth() - 1); return monthKey(d); })();
    if (totalsForMonth().expense < totalsForMonth(lastKey).expense && totalsForMonth(lastKey).expense > 0) {
      if (!unlocked.has('expense_control')) unlocked.add('expense_control');
    }

    state.goals.forEach(g => {
      if (g.saved >= g.target && !unlocked.has('goal_achiever')) unlocked.add('goal_achiever');
    });

    let streak = 0;
    for (let i = 0; i < 14; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const dayTx = state.transactions.filter(t => t.date === key);
      if (!dayTx.length) break;
      const inc = dayTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const exp = dayTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      if (inc >= exp) streak++;
      else break;
    }
    if (streak >= 7 && !unlocked.has('streak_7')) unlocked.add('streak_7');

    const newOnes = [...unlocked].filter(id => !state.achievements.includes(id));
    state.achievements = [...unlocked];
    newOnes.forEach(id => {
      const a = ACHIEVEMENTS_DEF.find(x => x.id === id);
      if (a) toast(`🏅 Achievement: ${a.name}!`, 'success');
    });
    if (newOnes.length) saveState();
  }

  // ─── Animated counter ────────────────────────────────────────
  function animateValue(el, end, duration = 800) {
    if (!el) return;
    const key = el.dataset.key || el.textContent;
    const start = animatedValues[key] ?? 0;
    const startTime = performance.now();
    const hide = hideAmounts();

    function frame(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = start + (end - start) * eased;
      el.textContent = formatMoney(current, hide);
      if (t < 1) requestAnimationFrame(frame);
      else animatedValues[key] = end;
    }
    requestAnimationFrame(frame);
  }

  // ─── Toast notifications ─────────────────────────────────────
  function toast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span>${message}</span>`;
    container.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  }

  // ─── Modal ───────────────────────────────────────────────────
  function openModal(title, html, center = false) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = html;
    const overlay = document.getElementById('modal-overlay');
    overlay.classList.remove('hidden');
    if (center) overlay.classList.add('center');
    else overlay.classList.remove('center');
  }

  function closeModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
  }

  // ─── PIN UI ──────────────────────────────────────────────────
  function renderPinKeypad() {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
    const pad = document.getElementById('pin-keypad');
    pad.innerHTML = keys.map(k => {
      if (k === '') return '<div></div>';
      return `<button type="button" class="pin-key ${k === 'del' ? 'del' : ''}" data-key="${k}">${k === 'del' ? '⌫' : k}</button>`;
    }).join('');
    pad.querySelectorAll('.pin-key').forEach(btn => {
      btn.addEventListener('click', () => handlePinKey(btn.dataset.key));
    });
  }

  function updatePinDots() {
    document.querySelectorAll('#pin-dots span').forEach((dot, i) => {
      dot.classList.toggle('filled', i < pinBuffer.length);
    });
  }

  function handlePinKey(key) {
    if (key === 'del') {
      pinBuffer = pinBuffer.slice(0, -1);
      updatePinDots();
      return;
    }
    if (pinBuffer.length >= 4) return;
    pinBuffer += key;
    updatePinDots();
    if (pinBuffer.length === 4) setTimeout(submitPin, 200);
  }

  function submitPin() {
    if (pinMode === 'setup') {
      const temp = pinBuffer;
      pinBuffer = '';
      updatePinDots();
      pinMode = 'confirm';
      document.getElementById('pin-title').textContent = 'Confirm PIN';
      document.getElementById('pin-subtitle').textContent = 'Re-enter your 4-digit PIN';
      window._pinTemp = temp;
      return;
    }
    if (pinMode === 'confirm') {
      if (pinBuffer === window._pinTemp) {
        setPin(pinBuffer);
        showApp();
        toast('🔐 PIN set successfully', 'success');
      } else {
        toast('PINs do not match. Try again.', 'error');
        pinMode = 'setup';
        document.getElementById('pin-title').textContent = 'Create PIN';
      }
      pinBuffer = '';
      updatePinDots();
      return;
    }
    if (pinMode === 'change') {
      if (!window._pinVerified) {
        if (hashPin(pinBuffer) === getPin()) {
          window._pinVerified = true;
          pinBuffer = '';
          updatePinDots();
          document.getElementById('pin-title').textContent = 'New PIN';
          document.getElementById('pin-subtitle').textContent = 'Enter new 4-digit PIN';
        } else {
          toast('Incorrect PIN', 'error');
          pinBuffer = '';
          updatePinDots();
        }
        return;
      }
      if (!window._pinNew) {
        window._pinNew = pinBuffer;
        pinBuffer = '';
        updatePinDots();
        document.getElementById('pin-title').textContent = 'Confirm New PIN';
        return;
      }
      if (pinBuffer === window._pinNew) {
        setPin(pinBuffer);
        toast('PIN changed', 'success');
        closeModal();
        showApp();
      } else toast('PINs do not match', 'error');
      pinBuffer = '';
      updatePinDots();
      delete window._pinNew;
      delete window._pinVerified;
      return;
    }

    // unlock
    if (hashPin(pinBuffer) === getPin()) {
      showApp();
    } else {
      toast('Wrong PIN', 'error');
      pinBuffer = '';
      updatePinDots();
    }
  }

  function showPinScreen(mode) {
    pinMode = mode;
    pinBuffer = '';
    updatePinDots();
    document.getElementById('pin-screen').classList.remove('hidden');
    document.getElementById('app').classList.add('hidden');
    const titles = {
      setup: ['Create PIN', 'Set a 4-digit PIN to secure your app'],
      confirm: ['Confirm PIN', 'Re-enter your PIN'],
      unlock: ['Enter PIN', 'Unlock your dashboard'],
      change: ['Current PIN', 'Enter your current PIN'],
    };
    const [t, s] = titles[mode] || titles.unlock;
    document.getElementById('pin-title').textContent = t;
    document.getElementById('pin-subtitle').textContent = s;
  }

  function showApp() {
    document.getElementById('pin-screen').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    applySettings();
    processRecurring();
    renderAll();
    checkAchievements();
  }

  // ─── Settings apply ──────────────────────────────────────────
  function applySettings() {
    const s = state.settings;
    document.documentElement.dataset.color = s.colorMode;
    document.documentElement.dataset.theme = s.theme;
    document.body.classList.toggle('privacy-blur', s.privacyOn && s.privacyBlur);
    document.body.classList.toggle('privacy-hide', s.privacyOn && s.privacyHide);
    document.getElementById('currency-select').value = s.currency;
    document.querySelectorAll('#color-mode-toggle button').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === s.colorMode);
    });
    document.querySelectorAll('#theme-picker button').forEach(b => {
      b.classList.toggle('active', b.dataset.theme === s.theme);
    });
    document.getElementById('privacy-blur').checked = s.privacyBlur;
    document.getElementById('privacy-hide').checked = s.privacyHide;
    reorderWidgets();
  }

  function reorderWidgets() {
    const grid = document.getElementById('widgets-grid');
    const order = state.settings.widgetOrder || [];
    order.forEach(id => {
      const w = grid.querySelector(`[data-widget="${id}"]`);
      if (w) grid.appendChild(w);
    });
  }

  // ─── Navigation ──────────────────────────────────────────────
  function navigate(viewId) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById(`view-${viewId}`)?.classList.add('active');
    document.querySelectorAll('.nav-item').forEach(n => {
      n.classList.toggle('active', n.dataset.nav === viewId);
    });
    const item = NAV_ITEMS.find(n => n.id === viewId);
    document.getElementById('page-title').textContent = item?.label || viewId;
    closeSidebarMobile();

    if (viewId === 'analytics') renderCharts();
    if (viewId === 'calendar') renderCalendar();
    if (viewId === 'reports') renderReport();
    if (viewId === 'settings') renderManagers();
  }

  function buildNav() {
    const html = NAV_ITEMS.map(n =>
      `<button class="nav-item" data-nav="${n.id}"><span class="icon">${n.icon}</span><span>${n.label}</span></button>`
    ).join('');
    document.getElementById('sidebar-nav').innerHTML = html;
    document.getElementById('bottom-nav').innerHTML = NAV_ITEMS.slice(0, 5).map(n =>
      `<button class="nav-item" data-nav="${n.id}"><span class="icon">${n.icon}</span><span>${n.label}</span></button>`
    ).join('');
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => navigate(btn.dataset.nav));
    });
    document.querySelectorAll('[data-nav]').forEach(el => {
      el.addEventListener('click', () => navigate(el.dataset.nav));
    });
  }

  function closeSidebarMobile() {
    document.getElementById('sidebar')?.classList.remove('open');
    document.querySelector('.sidebar-backdrop')?.classList.remove('visible');
  }

  // ─── Dashboard render ────────────────────────────────────────
  function renderSummaryCards() {
    const balance = totalBalance();
    const { income, expense } = totalsForMonth();
    const savings = savingsRemaining();
    const budgetRem = budgetRemaining();

    const cards = [
      { icon: '💰', label: 'Total Balance', value: balance, accent: 'var(--accent)' },
      { icon: '📥', label: 'Total Income', value: income, accent: 'var(--income)' },
      { icon: '📤', label: 'Total Expense', value: expense, accent: 'var(--expense)' },
      { icon: '🐷', label: 'Savings', value: savings, accent: 'var(--success)' },
      { icon: '🎯', label: 'Budget Left', value: budgetRem, accent: 'var(--warning)' },
    ];

    const el = document.getElementById('summary-cards');
    el.innerHTML = cards.map((c, i) => `
      <div class="summary-card" style="--card-accent:${c.accent}">
        <div class="icon">${c.icon}</div>
        <div class="label">${c.label}</div>
        <div class="summary-value amount" data-key="card-${i}" data-target="${c.value}">${formatMoney(0, hideAmounts())}</div>
      </div>
    `).join('');

    el.querySelectorAll('.summary-value').forEach(node => {
      animateValue(node, parseFloat(node.dataset.target));
    });
  }

  function renderBudgetCard() {
    const spent = totalsForMonth().expense;
    const budget = state.budget.monthly;
    const pct = budgetPercent();
    const rem = budgetRemaining();
    let progressClass = '';
    if (pct >= 100) progressClass = 'danger';
    else if (pct >= 90) progressClass = 'danger';
    else if (pct >= 75) progressClass = 'warn';

    document.getElementById('budget-card').innerHTML = `
      <div class="section-header" style="margin:0">
        <h3>Monthly Budget</h3>
        <button class="btn-text" id="edit-budget-inline">Edit</button>
      </div>
      <div class="budget-stats">
        <span>Spent: <strong class="amount">${formatMoney(spent, hideAmounts())}</strong></span>
        <span>Limit: <strong class="amount">${formatMoney(budget, hideAmounts())}</strong></span>
      </div>
      <div class="budget-progress-wrap">
        <div class="budget-progress ${progressClass}" style="width:${Math.min(100, pct)}%"></div>
      </div>
      <p style="font-size:0.9rem;color:var(--text-muted)">
        ${formatMoney(rem, hideAmounts())} remaining (${(100 - pct).toFixed(0)}% left)
      </p>
      ${pct >= 100 ? '<p style="color:var(--danger);margin-top:8px">⚠️ Budget exceeded!</p>' : ''}
      ${pct >= 90 && pct < 100 ? '<p style="color:var(--danger);margin-top:8px">⚠️ 90% budget used</p>' : ''}
      ${pct >= 75 && pct < 90 ? '<p style="color:var(--warning);margin-top:8px">💡 75% budget used</p>' : ''}
    `;
    document.getElementById('edit-budget-inline')?.addEventListener('click', showBudgetModal);
  }

  function renderInsights() {
    const grid = document.getElementById('insights-grid');
    grid.innerHTML = generateInsights().map(ins => `
      <div class="insight-card">
        <div class="insight-icon">${ins.icon}</div>
        <strong>${ins.title}</strong>
        <p>${ins.text}</p>
      </div>
    `).join('');
  }

  function renderHeatmap() {
    const el = document.getElementById('spending-heatmap');
    const year = new Date().getFullYear();
    const start = new Date(year, 0, 1);
    const byDate = {};
    state.transactions.filter(t => t.type === 'expense' && t.date.startsWith(String(year)))
      .forEach(t => { byDate[t.date] = (byDate[t.date] || 0) + t.amount; });
    const max = Math.max(1, ...Object.values(byDate));

    let html = '';
    const pad = start.getDay();
    for (let i = 0; i < pad; i++) html += '<div class="heatmap-cell" style="opacity:0"></div>';

    for (let d = new Date(year, 0, 1); d.getFullYear() === year; d.setDate(d.getDate() + 1)) {
      const key = d.toISOString().slice(0, 10);
      const val = byDate[key] || 0;
      const intensity = val / max;
      const g = Math.round(40 + (1 - intensity) * 180);
      const color = intensity > 0
        ? `rgb(${Math.round(239 * intensity)}, ${g}, ${Math.round(68 * (1 - intensity))})`
        : 'var(--border)';
      html += `<div class="heatmap-cell" style="background:${color}" title="${key}: ${formatMoney(val, hideAmounts())}"></div>`;
    }

    el.innerHTML = html + `<div class="heatmap-legend">
      <span style="background:var(--border)"></span> Less
      <span style="background:var(--expense)"></span> More
    </div>`;
  }

  function renderAchievements() {
    const strip = document.getElementById('achievements-strip');
    strip.innerHTML = ACHIEVEMENTS_DEF.map(a => `
      <div class="badge-card ${state.achievements.includes(a.id) ? 'unlocked' : ''}" title="${a.desc}">
        <div class="badge-icon">${a.icon}</div>
        <div class="badge-name">${a.name}</div>
      </div>
    `).join('');
  }

  function renderGoalsMini() {
    const el = document.getElementById('goals-mini');
    const goals = state.goals.slice(0, 3);
    if (!goals.length) {
      el.innerHTML = '<p style="color:var(--text-muted);font-size:0.9rem">No goals yet. <button class="btn-text" data-nav="goals">Create one</button></p>';
      return;
    }
    el.innerHTML = goals.map(g => {
      const pct = Math.min(100, (g.saved / g.target) * 100);
      return `<div style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;font-size:0.9rem"><span>${g.name}</span><span class="amount">${pct.toFixed(0)}%</span></div>
        <div class="goal-progress"><div class="goal-progress-fill" style="width:${pct}%"></div></div>
      </div>`;
    }).join('');
  }

  // ─── Transactions ─────────────────────────────────────────────
  function renderTransactionItem(t) {
    const cat = state.categories.find(c => c.id === t.categoryId) || { icon: '📦', name: 'Other' };
    const wallet = state.wallets.find(w => w.id === t.walletId);
    const tagsHtml = (t.tags || []).map(tid => {
      const tag = state.tags.find(x => x.id === tid);
      return tag ? `<span class="tx-tag" style="background:${tag.color}22;color:${tag.color}">${tag.name}</span>` : '';
    }).join('');
    const recur = t.recurringId ? '<span class="recurring-badge">RECURRING</span>' : '';

    return `
      <div class="tx-item" data-id="${t.id}">
        <div class="tx-icon ${t.type}">${cat.icon}</div>
        <div class="tx-details">
          <h4>${t.description || cat.name}${recur}</h4>
          <p>${cat.name} · ${wallet?.name || 'Wallet'} · ${formatDate(t.date)}</p>
          ${tagsHtml}
        </div>
        <div class="tx-amount ${t.type} amount">${t.type === 'income' ? '+' : '-'}${formatMoney(t.amount, hideAmounts())}</div>
        <div class="tx-actions">
          <button class="btn-icon edit-tx" data-id="${t.id}" title="Edit">✏️</button>
          <button class="btn-icon delete-tx" data-id="${t.id}" title="Delete">🗑️</button>
        </div>
      </div>
    `;
  }

  function getFilteredTransactions() {
    const q = (document.getElementById('search-input')?.value || '').toLowerCase();
    const type = document.getElementById('filter-type')?.value;
    const cat = document.getElementById('filter-category')?.value;
    const wallet = document.getElementById('filter-wallet')?.value;
    const tag = document.getElementById('filter-tag')?.value;
    const from = document.getElementById('filter-date-from')?.value;
    const to = document.getElementById('filter-date-to')?.value;

    return getTransactions(t => {
      if (type && t.type !== type) return false;
      if (cat && t.categoryId !== cat) return false;
      if (wallet && t.walletId !== wallet) return false;
      if (tag && !(t.tags || []).includes(tag)) return false;
      if (from && t.date < from) return false;
      if (to && t.date > to) return false;
      if (q) {
        const catName = state.categories.find(c => c.id === t.categoryId)?.name || '';
        const text = `${t.description} ${catName} ${t.amount}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }

  function renderTransactionLists() {
    const recent = getTransactions().slice(0, 8);
    document.getElementById('recent-transactions').innerHTML = recent.length
      ? recent.map(renderTransactionItem).join('')
      : '<p class="placeholder" style="padding:1rem;color:var(--text-muted)">No transactions yet</p>';

    const all = getFilteredTransactions();
    document.getElementById('all-transactions').innerHTML = all.length
      ? all.map(renderTransactionItem).join('')
      : '<p style="padding:2rem;text-align:center;color:var(--text-muted)">No matching transactions</p>';

    bindTxActions();
  }

  function bindTxActions() {
    document.querySelectorAll('.edit-tx').forEach(btn => {
      btn.onclick = () => showTransactionModal(state.transactions.find(t => t.id === btn.dataset.id));
    });
    document.querySelectorAll('.delete-tx').forEach(btn => {
      btn.onclick = () => confirmDeleteTransaction(btn.dataset.id);
    });
  }

  function confirmDeleteTransaction(id) {
    openModal('Delete Transaction', `
      <p>Are you sure you want to delete this transaction?</p>
      <div class="form-actions">
        <button class="btn-secondary" id="cancel-del">Cancel</button>
        <button class="btn-danger" id="confirm-del">Delete</button>
      </div>
    `, true);
    document.getElementById('cancel-del').onclick = closeModal;
    document.getElementById('confirm-del').onclick = () => {
      const tx = state.transactions.find(t => t.id === id);
      if (tx) {
        state.transactions = state.transactions.filter(t => t.id !== id);
        deletedTx = { tx, index: state.transactions.length };
        saveState();
        showUndoBar(tx);
        renderAll();
        toast('Transaction deleted', 'warning');
      }
      closeModal();
    };
  }

  function showUndoBar(tx) {
    const bar = document.getElementById('undo-bar');
    bar.classList.remove('hidden');
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => {
      bar.classList.add('hidden');
      deletedTx = null;
    }, 5000);
    document.getElementById('undo-btn').onclick = () => {
      if (deletedTx?.tx) {
        state.transactions.push(deletedTx.tx);
        saveState();
        renderAll();
        toast('Transaction restored', 'success');
      }
      bar.classList.add('hidden');
      deletedTx = null;
      clearTimeout(undoTimer);
    };
  }

  function populateFilters() {
    const catSel = document.getElementById('filter-category');
    const walSel = document.getElementById('filter-wallet');
    const tagSel = document.getElementById('filter-tag');
    if (!catSel) return;
    catSel.innerHTML = '<option value="">All Categories</option>' +
      state.categories.map(c => `<option value="${c.id}">${c.icon} ${c.name}</option>`).join('');
    walSel.innerHTML = '<option value="">All Wallets</option>' +
      state.wallets.map(w => `<option value="${w.id}">${w.icon} ${w.name}</option>`).join('');
    tagSel.innerHTML = '<option value="">All Tags</option>' +
      state.tags.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
  }

  // ─── Transaction modal ───────────────────────────────────────
  function showTransactionModal(existing = null) {
    const isEdit = !!existing;
    const tx = existing || {
      type: 'expense', amount: '', categoryId: state.categories[0]?.id,
      walletId: state.wallets[0]?.id, date: todayISO(), description: '', tags: [], receipt: null,
    };

    const catOpts = state.categories.map(c => `<option value="${c.id}" ${c.id === tx.categoryId ? 'selected' : ''}>${c.icon} ${c.name}</option>`).join('');
    const walOpts = state.wallets.map(w => `<option value="${w.id}" ${w.id === tx.walletId ? 'selected' : ''}>${w.icon} ${w.name}</option>`).join('');
    const tagChips = state.tags.map(tag => `
      <span class="tag-chip ${(tx.tags || []).includes(tag.id) ? 'selected' : ''}" data-id="${tag.id}" style="color:${tag.color}">${tag.name}</span>
    `).join('');

    openModal(isEdit ? 'Edit Transaction' : 'Add Transaction', `
      <div class="type-toggle">
        <button type="button" class="${tx.type === 'income' ? 'active income' : ''}" data-type="income">Income</button>
        <button type="button" class="${tx.type === 'expense' ? 'active expense' : ''}" data-type="expense">Expense</button>
      </div>
      <div class="form-group">
        <label>Amount</label>
        <input type="number" id="tx-amount" min="0" step="0.01" value="${tx.amount || ''}" placeholder="0.00">
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Category</label>
          <select id="tx-category">${catOpts}</select>
        </div>
        <div class="form-group">
          <label>Wallet</label>
          <select id="tx-wallet">${walOpts}</select>
        </div>
      </div>
      <div class="form-group">
        <label>Date</label>
        <input type="date" id="tx-date" value="${tx.date}">
      </div>
      <div class="form-group">
        <label>Description</label>
        <input type="text" id="tx-desc" value="${tx.description || ''}" placeholder="What was this for?">
      </div>
      <div class="form-group">
        <label>Tags</label>
        <div class="tag-picker" id="tx-tags">${tagChips}</div>
      </div>
      <div class="form-group">
        <label>Receipt (stored locally)</label>
        <input type="file" id="tx-receipt" accept="image/*">
        ${tx.receipt ? `<img class="receipt-preview" src="${tx.receipt}" alt="Receipt">` : ''}
      </div>
      <div class="form-actions">
        <button class="btn-secondary" id="tx-cancel">Cancel</button>
        <button class="btn-primary" id="tx-save">Save</button>
      </div>
    `);

    let selectedType = tx.type;
    let selectedTags = [...(tx.tags || [])];
    let receiptData = tx.receipt;

    document.querySelectorAll('.type-toggle button').forEach(b => {
      b.onclick = () => {
        selectedType = b.dataset.type;
        document.querySelectorAll('.type-toggle button').forEach(x => x.classList.remove('active', 'income', 'expense'));
        b.classList.add('active', selectedType);
      };
    });

    document.querySelectorAll('#tx-tags .tag-chip').forEach(chip => {
      chip.onclick = () => {
        const id = chip.dataset.id;
        if (selectedTags.includes(id)) selectedTags = selectedTags.filter(x => x !== id);
        else selectedTags.push(id);
        chip.classList.toggle('selected');
      };
    });

    document.getElementById('tx-receipt')?.addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 500000) { toast('Image too large (max 500KB)', 'error'); return; }
      const reader = new FileReader();
      reader.onload = () => { receiptData = reader.result; };
      reader.readAsDataURL(file);
    });

    document.getElementById('tx-cancel').onclick = closeModal;
    document.getElementById('tx-save').onclick = () => {
      const amount = parseFloat(document.getElementById('tx-amount').value);
      if (!amount || amount <= 0) { toast('Enter a valid amount', 'error'); return; }

      const newTx = {
        id: existing?.id || uid(),
        type: selectedType,
        amount,
        categoryId: document.getElementById('tx-category').value,
        walletId: document.getElementById('tx-wallet').value,
        date: document.getElementById('tx-date').value,
        description: document.getElementById('tx-desc').value,
        tags: selectedTags,
        receipt: receiptData,
        recurringId: existing?.recurringId || null,
        createdAt: existing?.createdAt || Date.now(),
      };

      if (isEdit) {
        const idx = state.transactions.findIndex(t => t.id === existing.id);
        state.transactions[idx] = newTx;
        toast('✏️ Transaction updated', 'success');
      } else {
        state.transactions.push(newTx);
        toast(`✅ ${selectedType === 'income' ? 'Income' : 'Expense'} added`, 'success');
        if (budgetPercent() >= 90) toast('⚠️ Budget nearly exhausted', 'warning');
      }
      saveState();
      checkAchievements();
      closeModal();
      renderAll();
    };
  }

  // ─── Budget modal ──────────────────────────────────────────────
  function showBudgetModal() {
    openModal('Monthly Budget', `
      <div class="form-group">
        <label>Budget Amount</label>
        <input type="number" id="budget-amount" value="${state.budget.monthly}" min="0">
      </div>
      <div class="form-actions">
        <button class="btn-secondary" id="budget-reset">Reset Spent Tracking</button>
        <button class="btn-primary" id="budget-save">Save Budget</button>
      </div>
    `, true);
    document.getElementById('budget-save').onclick = () => {
      state.budget.monthly = parseFloat(document.getElementById('budget-amount').value) || 0;
      state.budget.month = monthKey(new Date());
      saveState();
      renderBudgetCard();
      closeModal();
      toast('Budget updated', 'success');
    };
    document.getElementById('budget-reset').onclick = () => {
      state.budget.month = monthKey(new Date());
      saveState();
      toast('Budget month reset', 'success');
      closeModal();
      renderBudgetCard();
    };
  }

  // ─── Goals ───────────────────────────────────────────────────
  function renderGoals() {
    const grid = document.getElementById('goals-grid');
    if (!state.goals.length) {
      grid.innerHTML = '<p style="color:var(--text-muted)">Create your first savings goal!</p>';
      return;
    }
    grid.innerHTML = state.goals.map(g => {
      const pct = Math.min(100, (g.saved / g.target) * 100);
      const done = g.saved >= g.target;
      return `
        <div class="card goal-card ${done ? 'completed' : ''}">
          <h4>${g.icon || '🎯'} ${g.name}</h4>
          <p class="amount" style="margin:0.5rem 0">${formatMoney(g.saved, hideAmounts())} / ${formatMoney(g.target, hideAmounts())}</p>
          <div class="goal-progress"><div class="goal-progress-fill" style="width:${pct}%"></div></div>
          <div style="display:flex;gap:8px;margin-top:1rem">
            <button class="btn-secondary add-to-goal" data-id="${g.id}">+ Add Savings</button>
            <button class="btn-icon delete-goal" data-id="${g.id}">🗑️</button>
          </div>
          ${done ? '<p style="color:var(--success);margin-top:8px">🎉 Goal completed!</p>' : ''}
        </div>
      `;
    }).join('');

    document.querySelectorAll('.add-to-goal').forEach(btn => {
      btn.onclick = () => {
        const amount = prompt('Amount to add toward goal:');
        if (!amount) return;
        const g = state.goals.find(x => x.id === btn.dataset.id);
        if (g) {
          g.saved += parseFloat(amount);
          if (g.saved >= g.target) toast('🎉 Goal completed!', 'success');
          saveState();
          checkAchievements();
          renderGoals();
          renderGoalsMini();
        }
      };
    });
    document.querySelectorAll('.delete-goal').forEach(btn => {
      btn.onclick = () => {
        state.goals = state.goals.filter(g => g.id !== btn.dataset.id);
        saveState();
        renderGoals();
      };
    });
  }

  function showGoalModal() {
    openModal('New Savings Goal', `
      <div class="form-group"><label>Goal Name</label><input id="goal-name" placeholder="e.g. Laptop"></div>
      <div class="form-group"><label>Target Amount</label><input type="number" id="goal-target" min="1"></div>
      <div class="form-group"><label>Already Saved</label><input type="number" id="goal-saved" value="0" min="0"></div>
      <div class="form-group"><label>Icon (emoji)</label><input id="goal-icon" value="🎯" maxlength="4"></div>
      <button class="btn-primary" id="goal-save" style="width:100%">Create Goal</button>
    `);
    document.getElementById('goal-save').onclick = () => {
      const name = document.getElementById('goal-name').value.trim();
      const target = parseFloat(document.getElementById('goal-target').value);
      if (!name || !target) { toast('Fill all fields', 'error'); return; }
      state.goals.push({
        id: uid(), name, target,
        saved: parseFloat(document.getElementById('goal-saved').value) || 0,
        icon: document.getElementById('goal-icon').value || '🎯',
      });
      saveState();
      closeModal();
      renderGoals();
      renderGoalsMini();
      toast('Goal created', 'success');
    };
  }

  // ─── Recurring ─────────────────────────────────────────────────
  function renderRecurring() {
    const list = document.getElementById('recurring-list');
    if (!state.recurring.length) {
      list.innerHTML = '<p style="color:var(--text-muted)">No recurring rules. Add rent, subscriptions, etc.</p>';
      return;
    }
    list.innerHTML = state.recurring.map(r => {
      const cat = state.categories.find(c => c.id === r.categoryId);
      return `
        <div class="recurring-item">
          <div>
            <strong>${r.name}</strong> <span class="recurring-badge">${r.frequency.toUpperCase()}</span>
            <p style="font-size:0.85rem;color:var(--text-muted)">${cat?.icon} ${cat?.name} · ${formatMoney(r.amount, hideAmounts())}</p>
          </div>
          <div>
            <button class="btn-icon edit-rec" data-id="${r.id}">✏️</button>
            <button class="btn-icon del-rec" data-id="${r.id}">🗑️</button>
          </div>
        </div>
      `;
    }).join('');

    document.querySelectorAll('.del-rec').forEach(b => {
      b.onclick = () => {
        state.recurring = state.recurring.filter(r => r.id !== b.dataset.id);
        saveState();
        renderRecurring();
      };
    });
    document.querySelectorAll('.edit-rec').forEach(b => {
      b.onclick = () => showRecurringModal(state.recurring.find(r => r.id === b.dataset.id));
    });
  }

  function showRecurringModal(existing = null) {
    const r = existing || { name: '', type: 'expense', amount: '', frequency: 'monthly', categoryId: 'bills', walletId: 'bank', description: '', active: true };
    const catOpts = state.categories.map(c => `<option value="${c.id}">${c.icon} ${c.name}</option>`).join('');
    const walOpts = state.wallets.map(w => `<option value="${w.id}">${w.icon} ${w.name}</option>`).join('');

    openModal(existing ? 'Edit Recurring' : 'Add Recurring', `
      <div class="form-group"><label>Name</label><input id="rec-name" value="${r.name}"></div>
      <div class="form-group"><label>Type</label>
        <select id="rec-type"><option value="expense" ${r.type==='expense'?'selected':''}>Expense</option><option value="income" ${r.type==='income'?'selected':''}>Income</option></select>
      </div>
      <div class="form-group"><label>Amount</label><input type="number" id="rec-amount" value="${r.amount}"></div>
      <div class="form-group"><label>Frequency</label>
        <select id="rec-freq"><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly" selected>Monthly</option></select>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Category</label><select id="rec-cat">${catOpts}</select></div>
        <div class="form-group"><label>Wallet</label><select id="rec-wallet">${walOpts}</select></div>
      </div>
      <button class="btn-primary" id="rec-save" style="width:100%">Save</button>
    `);
    if (existing) document.getElementById('rec-freq').value = r.frequency;

    document.getElementById('rec-save').onclick = () => {
      const item = {
        id: existing?.id || uid(),
        name: document.getElementById('rec-name').value,
        type: document.getElementById('rec-type').value,
        amount: parseFloat(document.getElementById('rec-amount').value),
        frequency: document.getElementById('rec-freq').value,
        categoryId: document.getElementById('rec-cat').value,
        walletId: document.getElementById('rec-wallet').value,
        description: document.getElementById('rec-name').value,
        active: true,
        lastRun: existing?.lastRun || null,
      };
      if (existing) {
        const i = state.recurring.findIndex(x => x.id === existing.id);
        state.recurring[i] = item;
      } else state.recurring.push(item);
      saveState();
      processRecurring();
      closeModal();
      renderRecurring();
      toast('Recurring rule saved', 'success');
    };
  }

  // ─── Calendar ──────────────────────────────────────────────────
  function renderCalendar() {
    document.getElementById('cal-month-year').textContent =
      new Date(calYear, calMonth).toLocaleString('default', { month: 'long', year: 'numeric' });

    const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    document.querySelector('.calendar-weekdays').innerHTML =
      weekdays.map(d => `<div>${d}</div>`).join('');

    const first = new Date(calYear, calMonth, 1);
    const last = new Date(calYear, calMonth + 1, 0);
    const startPad = first.getDay();
    const days = last.getDate();

    const byDate = {};
    state.transactions.forEach(t => {
      if (!t.date.startsWith(`${calYear}-${String(calMonth + 1).padStart(2, '0')}`)) return;
      if (!byDate[t.date]) byDate[t.date] = { income: 0, expense: 0 };
      if (t.type === 'income') byDate[t.date].income += t.amount;
      else byDate[t.date].expense += t.amount;
    });

    const maxExp = Math.max(1, ...Object.values(byDate).map(d => d.expense));
    let html = '';
    for (let i = 0; i < startPad; i++) html += '<div class="cal-day other-month"></div>';

    for (let d = 1; d <= days; d++) {
      const key = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const data = byDate[key];
      const high = data && data.expense >= maxExp * 0.7;
      const cls = [
        'cal-day',
        high ? 'high-spend' : '',
        data?.income ? 'income-day' : '',
        data?.expense ? 'expense-day' : '',
      ].filter(Boolean).join(' ');
      html += `<div class="${cls}" data-date="${key}">
        ${d}
        ${data ? '<span class="cal-dot"></span>' : ''}
      </div>`;
    }
    document.getElementById('calendar-grid').innerHTML = html;

    document.querySelectorAll('.cal-day[data-date]').forEach(day => {
      day.onclick = () => showCalendarDay(day.dataset.date, day);
    });
  }

  function showCalendarDay(date, el) {
    document.querySelectorAll('.cal-day').forEach(d => d.classList.remove('selected'));
    el?.classList.add('selected');
    const txs = state.transactions.filter(t => t.date === date);
    const income = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

    document.getElementById('calendar-detail').innerHTML = `
      <h4>${formatDate(date)}</h4>
      <p>Income: <strong class="amount" style="color:var(--income)">${formatMoney(income, hideAmounts())}</strong> ·
         Expense: <strong class="amount" style="color:var(--expense)">${formatMoney(expense, hideAmounts())}</strong></p>
      <div class="transaction-list" style="margin-top:1rem">
        ${txs.length ? txs.map(renderTransactionItem).join('') : '<p style="color:var(--text-muted)">No transactions</p>'}
      </div>
    `;
    bindTxActions();
  }

  // ─── Charts (Canvas) ───────────────────────────────────────────
  function renderCharts() {
    drawPieChart();
    drawBarChart();
    drawTrendChart();
    drawIncomeExpenseChart();
    drawWalletChart();
    renderPrediction();
    drawMiniChart();
  }

  function getChartColors(n) {
    const palette = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16'];
    return Array.from({ length: n }, (_, i) => palette[i % palette.length]);
  }

  function setupCanvas(id) {
    const canvas = document.getElementById(id);
    if (!canvas) return null;
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = (canvas.height || 200) * dpr;
    canvas.style.width = rect.width + 'px';
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    return { canvas, ctx, w: rect.width, h: canvas.height / dpr };
  }

  function drawPieChart() {
    const setup = setupCanvas('chart-pie');
    if (!setup) return;
    const { ctx, w, h } = setup;
    const expenses = totalsForMonth().txs.filter(t => t.type === 'expense');
    const byCat = {};
    expenses.forEach(t => { byCat[t.categoryId] = (byCat[t.categoryId] || 0) + t.amount; });
    const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    if (!entries.length) { ctx.fillStyle = '#94a3b8'; ctx.fillText('No data', w / 2 - 20, h / 2); return; }

    const total = entries.reduce((s, e) => s + e[1], 0);
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - 20;
    let angle = -Math.PI / 2;
    const colors = getChartColors(entries.length);

    entries.forEach(([catId, val], i) => {
      const slice = (val / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, angle, angle + slice);
      ctx.closePath();
      ctx.fillStyle = colors[i];
      ctx.fill();
      angle += slice;
    });
  }

  function drawBarChart() {
    const setup = setupCanvas('chart-bars');
    if (!setup) return;
    const { ctx, w, h } = setup;
    const expenses = totalsForMonth().txs.filter(t => t.type === 'expense');
    const byCat = {};
    expenses.forEach(t => { byCat[t.categoryId] = (byCat[t.categoryId] || 0) + t.amount; });
    const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 6);
    if (!entries.length) return;

    const max = Math.max(...entries.map(e => e[1]));
    const barW = (w - 40) / entries.length - 8;
    const colors = getChartColors(entries.length);

    entries.forEach(([id, val], i) => {
      const barH = (val / max) * (h - 50);
      const x = 30 + i * (barW + 8);
      const cat = state.categories.find(c => c.id === id);
      ctx.fillStyle = colors[i];
      ctx.fillRect(x, h - 30 - barH, barW, barH);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px sans-serif';
      ctx.fillText((cat?.name || '').slice(0, 6), x, h - 8);
    });
  }

  function drawTrendChart() {
    const setup = setupCanvas('chart-trend');
    if (!setup) return;
    const { ctx, w, h } = setup;
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      months.push({ key: monthKey(d), label: d.toLocaleString('default', { month: 'short' }) });
    }
    const expenses = months.map(m => totalsForMonth(m.key).expense);
    const max = Math.max(1, ...expenses);
    const step = (w - 40) / (months.length - 1);

    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    months.forEach((m, i) => {
      const x = 20 + i * step;
      const y = h - 30 - (expenses[i] / max) * (h - 50);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    months.forEach((m, i) => {
      const x = 20 + i * step;
      const y = h - 30 - (expenses[i] / max) * (h - 50);
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px sans-serif';
      ctx.fillText(m.label, x - 10, h - 8);
    });
  }

  function drawIncomeExpenseChart() {
    const setup = setupCanvas('chart-income-expense');
    if (!setup) return;
    const { ctx, w, h } = setup;
    const { income, expense } = totalsForMonth();
    const max = Math.max(income, expense, 1);
    const barW = 60;
    const x1 = w / 2 - barW - 20, x2 = w / 2 + 20;

    [{ val: income, color: '#10b981', x: x1, label: 'Income' },
     { val: expense, color: '#f43f5e', x: x2, label: 'Expense' }].forEach(b => {
      const barH = (b.val / max) * (h - 50);
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, h - 30 - barH, barW, barH);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px sans-serif';
      ctx.fillText(b.label, b.x + 8, h - 8);
    });
  }

  function drawWalletChart() {
    const setup = setupCanvas('chart-wallets');
    if (!setup) return;
    const { ctx, w, h } = setup;
    const balances = state.wallets.map(w => ({ name: w.name, bal: Math.abs(walletBalance(w.id)) }));
    const max = Math.max(1, ...balances.map(b => b.bal));
    const barW = (w - 40) / balances.length - 6;
    balances.forEach((b, i) => {
      const barH = (b.bal / max) * (h - 40);
      const x = 20 + i * (barW + 6);
      ctx.fillStyle = getChartColors(balances.length)[i];
      ctx.fillRect(x, h - 25 - barH, barW, barH);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '9px sans-serif';
      ctx.fillText(b.name.slice(0, 5), x, h - 6);
    });
  }

  function drawMiniChart() {
    const setup = setupCanvas('mini-chart');
    if (!setup) return;
    const { ctx, w, h } = setup;
    const last7 = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const exp = state.transactions.filter(t => t.date === key && t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      last7.push(exp);
    }
    const max = Math.max(1, ...last7);
    const step = w / 7;
    ctx.strokeStyle = 'var(--accent)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    last7.forEach((v, i) => {
      const x = i * step + step / 2;
      const y = h - 10 - (v / max) * (h - 20);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  function renderPrediction() {
    const p = getPredictions();
    document.getElementById('prediction-content').innerHTML = `
      <div class="pred-item"><span>Projected monthly spending</span><strong class="amount">${formatMoney(p.projectedExpense, hideAmounts())}</strong></div>
      <div class="pred-item"><span>Estimated savings</span><strong class="amount" style="color:${p.projectedSavings >= 0 ? 'var(--success)' : 'var(--danger)'}">${formatMoney(p.projectedSavings, hideAmounts())}</strong></div>
      <div class="pred-item"><span>Daily average spend</span><strong class="amount">${formatMoney(p.dailyAvg, hideAmounts())}</strong></div>
      <div class="pred-item"><span>Trend</span><strong>${p.trend === 'rising' ? '📈 Rising' : '📉 Falling'}</strong></div>
      <div class="pred-item"><span>Days left in month</span><strong>${p.daysLeft}</strong></div>
    `;
  }

  // ─── Reports ───────────────────────────────────────────────────
  function renderReport() {
    const monthInput = document.getElementById('report-month');
    if (!monthInput.value) monthInput.value = monthKey(new Date());
    const key = monthInput.value;
    const { income, expense, txs } = totalsForMonth(key);
    const savings = income - expense;
    const expenses = txs.filter(t => t.type === 'expense');
    const biggest = expenses.sort((a, b) => b.amount - a.amount)[0];
    const byCat = {};
    expenses.forEach(t => { byCat[t.categoryId] = (byCat[t.categoryId] || 0) + t.amount; });

    document.getElementById('report-content').innerHTML = `
      <h3>Report: ${key}</h3>
      <div class="report-stat"><span>Total Earned</span><strong class="amount">${formatMoney(income, hideAmounts())}</strong></div>
      <div class="report-stat"><span>Total Spent</span><strong class="amount">${formatMoney(expense, hideAmounts())}</strong></div>
      <div class="report-stat"><span>Net Savings</span><strong class="amount">${formatMoney(savings, hideAmounts())}</strong></div>
      <div class="report-stat"><span>Biggest Expense</span><strong>${biggest ? `${biggest.description || '—'} (${formatMoney(biggest.amount, hideAmounts())})` : '—'}</strong></div>
      <div class="report-category">
        <h4>Category Breakdown</h4>
        ${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([id, amt]) => {
          const c = state.categories.find(x => x.id === id);
          return `<div class="cat-row"><span>${c?.icon} ${c?.name}</span><span class="amount">${formatMoney(amt, hideAmounts())}</span></div>`;
        }).join('') || '<p>No expenses</p>'}
      </div>
    `;
  }

  function exportCSV() {
    const key = document.getElementById('report-month').value || monthKey(new Date());
    const txs = state.transactions.filter(t => t.date.startsWith(key));
    const header = 'Date,Type,Amount,Category,Wallet,Description,Tags\n';
    const rows = txs.map(t => {
      const cat = state.categories.find(c => c.id === t.categoryId)?.name || '';
      const wal = state.wallets.find(w => w.id === t.walletId)?.name || '';
      return `${t.date},${t.type},${t.amount},${cat},${wal},"${(t.description || '').replace(/"/g, '""')}","${(t.tags || []).join(';')}"`;
    }).join('\n');
    downloadFile(`expense-report-${key}.csv`, header + rows, 'text/csv');
    toast('CSV exported', 'success');
  }

  function exportReportJSON() {
    const key = document.getElementById('report-month').value || monthKey(new Date());
    const data = { month: key, ...totalsForMonth(key), generatedAt: new Date().toISOString() };
    downloadFile(`report-${key}.json`, JSON.stringify(data, null, 2), 'application/json');
    toast('JSON report exported', 'success');
  }

  function printReport() {
    const content = document.getElementById('report-content').innerHTML;
    const printEl = document.getElementById('print-report');
    printEl.innerHTML = `<h1>Smart Expense Tracker</h1>${content}`;
    window.print();
  }

  function downloadFile(name, content, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name;
    a.click();
  }

  // ─── Settings managers ─────────────────────────────────────────
  function renderManagers() {
    document.getElementById('wallets-manager').innerHTML = state.wallets.map(w => `
      <div class="manager-item">
        <span>${w.icon} ${w.name} — <span class="amount">${formatMoney(walletBalance(w.id), hideAmounts())}</span></span>
        ${w.id.length > 10 ? `<button class="btn-icon del-wallet" data-id="${w.id}">🗑️</button>` : ''}
      </div>
    `).join('');

    document.getElementById('categories-manager').innerHTML = state.categories.map(c => `
      <div class="manager-item">
        <span>${c.icon} ${c.name}</span>
        ${c.deletable === true ? `<button class="btn-icon del-cat" data-id="${c.id}">🗑️</button>` : ''}
      </div>
    `).join('');

    document.getElementById('tags-manager').innerHTML = state.tags.map(t => `
      <div class="manager-item">
        <span class="tx-tag" style="background:${t.color}33;color:${t.color}">${t.name}</span>
        <button class="btn-icon del-tag" data-id="${t.id}">🗑️</button>
      </div>
    `).join('');

    document.querySelectorAll('.del-wallet').forEach(b => {
      b.onclick = () => {
        if (state.transactions.some(t => t.walletId === b.dataset.id)) { toast('Wallet has transactions', 'error'); return; }
        state.wallets = state.wallets.filter(w => w.id !== b.dataset.id);
        saveState();
        renderManagers();
      };
    });
    document.querySelectorAll('.del-cat').forEach(b => {
      b.onclick = () => {
        state.categories = state.categories.filter(c => c.id !== b.dataset.id);
        saveState();
        renderManagers();
        populateFilters();
      };
    });
    document.querySelectorAll('.del-tag').forEach(b => {
      b.onclick = () => {
        state.tags = state.tags.filter(t => t.id !== b.dataset.id);
        saveState();
        renderManagers();
      };
    });
  }

  // ─── Backup ────────────────────────────────────────────────────
  function exportBackup() {
    const backup = {
      version: 1,
      exportedAt: new Date().toISOString(),
      pin: getPin(),
      data: state,
    };
    downloadFile(`smart-expense-backup-${Date.now()}.json`, JSON.stringify(backup, null, 2), 'application/json');
    toast('💾 Backup created', 'success');
  }

  function importBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const backup = JSON.parse(reader.result);
        if (!backup.data) throw new Error('Invalid backup');
        if (!confirm('Import will replace all current data. Continue?')) return;
        state = { ...defaultState(), ...backup.data };
        if (backup.pin) localStorage.setItem(PIN_KEY, backup.pin);
        saveState();
        applySettings();
        renderAll();
        toast('Backup restored successfully', 'success');
      } catch {
        toast('Invalid backup file', 'error');
      }
    };
    reader.readAsText(file);
  }

  // ─── Widget drag & drop ────────────────────────────────────────
  function initWidgetDrag() {
    const grid = document.getElementById('widgets-grid');
    let dragged = null;

    grid.querySelectorAll('.widget').forEach(w => {
      w.addEventListener('dragstart', () => { dragged = w; w.classList.add('dragging'); });
      w.addEventListener('dragend', () => {
        w.classList.remove('dragging');
        const order = [...grid.querySelectorAll('.widget')].map(x => x.dataset.widget);
        state.settings.widgetOrder = order;
        saveState();
      });
      w.addEventListener('dragover', e => {
        e.preventDefault();
        const after = [...grid.querySelectorAll('.widget:not(.dragging)')].find(widget => {
          const box = widget.getBoundingClientRect();
          return e.clientY < box.top + box.height / 2;
        });
        if (after) grid.insertBefore(dragged, after);
        else grid.appendChild(dragged);
      });
    });
  }

  // ─── PWA ───────────────────────────────────────────────────────
  function initPWA() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    let deferredPrompt;
    window.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      deferredPrompt = e;
      const btn = document.getElementById('install-pwa');
      btn.hidden = false;
      btn.onclick = async () => {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        btn.hidden = true;
      };
    });
  }

  // ─── Render all ────────────────────────────────────────────────
  function renderAll() {
    renderSummaryCards();
    renderBudgetCard();
    renderInsights();
    renderHeatmap();
    renderAchievements();
    renderGoalsMini();
    populateFilters();
    renderTransactionLists();
    renderGoals();
    renderRecurring();
    drawMiniChart();
    document.getElementById('top-date').textContent = new Date().toLocaleDateString(undefined, {
      weekday: 'long', month: 'long', day: 'numeric',
    });
  }

  // ─── Init ──────────────────────────────────────────────────────
  function init() {
    buildNav();
    renderPinKeypad();

    // Loading screen
    setTimeout(() => {
      document.getElementById('loading-screen').classList.add('fade-out');
      setTimeout(() => document.getElementById('loading-screen').remove(), 600);
    }, 2000);

    if (!getPin()) {
      showPinScreen('setup');
    } else {
      showPinScreen('unlock');
    }

    // Events
    document.getElementById('modal-close').onclick = closeModal;
    document.getElementById('modal-overlay').onclick = e => {
      if (e.target.id === 'modal-overlay') closeModal();
    };

    document.getElementById('menu-toggle').onclick = () => {
      document.getElementById('sidebar').classList.toggle('open');
      let backdrop = document.querySelector('.sidebar-backdrop');
      if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.className = 'sidebar-backdrop';
        backdrop.onclick = closeSidebarMobile;
        document.body.appendChild(backdrop);
      }
      backdrop.classList.toggle('visible');
    };

    document.getElementById('lock-btn').onclick = () => showPinScreen('unlock');
    document.getElementById('privacy-toggle').onclick = () => {
      state.settings.privacyOn = !state.settings.privacyOn;
      saveState();
      applySettings();
      toast(state.settings.privacyOn ? 'Privacy mode on' : 'Privacy mode off');
    };

    document.getElementById('theme-cycle').onclick = () => {
      const themes = ['minimal', 'neon', 'glass', 'cyber'];
      const i = (themes.indexOf(state.settings.theme) + 1) % themes.length;
      state.settings.theme = themes[i];
      saveState();
      applySettings();
      toast(`Theme: ${themes[i]}`);
    };

    document.getElementById('fab').onclick = () => showTransactionModal();

    document.getElementById('pin-forgot').onclick = () => {
      if (confirm('This will erase ALL data and PIN. Continue?')) {
        localStorage.clear();
        location.reload();
      }
    };

    document.getElementById('change-pin-btn').onclick = () => {
      closeModal();
      window._pinVerified = false;
      showPinScreen('change');
    };

    document.querySelectorAll('#color-mode-toggle button').forEach(b => {
      b.onclick = () => {
        state.settings.colorMode = b.dataset.mode;
        saveState();
        applySettings();
      };
    });

    document.querySelectorAll('#theme-picker button').forEach(b => {
      b.onclick = () => {
        state.settings.theme = b.dataset.theme;
        saveState();
        applySettings();
      };
    });

    document.getElementById('currency-select').onchange = e => {
      state.settings.currency = e.target.value;
      saveState();
      renderAll();
    };

    document.getElementById('privacy-blur').onchange = e => {
      state.settings.privacyBlur = e.target.checked;
      saveState();
      applySettings();
    };
    document.getElementById('privacy-hide').onchange = e => {
      state.settings.privacyHide = e.target.checked;
      saveState();
      applySettings();
    };

    ['search-input', 'filter-type', 'filter-category', 'filter-wallet', 'filter-date-from', 'filter-date-to', 'filter-tag'].forEach(id => {
      document.getElementById(id)?.addEventListener('input', renderTransactionLists);
      document.getElementById(id)?.addEventListener('change', renderTransactionLists);
    });

    document.getElementById('smart-entry')?.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.value.trim()) {
        const parsed = parseSmartEntry(e.target.value);
        if (parsed.amount > 0) {
          state.transactions.push({
            id: uid(), ...parsed,
            walletId: state.wallets[0]?.id,
            tags: [], receipt: null, createdAt: Date.now(),
          });
          saveState();
          e.target.value = '';
          renderAll();
          checkAchievements();
          toast('⚡ Quick entry added!', 'success');
        } else toast('Could not parse amount', 'error');
      }
    });

    document.getElementById('add-goal-btn').onclick = showGoalModal;
    document.getElementById('add-recurring-btn').onclick = () => showRecurringModal();
    document.getElementById('report-month').onchange = renderReport;
    document.getElementById('export-csv').onclick = exportCSV;
    document.getElementById('export-json-report').onclick = exportReportJSON;
    document.getElementById('export-print').onclick = printReport;
    document.getElementById('backup-btn').onclick = exportBackup;
    document.getElementById('restore-btn').onclick = () => document.getElementById('restore-file').click();
    document.getElementById('restore-file').onchange = e => {
      if (e.target.files[0]) importBackup(e.target.files[0]);
    };

    document.getElementById('add-wallet-btn').onclick = () => {
      const name = prompt('Wallet name:');
      const icon = prompt('Icon (emoji):', '💳') || '💳';
      if (name) {
        state.wallets.push({ id: uid(), name, icon, type: 'custom' });
        saveState();
        renderManagers();
        populateFilters();
      }
    };

    document.getElementById('add-category-btn').onclick = () => {
      const name = prompt('Category name:');
      const icon = prompt('Icon (emoji):', '📁') || '📁';
      if (name) {
        state.categories.push({ id: uid(), name, icon, deletable: true });
        saveState();
        renderManagers();
        populateFilters();
      }
    };

    document.getElementById('add-tag-btn').onclick = () => {
      const name = prompt('Tag name:');
      const colors = ['#3b82f6', '#8b5cf6', '#22c55e', '#ef4444', '#f59e0b'];
      if (name) {
        state.tags.push({ id: uid(), name, color: colors[Math.floor(Math.random() * colors.length)] });
        saveState();
        renderManagers();
        populateFilters();
      }
    };

    document.getElementById('cal-prev').onclick = () => {
      calMonth--;
      if (calMonth < 0) { calMonth = 11; calYear--; }
      renderCalendar();
    };
    document.getElementById('cal-next').onclick = () => {
      calMonth++;
      if (calMonth > 11) { calMonth = 0; calYear++; }
      renderCalendar();
    };

    initWidgetDrag();
    initPWA();
    navigate('dashboard');

    if (!state.initialized) {
      state.initialized = true;
      saveState();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
