/* Spendly — local-first personal expense tracker */
(() => {
  "use strict";
  const DB_NAME = "spendly-local-db", DB_VERSION = 2;
  const DEFAULT_CATEGORIES = [
    {id:"food",name:"Food & dining",type:"expense",icon:"☕",color:"#28a982",isDefault:true},
    {id:"transport",name:"Transport",type:"expense",icon:"↗",color:"#6e8ce5",isDefault:true},
    {id:"shopping",name:"Shopping",type:"expense",icon:"◇",color:"#e7a34d",isDefault:true},
    {id:"bills",name:"Bills & utilities",type:"expense",icon:"⌁",color:"#9b82db",isDefault:true},
    {id:"health",name:"Health",type:"expense",icon:"✚",color:"#e17a85",isDefault:true},
    {id:"education",name:"Education",type:"expense",icon:"▤",color:"#5aabc8",isDefault:true},
    {id:"entertainment",name:"Entertainment",type:"expense",icon:"♫",color:"#d38bb7",isDefault:true},
    {id:"personal",name:"Personal care",type:"expense",icon:"✦",color:"#c3a45e",isDefault:true},
    {id:"other-expense",name:"Other expense",type:"expense",icon:"•",color:"#8b99aa",isDefault:true},
    {id:"salary",name:"Salary",type:"income",icon:"↙",color:"#28a982",isDefault:true},
    {id:"pocket-money",name:"Pocket money",type:"income",icon:"₹",color:"#6e8ce5",isDefault:true},
    {id:"freelance",name:"Freelance",type:"income",icon:"✧",color:"#e7a34d",isDefault:true},
    {id:"other-income",name:"Other income",type:"income",icon:"＋",color:"#9b82db",isDefault:true}
  ];
  const COLORS = ["#28a982","#6e8ce5","#e7a34d","#9b82db","#e17a85","#5aabc8","#d38bb7","#c3a45e","#8b99aa","#4fbdc0"];
  const $ = (id) => document.getElementById(id);
  const state = { db:null, month:"", page:"dashboard", txType:"expense", settings:{theme:"light",currency:"INR",openingBalance:0}, transactions:[], categories:[], budgets:[], goals:[], loans:[] };
  const fmt = (amount, compact=false) => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:amount%100===0?0:2,notation:compact && Math.abs(amount)>=100000?"compact":"standard"}).format((Number(amount)||0)/100);
  const rupees = (n) => Math.round(Number(n)*100);
  const fromPaise = (n) => (Number(n)||0)/100;
  const id = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const currentMonth = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`; };
  state.month = currentMonth();
  const today = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
  const monthLabel = (ym) => { const [y,m]=ym.split("-").map(Number); return new Date(y,m-1,1).toLocaleDateString("en-IN",{month:"long",year:"numeric"}); };
  const dateLabel = (date, opts={day:"numeric",month:"short",year:"numeric"}) => date ? new Date(`${date}T12:00:00`).toLocaleDateString("en-IN",opts) : "—";
  const escapeHtml = (s) => String(s??"").replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const category = (catId) => state.categories.find(c=>c.id===catId) || {id:catId,name:"Uncategorized",icon:"•",color:"#8b99aa",type:"expense"};
  const monthOf = (date) => String(date||"").slice(0,7);
  const isSelectedMonth = (t) => monthOf(t.date)===state.month;
  const sum = (arr, fn) => arr.reduce((n,x)=>n+fn(x),0);
  const txForMonth = (month=state.month) => state.transactions.filter(t=>monthOf(t.date)===month);
  const income = (arr) => sum(arr.filter(t=>t.type==="income"),t=>t.amount);
  const expenses = (arr) => sum(arr.filter(t=>t.type==="expense"),t=>t.amount);
  const openDB = () => new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB_NAME,DB_VERSION);
    request.onupgradeneeded=()=>{const db=request.result;
      if(!db.objectStoreNames.contains("transactions")){const s=db.createObjectStore("transactions",{keyPath:"id"});s.createIndex("date","date");s.createIndex("type","type");}
      if(!db.objectStoreNames.contains("categories"))db.createObjectStore("categories",{keyPath:"id"});
      if(!db.objectStoreNames.contains("budgets")){const s=db.createObjectStore("budgets",{keyPath:"id"});s.createIndex("month","month");}
      if(!db.objectStoreNames.contains("goals"))db.createObjectStore("goals",{keyPath:"id"});
      if(!db.objectStoreNames.contains("loans"))db.createObjectStore("loans",{keyPath:"id"});
      if(!db.objectStoreNames.contains("meta"))db.createObjectStore("meta",{keyPath:"key"});
    };
    request.onsuccess=()=>resolve(request.result); request.onerror=()=>reject(request.error);
  });
  const req = (request) => new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
  async function getAll(store){return req(state.db.transaction(store,"readonly").objectStore(store).getAll());}
  async function put(store,value){return req(state.db.transaction(store,"readwrite").objectStore(store).put(value));}
  async function del(store,key){return req(state.db.transaction(store,"readwrite").objectStore(store).delete(key));}
  async function clearStore(store){return req(state.db.transaction(store,"readwrite").objectStore(store).clear());}
  async function getMeta(key,fallback){const value=await req(state.db.transaction("meta","readonly").objectStore("meta").get(key));return value?value.value:fallback;}
  async function setMeta(key,value){return put("meta",{key,value});}
  async function refresh(){
    [state.transactions,state.categories,state.budgets,state.goals,state.loans]=await Promise.all([getAll("transactions"),getAll("categories"),getAll("budgets"),getAll("goals"),getAll("loans")]);
    state.settings=await getMeta("settings",state.settings);
    if(!state.categories.length){for(const c of DEFAULT_CATEGORIES)await put("categories",c);state.categories=await getAll("categories");}
    if(!$("globalMonth").value)$("globalMonth").value=state.month;
    renderAll();
  }
  function toast(message,type="success"){
    const el=document.createElement("div");el.className=`toast ${type==="error"?"error":""}`;el.innerHTML=`<span class="toast-mark">${type==="error"?"!":"✓"}</span><span>${escapeHtml(message)}</span>`;$("toastRegion").appendChild(el);setTimeout(()=>el.remove(),3400);
  }
  function showModal(modalId){$(modalId).classList.remove("hidden");document.body.style.overflow="hidden";const first=$(modalId).querySelector("input:not([type=hidden]),select");if(first)setTimeout(()=>first.focus(),40);}
  function hideModal(modalId){$(modalId).classList.add("hidden");if(!document.querySelector(".modal-backdrop:not(.hidden)"))document.body.style.overflow="";}
  function setPage(page){
    state.page=page;document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id===`page-${page}`));
    document.querySelectorAll(".nav-item[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
    const names={dashboard:"Overview",transactions:"Transactions",budgets:"Budgets",analytics:"Analytics",goals:"Savings goals",loans:"Udhar Khata",settings:"Settings"};$("pageCrumb").textContent=names[page]||"Overview";
    $("sidebar").classList.remove("open");window.scrollTo({top:0,behavior:"smooth"});renderAll();
  }
  function applyTheme(theme){
    const chosen=theme==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):theme;
    document.body.classList.toggle("dark",chosen==="dark");$("themeToggle").textContent=chosen==="dark"?"☀":"☾";$("themeSelect").value=theme;
    try{localStorage.setItem("spendly-theme",theme);}catch{}
    if(state.settings)state.settings.theme=theme;
  }
  function addCategoryOptions(select,type,includeAll=false){
    const selected=select.value;select.innerHTML=includeAll?'<option value="all">All categories</option>':"";
    state.categories.filter(c=>c.type===type || type==="any").forEach(c=>{const o=document.createElement("option");o.value=c.id;o.textContent=`${c.icon}  ${c.name}`;select.appendChild(o);});
    if([...select.options].some(o=>o.value===selected))select.value=selected;
  }
  function updateCategorySelectors(){
    addCategoryOptions($("txCategory"),state.txType);
    addCategoryOptions($("txCategoryFilter"),"any",true);
    const b=$("budgetName"),old=b.value;b.innerHTML='<option value="all">Overall monthly budget</option>';
    state.categories.filter(c=>c.type==="expense").forEach(c=>{const o=document.createElement("option");o.value=c.id;o.textContent=`${c.icon} ${c.name}`;b.appendChild(o);});if([...b.options].some(o=>o.value===old))b.value=old;
  }
  function renderAll(){
    if(!state.db)return;
    updateCategorySelectors();
    renderDashboard();renderTransactions();renderBudgets();renderAnalytics();renderGoals();renderLoans();
    if($("openingAmount")&&!$("openingModal").classList.contains("hidden"))$("openingAmount").value=fromPaise(state.settings.openingBalance||0);
  }
  function renderDashboard(){
    const all=state.transactions, monthTx=txForMonth(), inc=income(monthTx),exp=expenses(monthTx),balance=(Number(state.settings.openingBalance)||0)+income(all)-expenses(all),net=inc-exp;
    $("totalBalance").textContent=fmt(balance);$("totalIncome").textContent=fmt(inc);$("totalExpenses").textContent=fmt(exp);$("netFlow").textContent=fmt(net);$("netFlow").classList.toggle("negative",net<0);$("netFlow").classList.toggle("positive",net>=0);
    $("greetingDate").textContent=`YOUR MONEY, AT A GLANCE · ${monthLabel(state.month).toUpperCase()}`;
    const sorted=[...all].sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
    const recent=sorted.slice(0,5);$("recentTransactions").innerHTML=recent.map(txRow).join("");$("recentEmpty").classList.toggle("hidden",recent.length>0);
    $("dashboardBudgetList").innerHTML=dashboardBudgets().slice(0,4).map(budgetMini).join("");$("budgetEmpty").classList.toggle("hidden",dashboardBudgets().length>0);
    const categoryTotals=categorySpend(monthTx);const total=expenses(monthTx);$("donutTotal").textContent=fmt(total,true);
    drawDonut($("categoryChart"),categoryTotals.map(x=>({value:x.amount,color:x.color})));renderLegend($("categoryLegend"),categoryTotals.slice(0,5),total);
    $("categoryEmpty").classList.toggle("hidden",total>0);
    $("cashflowEmpty").classList.toggle("hidden",state.transactions.length>0);drawBars($("cashflowChart"),lastSixMonths(),false);
  }
  function txRow(t,withActions=false){
    const c=category(t.categoryId),isIncome=t.type==="income",title=t.note?.trim()||c.name;
    return `<tr><td><div class="transaction-name"><span class="transaction-symbol ${t.type}">${isIncome?"↙":c.icon||"•"}</span><div><div class="transaction-title">${escapeHtml(title)}</div><div class="transaction-subtitle">${isIncome?"Income":"Expense"} · ${escapeHtml(t.paymentMethod||"Other")}</div></div></div></td><td><span class="category-pill"><i style="background:${c.color}"></i>${escapeHtml(c.name)}</span></td>${withActions?`<td>${escapeHtml(t.paymentMethod||"Other")}</td>`:""}<td>${dateLabel(t.date,{day:"numeric",month:"short",year:"numeric"})}</td><td class="align-right ${isIncome?"amount-income":"amount-expense"}">${isIncome?"+":"−"}${fmt(t.amount)}</td>${withActions?`<td><div class="table-actions"><button class="tiny-action" title="Edit" data-edit-tx="${t.id}">✎</button><button class="tiny-action" title="Delete" data-delete-tx="${t.id}">×</button></div></td>`:""}</tr>`;
  }
  function renderTransactions(){
    const q=$("txSearch").value.trim().toLowerCase(),type=$("txTypeFilter").value,cat=$("txCategoryFilter").value,payment=$("txPaymentFilter").value;
    const filtered=state.transactions.filter(t=>(!q||`${t.note||""} ${category(t.categoryId).name} ${t.paymentMethod||""}`.toLowerCase().includes(q))&&(type==="all"||t.type===type)&&(cat==="all"||t.categoryId===cat)&&(payment==="all"||t.paymentMethod===payment)).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt));
    $("transactionsBody").innerHTML=filtered.map(t=>txRow(t,true)).join("");$("transactionsEmpty").classList.toggle("hidden",filtered.length>0);
    $("txCount").textContent=filtered.length;$("txIncome").textContent=fmt(income(filtered));$("txExpenses").textContent=fmt(expenses(filtered));
  }
  function categorySpend(arr){
    const totals={};arr.filter(t=>t.type==="expense").forEach(t=>{const c=category(t.categoryId);if(!totals[t.categoryId])totals[t.categoryId]={id:t.categoryId,name:c.name,icon:c.icon,color:c.color,amount:0};totals[t.categoryId].amount+=t.amount;});
    return Object.values(totals).sort((a,b)=>b.amount-a.amount);
  }
  function renderLegend(el,items,total){
    el.innerHTML=items.length?items.map(x=>`<div class="legend-row"><span class="legend-swatch" style="background:${x.color}"></span><span class="legend-name">${escapeHtml(x.name)}</span><span class="legend-amount">${total?Math.round(x.amount/total*100):0}%</span></div>`).join(""):`<div class="muted-small">No categories yet</div>`;
  }
  function dashboardBudgets(){return state.budgets.filter(b=>b.month===state.month).map(b=>({...b,spent:budgetSpent(b)})).sort((a,b)=>(b.spent/b.limitAmount)-(a.spent/a.limitAmount));}
  function budgetSpent(b){return expenses(txForMonth(b.month).filter(t=>b.categoryId? t.categoryId===b.categoryId:true));}
  function budgetMini(b){
    const c=b.categoryId?category(b.categoryId):{name:"Overall monthly",icon:"◷"};const pct=b.limitAmount?b.spent/b.limitAmount*100:0;const status=pct>=100?"over":pct>=80?"warning":"";
    return `<div class="budget-mini-item"><div class="mini-top"><span>${c.icon||"◷"} ${escapeHtml(c.name)}</span><span>${fmt(b.spent)} / ${fmt(b.limitAmount)}</span></div><div class="progress-track"><div class="progress-fill ${status}" style="width:${Math.min(100,pct)}%"></div></div><div class="mini-bottom"><span>${pct>=100?"Limit exceeded":`${Math.round(pct)}% used`}</span><span>${fmt(Math.max(0,b.limitAmount-b.spent))} left</span></div></div>`;
  }
  function renderBudgets(){
    const budgets=dashboardBudgets(),totalLimit=sum(budgets,b=>b.limitAmount),totalSpent=expenses(txForMonth()),remaining=totalLimit-totalSpent;
    $("budgetSummary").innerHTML=`<div class="summary-card"><span>Total budget limits</span><strong>${fmt(totalLimit)}</strong><small>${budgets.length} budget${budgets.length===1?"":"s"} for ${monthLabel(state.month)}</small></div><div class="summary-card"><span>Total expenses</span><strong>${fmt(totalSpent)}</strong><small>All expense transactions this month</small></div><div class="summary-card"><span>Budget remaining</span><strong class="${remaining<0?"negative":"positive"}">${fmt(remaining)}</strong><small>${remaining<0?"You're over combined limits":"Across your budget limits"}</small></div>`;
    $("budgetCards").innerHTML=budgets.map(b=>{
      const c=b.categoryId?category(b.categoryId):{name:"Overall monthly",icon:"◷",color:"#28a982"};const pct=b.limitAmount?b.spent/b.limitAmount*100:0,status=pct>=100?"over":pct>=80?"warning":"";
      return `<article class="budget-card"><div class="budget-card-head"><div class="budget-category"><span class="budget-icon">${c.icon||"◷"}</span>${escapeHtml(c.name)}</div><div class="budget-card-actions"><button class="tiny-action" title="Edit budget" data-edit-budget="${b.id}">✎</button><button class="tiny-action" title="Delete budget" data-delete-budget="${b.id}">×</button></div></div><div class="budget-big">${fmt(b.spent)} <span style="font-size:11px;color:var(--muted);font-weight:500">/ ${fmt(b.limitAmount)}</span></div><div class="budget-caption">spent of monthly limit</div><div class="budget-progress-label"><span>${Math.round(pct)}% used</span><span>${pct>=100?"Limit exceeded":`${fmt(b.limitAmount-b.spent)} remaining`}</span></div><div class="progress-track"><div class="progress-fill ${status}" style="width:${Math.min(100,pct)}%"></div></div><div class="budget-card-bottom"><span>${monthLabel(state.month)}</span><strong class="${pct>=100?"over-label":""}">${pct>=100?"Over budget":pct>=80?"Approaching limit":"On track"}</strong></div></article>`;
    }).join("");
    $("budgetsEmpty").classList.toggle("hidden",budgets.length>0);
  }
  function lastSixMonths(){
    const [y,m]=state.month.split("-").map(Number);return Array.from({length:6},(_,i)=>{const d=new Date(y,m-1-(5-i),1),ym=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`,tx=txForMonth(ym);return {label:d.toLocaleDateString("en-IN",{month:"short"}),income:income(tx),expenses:expenses(tx),month:ym};});
  }
  function renderAnalytics(){
    const mtx=txForMonth(),inc=income(mtx),exp=expenses(mtx),net=inc-exp,allInc=income(state.transactions);
    const prevDate=new Date(Number(state.month.slice(0,4)),Number(state.month.slice(5,7))-2,1),prevMonth=`${prevDate.getFullYear()}-${String(prevDate.getMonth()+1).padStart(2,"0")}`,prevExp=expenses(txForMonth(prevMonth));
    const delta=prevExp?((exp-prevExp)/prevExp*100):null;
    $("analyticsSummary").innerHTML=`<div class="summary-card"><span>Income this month</span><strong class="positive">${fmt(inc)}</strong><small>Money received</small></div><div class="summary-card"><span>Expenses this month</span><strong>${fmt(exp)}</strong><small>${delta===null?"No previous month comparison":`${delta>0?"+":""}${delta.toFixed(1)}% vs previous month`}</small></div><div class="summary-card"><span>Net cash flow</span><strong class="${net<0?"negative":"positive"}">${fmt(net)}</strong><small>${net>=0?"Positive month so far":"Expenses exceed income"}</small></div><div class="summary-card"><span>Savings rate</span><strong>${inc?`${(net/inc*100).toFixed(1)}%`:"—"}</strong><small>Net cash flow / income</small></div>`;
    drawBars($("analyticsCashflowChart"),lastSixMonths(),true);
    const cats=categorySpend(mtx);drawDonut($("analyticsCategoryChart"),cats.map(x=>({value:x.amount,color:x.color})));$("analyticsDonutTotal").textContent=fmt(exp,true);renderLegend($("analyticsCategoryLegend"),cats.slice(0,7),exp);
    const insights=[];
    if(!mtx.length)insights.push(["＋","Ready when you are","Add transactions to unlock personalized spending insights."]);
    else{
      const top=cats[0];if(top)insights.push(["↗","Your top category",`${top.name} accounts for ${Math.round(top.amount/Math.max(exp,1)*100)}% of your expenses (${fmt(top.amount)}).`]);
      if(inc>0)insights.push(["✧","Savings rate",net>=0?`You're keeping ${(net/inc*100).toFixed(1)}% of this month's recorded income after expenses.`:"Your expenses are higher than your recorded income this month. Review your biggest categories."]);
      const overs=dashboardBudgets().filter(b=>b.spent>b.limitAmount);if(overs.length)insights.push(["!","Budget check",`${overs.length} budget${overs.length>1?"s are":" is"} over the limit. Consider adjusting your plan or reviewing recent purchases.`]);
      else if(dashboardBudgets().length)insights.push(["✓","Budget check","No budgets are over their limits based on the transactions recorded so far."]);
      if(prevExp>0)insights.push(["⌁","Month-on-month",`Expenses are ${exp>prevExp?"up":exp<prevExp?"down":"unchanged"} ${Math.abs((exp-prevExp)/prevExp*100).toFixed(1)}% versus last month.`]);
      if(!insights.length)insights.push(["✦","Keep going","The more consistently you track, the more useful these insights become."]);
    }
    $("insightsList").innerHTML=insights.map(x=>`<div class="insight-item"><span class="insight-icon">${x[0]}</span><div><strong>${escapeHtml(x[1])}</strong><p>${escapeHtml(x[2])}</p></div></div>`).join("");
    $("topCategories").innerHTML=cats.length?cats.slice(0,5).map(c=>`<div class="top-cat-row"><div class="top-cat-title"><span class="legend-swatch" style="background:${c.color}"></span><strong>${escapeHtml(c.name)}</strong></div><span class="top-cat-amount">${fmt(c.amount)}</span><div class="top-cat-track"><span style="width:${c.amount/Math.max(cats[0].amount,1)*100}%;background:${c.color}"></span></div></div>`).join(""):'<div class="empty-state compact-empty"><strong>No spending data yet</strong><p>Expenses will appear here once you add them.</p></div>';
  }
  function renderGoals(){
    const saved=sum(state.goals,g=>g.savedAmount||0);$("goalsTotalSaved").textContent=fmt(saved);
    $("goalGrid").innerHTML=state.goals.map(g=>{const pct=g.targetAmount?g.savedAmount/g.targetAmount*100:0;return `<article class="goal-card"><div class="goal-card-head"><span class="goal-emoji">${goalEmoji(g.name)}</span><div class="budget-card-actions"><button class="tiny-action" title="Edit goal" data-edit-goal="${g.id}">✎</button><button class="tiny-action" title="Delete goal" data-delete-goal="${g.id}">×</button></div></div><div class="goal-title">${escapeHtml(g.name)}</div><div class="goal-date">${g.targetDate?`Target · ${dateLabel(g.targetDate,{day:"numeric",month:"short",year:"numeric"})}`:"No target date set"}</div><div class="goal-amounts"><strong>${fmt(g.savedAmount)}</strong><span>of ${fmt(g.targetAmount)}</span></div><div class="progress-track"><div class="progress-fill ${pct>=100?"":" "}" style="width:${Math.min(100,pct)}%"></div></div><div class="goal-progress-label"><span>${Math.min(100,Math.round(pct))}% complete</span><span>${fmt(Math.max(0,g.targetAmount-g.savedAmount))} to go</span></div><div class="goal-card-actions"><button class="primary-button small" data-contribute-goal="${g.id}" ${pct>=100?"disabled":""}>＋ Add savings</button><button class="secondary-button small" data-edit-goal="${g.id}">Edit</button></div></article>`;}).join("");
    $("goalsEmpty").classList.toggle("hidden",state.goals.length>0);
  }
  function goalEmoji(name){const s=name.toLowerCase();if(s.includes("laptop")||s.includes("computer"))return "💻";if(s.includes("trip")||s.includes("travel"))return "✈️";if(s.includes("emergency"))return "🛟";if(s.includes("phone"))return "📱";if(s.includes("bike")||s.includes("car"))return "🚲";return "✧";}
  const loanReturned = loan => sum(loan.repayments||[],r=>r.amount||0);
  const loanPending = loan => Math.max(0,loan.amount-loanReturned(loan));
  function loanStatus(loan){const returned=loanReturned(loan);return returned<=0?"pending":loanPending(loan)<=0?"paid":"partial";}
  function renderLoans(){
    const q=$("loanSearch").value.trim().toLowerCase(),filter=$("loanStatusFilter").value;
    const total=sum(state.loans,l=>l.amount),returned=sum(state.loans,loanReturned),pending=sum(state.loans,loanPending);
    $("loanSummary").innerHTML=`<div class="summary-card"><span>Total lent</span><strong>${fmt(total)}</strong><small>${state.loans.length} record${state.loans.length===1?"":"s"}</small></div><div class="summary-card"><span>Amount returned</span><strong class="positive">${fmt(returned)}</strong><small>Payments received so far</small></div><div class="summary-card"><span>Still pending</span><strong class="${pending?"negative":"positive"}">${fmt(pending)}</strong><small>Money yet to be returned</small></div><div class="summary-card"><span>People with pending dues</span><strong>${state.loans.filter(l=>loanPending(l)>0).length}</strong><small>Includes partial repayments</small></div>`;
    const rows=state.loans.filter(l=>(!q||`${l.person} ${l.note||""}`.toLowerCase().includes(q))&&(filter==="all"||loanStatus(l)===filter)).sort((x,y)=>y.date.localeCompare(x.date));
    $("loansBody").innerHTML=rows.map(l=>{const status=loanStatus(l),pendingAmount=loanPending(l);const statusText=status==="paid"?"Returned":status==="partial"?"Partially returned":"Pending";return `<tr><td><div class="transaction-title">${escapeHtml(l.person)}</div><div class="transaction-subtitle">${escapeHtml(l.note||l.method||"Udhar")}</div></td><td>${dateLabel(l.date)}</td><td>${l.dueDate?dateLabel(l.dueDate):"—"}</td><td class="amount-expense">${fmt(l.amount)}</td><td class="amount-income">${fmt(loanReturned(l))}${(l.repayments||[]).length?`<div class="transaction-subtitle">Last: ${dateLabel(l.repayments.slice().sort((x,y)=>y.date.localeCompare(x.date))[0].date)}</div>`:""}</td><td class="${pendingAmount?"negative":"positive"}">${fmt(pendingAmount)}</td><td><span class="loan-status ${status}">${statusText}</span></td><td><div class="table-actions">${pendingAmount?`<button class="tiny-action" title="Record repayment" data-repay-loan="${l.id}">＋</button>`:""}<button class="tiny-action" title="Edit" data-edit-loan="${l.id}">✎</button><button class="tiny-action" title="Delete" data-delete-loan="${l.id}">×</button></div></td></tr>`;}).join("");
    $("loansEmpty").classList.toggle("hidden",rows.length>0);
  }
  function openLoan(existing=null){
    $("loanForm").reset();$("loanId").value=existing?.id||"";$("loanPerson").value=existing?.person||"";$("loanAmount").value=existing?fromPaise(existing.amount):"";$("loanDate").value=existing?.date||today();$("loanDueDate").value=existing?.dueDate||"";$("loanMethod").value=existing?.method||"UPI";$("loanNote").value=existing?.note||"";$("loanModalTitle").textContent=existing?"Edit udhar record":"Add udhar record";$("loanFormError").classList.add("hidden");showModal("loanModal");
  }
  async function saveLoan(e){
    e.preventDefault();const person=$("loanPerson").value.trim(),amount=Number($("loanAmount").value),date=$("loanDate").value,dueDate=$("loanDueDate").value,err=$("loanFormError");
    if(!person||!Number.isFinite(amount)||amount<=0||!date){err.textContent="Enter a person's name, a valid amount and date.";err.classList.remove("hidden");return;}
    if(dueDate&&dueDate<date){err.textContent="Expected return date cannot be before the date given.";err.classList.remove("hidden");return;}
    const existing=state.loans.find(l=>l.id===$("loanId").value);
    const loan={id:existing?.id||id(),person,amount:rupees(amount),date,dueDate:dueDate||null,method:$("loanMethod").value,note:$("loanNote").value.trim(),repayments:existing?.repayments||[],createdAt:existing?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
    if(loanReturned(loan)>loan.amount){err.textContent="Amount given cannot be less than repayments already recorded.";err.classList.remove("hidden");return;}
    await put("loans",loan);hideModal("loanModal");await refresh();toast(existing?"Udhar record updated":"Udhar record saved");
  }
  function openRepayment(loan){
    $("repayForm").reset();$("repayLoanId").value=loan.id;$("repayRemaining").textContent=`${loan.person} still needs to return ${fmt(loanPending(loan))}.`; $("repayAmount").max=fromPaise(loanPending(loan));$("repayDate").value=today();$("repayFormError").classList.add("hidden");showModal("repayModal");
  }
  async function saveRepayment(e){
    e.preventDefault();const loan=state.loans.find(l=>l.id===$("repayLoanId").value),amount=Number($("repayAmount").value),date=$("repayDate").value,err=$("repayFormError");
    if(!loan||!Number.isFinite(amount)||amount<=0||!date){err.textContent="Enter a valid repayment amount and date.";err.classList.remove("hidden");return;}
    const amountPaise=rupees(amount);if(amountPaise>loanPending(loan)){err.textContent=`You can record up to ${fmt(loanPending(loan))} only.`;err.classList.remove("hidden");return;}
    loan.repayments=loan.repayments||[];loan.repayments.push({id:id(),amount:amountPaise,date,createdAt:new Date().toISOString()});loan.updatedAt=new Date().toISOString();
    await put("loans",loan);hideModal("repayModal");await refresh();toast(loanPending(loan)===0?"Udhar fully returned!":"Repayment recorded");
  }
  async function deleteLoan(loanId){if(!confirm("Delete this udhar record and its repayment history? This cannot be undone."))return;await del("loans",loanId);await refresh();toast("Udhar record deleted");}

  function drawBars(canvas,rows,large){
    if(!canvas||!canvas.getContext)return;const rect=canvas.getBoundingClientRect();if(rect.width<2)return;const ratio=window.devicePixelRatio||1;canvas.width=Math.floor(rect.width*ratio);canvas.height=Math.floor(rect.height*ratio);const ctx=canvas.getContext("2d");ctx.scale(ratio,ratio);const w=rect.width,h=rect.height;ctx.clearRect(0,0,w,h);
    const cs=getComputedStyle(document.body),muted=cs.getPropertyValue("--muted").trim(),line=cs.getPropertyValue("--line").trim();const pad={l:large?44:35,r:8,t:12,b:26},plotW=w-pad.l-pad.r,plotH=h-pad.t-pad.b;
    const max=Math.max(1,...rows.flatMap(r=>[r.income,r.expenses]));const nice=Math.pow(10,Math.floor(Math.log10(max))),step=Math.max(nice,Math.ceil(max/(large?4:3)/nice)*nice);
    ctx.font="10px system-ui";ctx.textAlign="right";ctx.textBaseline="middle";
    for(let i=0;i<=4;i++){const val=step*i,y=pad.t+plotH-plotH*i/4;ctx.strokeStyle=line;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(w-pad.r,y);ctx.stroke();ctx.fillStyle=muted;ctx.fillText(shortMoney(val),pad.l-7,y);}
    const group=plotW/Math.max(rows.length,1),barW=Math.min(large?18:22,group*.25);
    rows.forEach((r,i)=>{const cx=pad.l+group*(i+.5);const ih=r.income/(step*4)*plotH,eh=r.expenses/(step*4)*plotH;ctx.fillStyle="#28a982";roundRect(ctx,cx-barW-2,pad.t+plotH-ih,barW,ih,4);ctx.fill();ctx.fillStyle="#aab9cb";roundRect(ctx,cx+2,pad.t+plotH-eh,barW,eh,4);ctx.fill();ctx.fillStyle=muted;ctx.textAlign="center";ctx.textBaseline="top";ctx.fillText(r.label,cx,h-pad.b+9);});
  }
  function roundRect(ctx,x,y,w,h,r){if(h<1)return;const rr=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+rr,y);ctx.arcTo(x+w,y,x+w,y+h,rr);ctx.arcTo(x+w,y+h,x,y+h,rr);ctx.arcTo(x,y+h,x,y,rr);ctx.arcTo(x,y,x+w,y,rr);ctx.closePath();}
  function shortMoney(paise){const n=paise/100;if(n>=10000000)return `₹${(n/10000000).toFixed(1)}Cr`;if(n>=100000)return `₹${(n/100000).toFixed(1)}L`;if(n>=1000)return `₹${(n/1000).toFixed(n>=10000?0:1)}k`;return `₹${Math.round(n)}`;}
  function drawDonut(canvas,items){
    if(!canvas||!canvas.getContext)return;const rect=canvas.getBoundingClientRect();if(rect.width<2)return;const ratio=window.devicePixelRatio||1;canvas.width=Math.floor(rect.width*ratio);canvas.height=Math.floor(rect.height*ratio);const ctx=canvas.getContext("2d");ctx.scale(ratio,ratio);const w=rect.width,h=rect.height,cx=w/2,cy=h/2,r=Math.min(w,h)*.41,thickness=Math.min(w,h)*.15;ctx.clearRect(0,0,w,h);
    const cs=getComputedStyle(document.body),track=cs.getPropertyValue("--surface-3").trim();ctx.beginPath();ctx.strokeStyle=track;ctx.lineWidth=thickness;ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();
    const total=sum(items,x=>x.value);if(total<=0)return;let angle=-Math.PI/2;items.forEach(item=>{const sweep=item.value/total*Math.PI*2;ctx.beginPath();ctx.strokeStyle=item.color;ctx.lineWidth=thickness;ctx.lineCap="butt";ctx.arc(cx,cy,r,angle,angle+sweep);ctx.stroke();angle+=sweep;});
  }
  function openTransaction(existing=null){
    state.txType=existing?.type||"expense";$("transactionForm").reset();$("txId").value=existing?.id||"";$("txType").value=state.txType;
    document.querySelectorAll("[data-txtype]").forEach(b=>b.classList.toggle("active",b.dataset.txtype===state.txType));
    updateCategorySelectors();$("txAmount").value=existing?fromPaise(existing.amount):"";$("txCategory").value=existing?.categoryId||state.categories.find(c=>c.type===state.txType)?.id||"";
    $("txDate").value=existing?.date||today();$("txPayment").value=existing?.paymentMethod||"UPI";$("txNote").value=existing?.note||"";
    $("transactionModalTitle").textContent=existing?"Edit transaction":"Add transaction";$("saveTransaction").textContent=existing?"Save changes":"Save transaction";$("txFormError").classList.add("hidden");showModal("transactionModal");
  }
  function openBudget(existing=null){
    $("budgetForm").reset();$("budgetId").value=existing?.id||"";updateCategorySelectors();$("budgetName").value=existing?(existing.categoryId||"all"):"all";$("budgetAmount").value=existing?fromPaise(existing.limitAmount):"";$("budgetModalTitle").textContent=existing?"Edit budget":"Create budget";$("budgetFormError").classList.add("hidden");showModal("budgetModal");
  }
  function openGoal(existing=null){
    $("goalForm").reset();$("goalId").value=existing?.id||"";$("goalName").value=existing?.name||"";$("goalTarget").value=existing?fromPaise(existing.targetAmount):"";$("goalSaved").value=existing?fromPaise(existing.savedAmount):0;$("goalDate").value=existing?.targetDate||"";$("goalModalTitle").textContent=existing?"Edit savings goal":"Create savings goal";$("goalFormError").classList.add("hidden");showModal("goalModal");
  }
  async function saveTransaction(e){
    e.preventDefault();const amount=Number($("txAmount").value),type=$("txType").value,categoryId=$("txCategory").value,date=$("txDate").value;
    const err=$("txFormError");if(!Number.isFinite(amount)||amount<=0){err.textContent="Enter an amount greater than zero.";err.classList.remove("hidden");return;}if(!date||date> "9999-12-31"){err.textContent="Choose a valid transaction date.";err.classList.remove("hidden");return;}
    const existing=state.transactions.find(t=>t.id===$("txId").value);const now=new Date().toISOString();const tx={id:existing?.id||id(),type,amount:rupees(amount),categoryId,date,paymentMethod:$("txPayment").value,note:$("txNote").value.trim(),tags:existing?.tags||[],createdAt:existing?.createdAt||now,updatedAt:now};
    await put("transactions",tx);hideModal("transactionModal");await refresh();toast(existing?"Transaction updated":"Transaction saved");checkBudgetAlerts();
  }
  async function saveBudget(e){
    e.preventDefault();const amount=Number($("budgetAmount").value),cat=$("budgetName").value,err=$("budgetFormError");if(!Number.isFinite(amount)||amount<=0){err.textContent="Enter a budget greater than zero.";err.classList.remove("hidden");return;}
    const existingId=$("budgetId").value,existing=state.budgets.find(b=>b.id===existingId);const duplicate=state.budgets.find(b=>b.month===state.month&&(b.categoryId||null)===(cat==="all"?null:cat)&&b.id!==existingId);
    if(duplicate){err.textContent="A budget for this category and month already exists. Edit the existing budget instead.";err.classList.remove("hidden");return;}
    await put("budgets",{id:existingId||id(),month:state.month,categoryId:cat==="all"?null:cat,limitAmount:rupees(amount),createdAt:existing?.createdAt||new Date().toISOString()});hideModal("budgetModal");await refresh();toast(existing?"Budget updated":"Budget created");checkBudgetAlerts();
  }
  async function saveGoal(e){
    e.preventDefault();const name=$("goalName").value.trim(),target=Number($("goalTarget").value),saved=Number($("goalSaved").value),err=$("goalFormError");
    if(!name||!Number.isFinite(target)||target<=0||!Number.isFinite(saved)||saved<0){err.textContent="Enter a goal name, a positive target and a valid saved amount.";err.classList.remove("hidden");return;}
    const existing=state.goals.find(g=>g.id===$("goalId").value);await put("goals",{id:existing?.id||id(),name,targetAmount:rupees(target),savedAmount:rupees(saved),targetDate:$("goalDate").value||null,createdAt:existing?.createdAt||new Date().toISOString()});hideModal("goalModal");await refresh();toast(existing?"Goal updated":"Savings goal created");
  }
  async function deleteTransaction(txId){if(!confirm("Delete this transaction? This cannot be undone."))return;await del("transactions",txId);await refresh();toast("Transaction deleted");}
  async function deleteBudget(budgetId){if(!confirm("Delete this budget?"))return;await del("budgets",budgetId);await refresh();toast("Budget deleted");}
  async function deleteGoal(goalId){if(!confirm("Delete this savings goal?"))return;await del("goals",goalId);await refresh();toast("Savings goal deleted");}
  function checkBudgetAlerts(){
    const over=dashboardBudgets().filter(b=>b.spent>=b.limitAmount&&b.limitAmount>0);if(over.length)toast(`${over.length} budget${over.length>1?"s are":" is"} at or over the limit.`,"error");
  }
  function download(name,content,mime){
    const blob=new Blob([content],{type:mime}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function exportCSV(){
    const rows=[["id","type","amount_rupees","category","date","payment_method","note"],...state.transactions.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(t=>[t.id,t.type,fromPaise(t.amount).toFixed(2),category(t.categoryId).name,t.date,t.paymentMethod,t.note||""])];
    const csv=rows.map(row=>row.map(v=>`"${String(v??"").replace(/"/g,'""')}"`).join(",")).join("\r\n");
    download(`spendly-transactions-${state.month}.csv`,"\uFEFF"+csv,"text/csv;charset=utf-8");toast("CSV export downloaded");
  }
  async function exportJSON(){
    const data={app:"Spendly",version:1,exportedAt:new Date().toISOString(),settings:state.settings,transactions:state.transactions,categories:state.categories,budgets:state.budgets,goals:state.goals,loans:state.loans};
    download(`spendly-backup-${today()}.json`,JSON.stringify(data,null,2),"application/json");toast("Backup exported");
  }
  async function importJSON(file){
    if(!file)return;try{
      const text=await file.text();if(text.length>25*1024*1024)throw new Error("Backup is too large (maximum 25 MB).");const d=JSON.parse(text);
      if(d.app!=="Spendly"||!Array.isArray(d.transactions)||!Array.isArray(d.categories)||!Array.isArray(d.budgets)||!Array.isArray(d.goals))throw new Error("This file doesn't look like a valid Spendly backup.");
      if(!confirm("Restore this backup? This replaces all current Spendly data in this browser."))return;
      const validTx=d.transactions.every(t=>t&&typeof t.id==="string"&&["income","expense"].includes(t.type)&&Number.isSafeInteger(t.amount)&&t.amount>=0&&typeof t.date==="string");
      const validBud=d.budgets.every(b=>b&&typeof b.id==="string"&&typeof b.month==="string"&&Number.isSafeInteger(b.limitAmount)&&b.limitAmount>0);
      const validGoals=d.goals.every(g=>g&&typeof g.id==="string"&&Number.isSafeInteger(g.targetAmount)&&g.targetAmount>0&&Number.isSafeInteger(g.savedAmount)&&g.savedAmount>=0);
      if(!validTx||!validBud||!validGoals||d.categories.some(c=>!c||typeof c.id!=="string"||typeof c.name!=="string"))throw new Error("Backup contains invalid or unsupported records.");
      for(const s of ["transactions","categories","budgets","goals"])await clearStore(s);
      if(Array.isArray(d.loans))await clearStore("loans");
      for(const s of ["transactions","categories","budgets","goals"])for(const item of d[s])await put(s,item);
      if(Array.isArray(d.loans))for(const item of d.loans)await put("loans",item);
      if(d.settings&&typeof d.settings==="object")await setMeta("settings",{...state.settings,...d.settings});
      await refresh();toast("Backup restored successfully");
    }catch(err){toast(err.message||"Could not restore backup","error");}finally{$("importJson").value="";}
  }
  async function loadDemo(){
    if(state.transactions.length&&!confirm("Demo data will be added to your current transactions. Continue?"))return;
    const todayDate=new Date();const demo=[];
    const add=(monthsAgo,day,type,amount,cat,note,payment="UPI")=>{const d=new Date(todayDate.getFullYear(),todayDate.getMonth()-monthsAgo,day);const date=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;demo.push({id:id(),type,amount:rupees(amount),categoryId:cat,date,paymentMethod:payment,note,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),tags:[]});};
    add(0,2,"income",15000,"pocket-money","Monthly pocket money","Bank transfer");add(0,4,"expense",120,"food","Breakfast and chai","UPI");add(0,5,"expense",180,"transport","Metro recharge","UPI");add(0,6,"expense",250,"food","Dinner with friends","UPI");add(0,8,"expense",399,"bills","Mobile recharge","UPI");add(0,9,"expense",650,"education","Course materials","Debit card");add(0,11,"income",2500,"freelance","Small freelance task","Bank transfer");add(0,12,"expense",320,"shopping","T-shirt","UPI");add(0,14,"expense",90,"food","Evening snacks","Cash");add(0,16,"expense",240,"transport","Cab share","UPI");add(1,2,"income",15000,"pocket-money","Monthly pocket money","Bank transfer");add(1,3,"expense",140,"food","Cafe","UPI");add(1,5,"expense",500,"education","Books","Debit card");add(1,8,"expense",700,"shopping","Headphones accessories","UPI");add(1,11,"expense",300,"transport","Travel","UPI");add(1,16,"income",1800,"freelance","Design work","Bank transfer");add(1,20,"expense",250,"entertainment","Movie","UPI");add(2,2,"income",15000,"pocket-money","Monthly pocket money","Bank transfer");add(2,5,"expense",600,"education","Online course","UPI");add(2,8,"expense",450,"food","Meals","UPI");add(2,12,"expense",220,"transport","Auto fare","Cash");add(2,18,"expense",900,"shopping","Shoes","UPI");
    for(const t of demo)await put("transactions",t);
    if(!state.budgets.some(b=>b.month===state.month&&b.categoryId===null))await put("budgets",{id:id(),month:state.month,categoryId:null,limitAmount:rupees(12000),createdAt:new Date().toISOString()});
    if(!state.budgets.some(b=>b.month===state.month&&b.categoryId==="food"))await put("budgets",{id:id(),month:state.month,categoryId:"food",limitAmount:rupees(2500),createdAt:new Date().toISOString()});
    if(!state.goals.length){await put("goals",{id:id(),name:"New laptop",targetAmount:rupees(60000),savedAmount:rupees(12500),targetDate:null,createdAt:new Date().toISOString()});await put("goals",{id:id(),name:"Emergency fund",targetAmount:rupees(20000),savedAmount:rupees(5000),targetDate:null,createdAt:new Date().toISOString()});}
    await refresh();toast("Demo data added. You can delete it or clear all data in Settings.");
  }
  function handleDelegatedClick(e){
    const target=e.target.closest("button");if(!target)return;
    if(target.dataset.goto){setPage(target.dataset.goto);return;}
    if(target.dataset.editTx){const t=state.transactions.find(x=>x.id===target.dataset.editTx);if(t)openTransaction(t);return;}
    if(target.dataset.deleteTx){deleteTransaction(target.dataset.deleteTx);return;}
    if(target.dataset.editBudget){const b=state.budgets.find(x=>x.id===target.dataset.editBudget);if(b){if(b.month!==state.month){state.month=b.month;$("globalMonth").value=state.month;renderAll();}openBudget(b);}return;}
    if(target.dataset.deleteBudget){deleteBudget(target.dataset.deleteBudget);return;}
    if(target.dataset.editGoal){const g=state.goals.find(x=>x.id===target.dataset.editGoal);if(g)openGoal(g);return;}
    if(target.dataset.deleteGoal){deleteGoal(target.dataset.deleteGoal);return;}
    if(target.dataset.contributeGoal){$("contributionGoalId").value=target.dataset.contributeGoal;$("contributionAmount").value="";showModal("contributionModal");return;}
    if(target.dataset.editLoan){const l=state.loans.find(x=>x.id===target.dataset.editLoan);if(l)openLoan(l);return;}
    if(target.dataset.deleteLoan){deleteLoan(target.dataset.deleteLoan);return;}
    if(target.dataset.repayLoan){const l=state.loans.find(x=>x.id===target.dataset.repayLoan);if(l)openRepayment(l);return;}
  }
  function setupEvents(){
    document.querySelectorAll(".nav-item[data-page]").forEach(b=>b.addEventListener("click",()=>setPage(b.dataset.page)));
    document.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>setPage(b.dataset.goto)));
    document.addEventListener("click",handleDelegatedClick);
    $("menuToggle").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
    $("globalMonth").value=state.month;$("globalMonth").addEventListener("change",()=>{if($("globalMonth").value){state.month=$("globalMonth").value;renderAll();}});
    $("quickAdd").addEventListener("click",()=>openTransaction());$("transactionsAdd").addEventListener("click",()=>openTransaction());$("firstAdd").addEventListener("click",()=>openTransaction());$("emptyAdd").addEventListener("click",()=>openTransaction());
    $("loanAdd").addEventListener("click",()=>openLoan());$("loanEmptyAdd").addEventListener("click",()=>openLoan());$("budgetAdd").addEventListener("click",()=>openBudget());$("budgetEmptyAdd").addEventListener("click",()=>openBudget());$("goalAdd").addEventListener("click",()=>openGoal());$("goalEmptyAdd").addEventListener("click",()=>openGoal());
    document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>hideModal(b.dataset.close)));
    document.querySelectorAll(".modal-backdrop").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)hideModal(m.id);}));
    document.addEventListener("keydown",e=>{if(e.key==="Escape")document.querySelectorAll(".modal-backdrop:not(.hidden)").forEach(m=>hideModal(m.id));if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();setPage("transactions");$("txSearch").focus();}});
    document.querySelectorAll("[data-txtype]").forEach(b=>b.addEventListener("click",()=>{state.txType=b.dataset.txtype;$("txType").value=state.txType;document.querySelectorAll("[data-txtype]").forEach(x=>x.classList.toggle("active",x===b));const old=$("txCategory").value;addCategoryOptions($("txCategory"),state.txType);if([...$("txCategory").options].some(o=>o.value===old))$("txCategory").value=old;}));
    $("loanForm").addEventListener("submit",saveLoan);$("repayForm").addEventListener("submit",saveRepayment);
    $("loanSearch").addEventListener("input",renderLoans);$("loanStatusFilter").addEventListener("change",renderLoans);
    $("transactionForm").addEventListener("submit",saveTransaction);$("budgetForm").addEventListener("submit",saveBudget);$("goalForm").addEventListener("submit",saveGoal);
    ["txSearch","txTypeFilter","txCategoryFilter","txPaymentFilter"].forEach(k=>$(k).addEventListener(k==="txSearch"?"input":"change",renderTransactions));
    $("themeToggle").addEventListener("click",async()=>{const now=document.body.classList.contains("dark")?"light":"dark";applyTheme(now);state.settings.theme=now;await setMeta("settings",state.settings);renderAll();});
    $("themeSelect").addEventListener("change",async()=>{applyTheme($("themeSelect").value);state.settings.theme=$("themeSelect").value;await setMeta("settings",state.settings);renderAll();});
    $("openingBalanceBtn").addEventListener("click",()=>{$("openingAmount").value=fromPaise(state.settings.openingBalance||0);showModal("openingModal");});
    $("openingForm").addEventListener("submit",async e=>{e.preventDefault();const amount=Number($("openingAmount").value);if(!Number.isFinite(amount)||amount<0){toast("Enter a valid opening balance","error");return;}state.settings.openingBalance=rupees(amount);await setMeta("settings",state.settings);hideModal("openingModal");renderAll();toast("Opening balance saved");});
    $("contributionForm").addEventListener("submit",async e=>{e.preventDefault();const amount=Number($("contributionAmount").value),g=state.goals.find(x=>x.id===$("contributionGoalId").value);if(!g||!Number.isFinite(amount)||amount<=0){toast("Enter a valid contribution","error");return;}g.savedAmount+=rupees(amount);await put("goals",g);hideModal("contributionModal");await refresh();toast("Savings progress updated");});
    $("exportCsv").addEventListener("click",exportCSV);$("settingsCsv").addEventListener("click",exportCSV);$("exportJson").addEventListener("click",exportJSON);$("importJson").addEventListener("change",e=>importJSON(e.target.files?.[0]));
    $("loadDemo").addEventListener("click",loadDemo);
    $("clearData").addEventListener("click",async()=>{if(!confirm("Permanently delete all Spendly data in this browser? Export a backup first if you might need it."))return;if(!confirm("Last check: all transactions, budgets and goals will be erased. Continue?"))return;for(const s of ["transactions","budgets","goals","loans"])await clearStore(s);await clearStore("categories");for(const c of DEFAULT_CATEGORIES)await put("categories",c);state.settings={theme:state.settings.theme||"light",currency:"INR",openingBalance:0};await setMeta("settings",state.settings);await refresh();toast("All Spendly data cleared");});
    window.addEventListener("resize",()=>{clearTimeout(window.__spendlyResize);window.__spendlyResize=setTimeout(()=>{drawBars($("cashflowChart"),lastSixMonths(),false);drawBars($("analyticsCashflowChart"),lastSixMonths(),true);const cats=categorySpend(txForMonth());drawDonut($("categoryChart"),cats.map(x=>({value:x.amount,color:x.color})));drawDonut($("analyticsCategoryChart"),cats.map(x=>({value:x.amount,color:x.color})));},100);});
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change",()=>{if(state.settings.theme==="system"){applyTheme("system");renderAll();}});
  }
  async function init(){
    try{if(!("indexedDB" in window))throw new Error("This browser doesn't support IndexedDB. Try a recent version of Chrome, Edge, Firefox or Safari.");state.db=await openDB();state.settings=await getMeta("settings",{theme:"light",currency:"INR",openingBalance:0});const savedTheme=(()=>{try{return localStorage.getItem("spendly-theme")||state.settings.theme||"light";}catch{return state.settings.theme||"light";}})();state.settings.theme=savedTheme;applyTheme(savedTheme);setupEvents();await refresh();if(!state.transactions.length){$("recentEmpty").classList.remove("hidden");}
      const d=new Date();$("greetingDate").textContent=`YOUR MONEY, AT A GLANCE · ${monthLabel(state.month).toUpperCase()}`;
    }catch(err){document.body.innerHTML=`<main style="max-width:620px;margin:10vh auto;padding:28px;font-family:system-ui"><h1>Spendly couldn't start</h1><p>${escapeHtml(err.message||"An unexpected error occurred.")}</p><p>Open this app in a modern browser and make sure site storage is enabled.</p></main>`;}
  }
  init();
})();