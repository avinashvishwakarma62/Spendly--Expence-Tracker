# Spendly — Expense Tracker

A premium, responsive, local-first personal expense tracker. No account, backend, or cloud database required.

## Features

- Dashboard with balance, income, expenses, cash flow and spending by category
- Add, edit, delete, search and filter transactions
- Income and expense categories, payment methods and dates
- Monthly overall and category budgets with progress warnings
- Analytics, monthly comparisons, spending insights and top categories
- Savings goals with progress and manual contributions
- Light, dark and system themes
- CSV transaction export
- Full JSON backup and restore
- Opening balance setting
- Demo data
- Responsive desktop, tablet and mobile layouts
- Data stored in the browser's IndexedDB database

## Run locally

**Recommended:** use a local static server so browser storage behaves consistently.

### Option A: Python

1. Extract the ZIP.
2. Open a terminal in the extracted `spendly-expense-tracker` folder.
3. Run:

   ```bash
   python -m http.server 8000
   ```

4. Open `http://localhost:8000` in your browser.

### Option B: VS Code

1. Open the extracted folder in VS Code.
2. Install the **Live Server** extension if you don't have it.
3. Right-click `index.html` and choose **Open with Live Server**.

You can also try opening `index.html` directly in a modern browser. A local server is recommended.

## Data and privacy

- Transaction data is stored locally in IndexedDB in the current browser profile.
- The theme preference is stored in localStorage.
- There is no remote API, server, account, or automatic sync.
- Clearing browser/site data can permanently erase app data. Export a JSON backup regularly.
- JSON backups contain financial information. Keep them somewhere private.
- Data does not automatically sync between devices or browser profiles.

## Backup and restore

Go to **Settings → Backup & restore**:
- **Export JSON** downloads transactions, categories, budgets, goals and settings.
- **Restore backup** replaces current Spendly data with a validated Spendly JSON backup.
- **Export CSV** downloads transactions in spreadsheet-friendly format.

## Notes

- All transaction amounts are stored as integer paise to reduce floating-point rounding errors.
- The opening balance is a starting point, not income.
- Savings-goal contributions update the goal tracker only; record actual transactions separately if you want them reflected in your available balance.
- Budget progress is based on recorded expense transactions for the selected month.
- This app is for personal tracking and is not a bank connection or financial advice service.

## Project files

- `index.html` — page structure and dialogs
- `styles.css` — responsive design and themes
- `app.js` — IndexedDB, calculations, charts, forms, exports and UI behavior
