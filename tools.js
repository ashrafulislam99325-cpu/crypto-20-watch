
(function(){
"use strict";
const $=s=>document.querySelector(s);
const $$=s=>Array.from(document.querySelectorAll(s));
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch(e){return f}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){if(window.showToast)showToast("Local storage পূর্ণ বা unavailable। Backup নিন।")}};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const coins=()=>typeof COINS!=="undefined"?COINS:[];
const rows=()=>typeof market!=="undefined"?market:[];
const byId=id=>rows().find(c=>c.id===id)||coins().find(c=>c.id===id);
const favs=new Set(read("crypto50_favorites",[]));
let unlocks=read("crypto50_unlocks",[]);
let trades=read("crypto50_portfolio",[]);
let compareIds=read("crypto50_compare",["btc-bitcoin","eth-ethereum","sol-solana"]);
let activeTool="watchlist";
let newsLoaded=false;
let newsBusy=false;
let newsItems=[];
let lastPage="overview";

function toolCoinSelect(id,includeAll){
 return '<select class="tool-select" id="'+id+'">'+(includeAll?'<option value="">কয়েন বেছে নিন</option>':"")+coins().map(c=>'<option value="'+esc(c.id)+'">'+esc(c.symbol+" — "+c.name)+'</option>').join("")+'</select>';
}
function empty(msg){return '<div class="tool-empty">'+esc(msg)+'</div>'}
function coinLink(c){return '<button class="tool-btn secondary" data-tool-details="'+esc(c.id)+'">Details ↗</button>'}
function price(c){return window.money?money(c&&c.price):"—"}
function change(c){return window.pct?pct(c&&c.change):"—"}
function logo(c){return window.coinLogo?coinLogo(c):'<span class="coin-icon">'+esc(c.symbol.slice(0,3))+'</span>'}
function toolTab(name){
 activeTool=name;
 $$(".tool-tab").forEach(b=>b.classList.toggle("active",b.dataset.tool===name));
 $$(".tool-pane").forEach(p=>p.hidden=p.dataset.toolPane!==name);
 renderTool();
}
function showTools(){
 lastPage=typeof currentPage!=="undefined"?currentPage:"overview";
 window.showPage("tools");
 toolTab(activeTool);
 window.scrollTo({top:0,behavior:"smooth"});
}
function toggleFav(id){
 if(favs.has(id))favs.delete(id);else favs.add(id);
 write("crypto50_favorites",Array.from(favs));
 decorateFavButtons();
 if(activeTool==="watchlist")renderWatchlist();
}
function favButton(id){
 const active=favs.has(id);
 return '<button class="fav-btn '+(active?"active":"")+'" data-fav="'+esc(id)+'">'+(active?"★ Saved":"☆ Watch")+'</button>';
}
function decorateFavButtons(){
 $$("#listView [data-details]").forEach(b=>{
  const id=b.dataset.details,td=b.closest("td");
  if(td&&!td.querySelector("[data-fav]"))td.insertAdjacentHTML("beforeend",favButton(id));
 });
 $$("#mobileList [data-details]").forEach(b=>{
  const card=b.closest(".card");
  if(card&&!card.querySelector("[data-fav]"))b.insertAdjacentHTML("afterend",favButton(b.dataset.details));
 });
 const actions=$("#detailContent .detail-actions");
 const id=typeof currentCoinId!=="undefined"?currentCoinId:null;
 if(actions&&id&&!actions.querySelector("[data-fav]"))actions.insertAdjacentHTML("afterbegin",favButton(id));
 $$("[data-fav]").forEach(b=>{
  const active=favs.has(b.dataset.fav);
  b.classList.toggle("active",active);
  b.textContent=active?"★ Saved":"☆ Watch";
 });
}
function renderWatchlist(){
 const host=$("#watchlistContent");if(!host)return;
 const selected=Array.from(favs).map(byId).filter(Boolean);
 if(!selected.length){host.innerHTML=empty("এখনও Watchlist-এ কোনো কয়েন নেই। Category থেকে ☆ Watch চাপুন।");return}
 host.innerHTML='<div class="tool-table-wrap"><table class="tool-table"><thead><tr><th>কয়েন</th><th>দাম</th><th>২৪ ঘণ্টা</th><th>Market Cap</th><th>Action</th></tr></thead><tbody>'+selected.map(c=>'<tr><td><div class="tool-coin">'+logo(c)+'<span>'+esc(c.name)+'<small style="display:block;color:#8099ad">'+esc(c.symbol)+'</small></span></div></td><td data-tool-price="'+esc(c.id)+'">'+price(c)+'</td><td data-tool-change="'+esc(c.id)+'" class="'+(c.change>=0?"pos":"neg")+'">'+change(c)+'</td><td>'+compact(c.cap)+'</td><td>'+coinLink(c)+' <button class="tool-btn danger" data-unfav="'+esc(c.id)+'">Remove</button></td></tr>').join("")+'</tbody></table></div>';
}
function renderCompare(){
 const host=$("#compareContent");if(!host)return;
 const selected=compareIds.map(byId).filter(Boolean);
 host.innerHTML='<div class="tool-actions">'+toolCoinSelect("compareSelect",true)+'<button class="tool-btn" id="addCompare">＋ Add coin</button><span class="tool-help" style="margin:0">সর্বোচ্চ ৪টি কয়েন</span></div><div class="compare-picks">'+selected.map(c=>'<span class="compare-chip">'+esc(c.symbol)+' <button data-remove-compare="'+esc(c.id)+'" aria-label="Remove">×</button></span>').join("")+'</div>';
 if(!selected.length){host.insertAdjacentHTML("beforeend",empty("তুলনা করতে অন্তত একটি কয়েন যোগ করুন।"));return}
 const max=Math.max(1,...selected.map(c=>Math.abs(Number(c.change)||0)));
 host.insertAdjacentHTML("beforeend",'<div class="tool-table-wrap"><table class="tool-table"><thead><tr><th>Metric</th>'+selected.map(c=>'<th>'+esc(c.symbol)+'</th>').join("")+'</tr></thead><tbody><tr><td>Current Price</td>'+selected.map(c=>'<td data-tool-price="'+esc(c.id)+'">'+price(c)+'</td>').join("")+'</tr><tr><td>24h Change</td>'+selected.map(c=>'<td data-tool-change="'+esc(c.id)+'" class="'+(c.change>=0?"pos":"neg")+'">'+change(c)+'</td>').join("")+'</tr><tr><td>Market Cap</td>'+selected.map(c=>'<td>'+compact(c.cap)+'</td>').join("")+'</tr><tr><td>24h Volume</td>'+selected.map(c=>'<td>'+compact(c.volume)+'</td>').join("")+'</tr><tr><td>Volume / Market Cap</td>'+selected.map(c=>'<td>'+turnover(c)+'</td>').join("")+'</tr></tbody></table></div><div class="tool-help" style="margin-top:10px">২৪ ঘণ্টার পরিবর্তন তুলনামূলকভাবে দেখুন; ভিন্ন কয়েনের nominal price সরাসরি তুলনা অর্থবহ নয়।</div><div class="tool-grid">'+selected.map(c=>'<div class="tool-card"><div class="k">'+esc(c.name)+' · 24h</div><div class="v '+(c.change>=0?"pos":"neg")+'">'+change(c)+'</div><div class="portfolio-bar"><span style="width:'+Math.max(4,Math.abs(Number(c.change)||0)/max*100)+'%"></span></div></div>').join("")+'</div>');
}
function turnover(c){
 const cap=Number(c&&c.cap),vol=Number(c&&c.volume);
 return cap>0&&Number.isFinite(vol)?(vol/cap*100).toFixed(2)+"%":"—";
}
function renderResearch(){
 const host=$("#researchContent");if(!host)return;
 const data=rows().filter(c=>Number.isFinite(c.price));
 const gain=data.filter(c=>Number.isFinite(c.change)).sort((a,b)=>b.change-a.change);
 const liquid=[...data].sort((a,b)=>(Number(b.volume)||0)-(Number(a.volume)||0));
 const turnoverRows=[...data].sort((a,b)=>(Number(b.volume)/Math.max(Number(b.cap)||1,1))-(Number(a.volume)/Math.max(Number(a.cap)||1,1))).slice(0,8);
 host.innerHTML='<div class="tool-grid"><div class="tool-card"><div class="k">Market Snapshot</div><div class="v">'+data.length+'/50</div><div class="hint">কয়েনের দাম পাওয়া যাচ্ছে</div></div><div class="tool-card"><div class="k">Positive 24h</div><div class="v pos">'+gain.filter(c=>c.change>0).length+'</div><div class="hint">২৪ ঘণ্টায় বেড়েছে</div></div><div class="tool-card"><div class="k">Negative 24h</div><div class="v neg">'+gain.filter(c=>c.change<0).length+'</div><div class="hint">২৪ ঘণ্টায় কমেছে</div></div></div><h3 style="margin-top:17px">Turnover & Market Activity</h3><p class="tool-help">Volume / Market Cap একটি activity ratio; এটি ভবিষ্যৎ মূল্য বা কেনাবেচার সংকেত নয়।</p><div class="tool-table-wrap"><table class="tool-table"><thead><tr><th>Coin</th><th>Rank</th><th>24h Change</th><th>24h Volume</th><th>Volume / Cap</th><th>Details</th></tr></thead><tbody>'+turnoverRows.map(c=>'<tr><td><div class="tool-coin">'+logo(c)+' '+esc(c.symbol)+'</div></td><td>'+esc(c.rank||"—")+'</td><td class="'+(c.change>=0?"pos":"neg")+'" data-tool-change="'+esc(c.id)+'">'+change(c)+'</td><td>'+compact(c.volume)+'</td><td>'+turnover(c)+'</td><td>'+coinLink(c)+'</td></tr>').join("")+'</tbody></table></div><div class="tool-grid" style="margin-top:12px"><div class="tool-card"><div class="k">Top 24h Gainer</div><div class="v pos">'+(gain[0]?esc(gain[0].symbol+" "+change(gain[0])):"—")+'</div><div class="hint">'+(gain[0]?esc(gain[0].name):"ডেটা নেই")+'</div></div><div class="tool-card"><div class="k">Top 24h Loser</div><div class="v neg">'+(gain.length?esc(gain[gain.length-1].symbol+" "+change(gain[gain.length-1])):"—")+'</div><div class="hint">'+(gain.length?esc(gain[gain.length-1].name):"ডেটা নেই")+'</div></div><div class="tool-card"><div class="k">Highest 24h Volume</div><div class="v">'+(liquid[0]?esc(liquid[0].symbol):"—")+'</div><div class="hint">'+(liquid[0]?compact(liquid[0].volume):"ডেটা নেই")+'</div></div></div>';
}
function renderHeatmap(){
 const host=$("#heatmapContent");if(!host)return;
 const data=[...rows()].sort((a,b)=>(b.cap||0)-(a.cap||0));
 if(!data.length){host.innerHTML=empty("Market data লোড হওয়ার অপেক্ষায়।");return}
 host.innerHTML='<div class="heatmap-grid">'+data.map(c=>{
  const v=Number(c.change),n=Number.isFinite(v)?v:0,heat=Math.min(.82,Math.max(.18,Math.abs(n)/18));
  const cls=n>0?"gain":n<0?"loss":"flat";
  return '<button class="heat-tile '+cls+'" style="--heat:'+heat+'" data-tool-details="'+esc(c.id)+'" title="'+esc(c.name)+'">'+logo(c)+'<b>'+esc(c.symbol)+'</b><span data-tool-change="'+esc(c.id)+'">'+change(c)+'</span><small>'+compact(c.cap)+'</small></button>';
 }).join("")+'</div><p class="tool-help" style="margin-top:12px">রঙ ২৪ ঘণ্টার পরিবর্তন দেখায়: সবুজ = বৃদ্ধি, লাল = হ্রাস। Tile-এর আকার সমান; Market Cap নিচে দেখানো হয়েছে।</p>';
}
function renderUnlocks(){
 const host=$("#unlockContent");if(!host)return;
 unlocks=Array.isArray(unlocks)?unlocks:[];
 const now=new Date();now.setHours(0,0,0,0);
 const upcoming=[...unlocks].sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 host.innerHTML='<div class="unlock-form"><div class="tool-field"><label>Coin</label>'+toolCoinSelect("unlockCoin",false)+'</div><div class="tool-field"><label>Unlock Date</label><input class="tool-input" id="unlockDate" type="date"></div><div class="tool-field"><label>Token Amount</label><input class="tool-input" id="unlockAmount" type="number" min="0" step="any" placeholder="e.g. 1000000"></div><div class="tool-field"><label>Source URL</label><input class="tool-input" id="unlockSource" type="url" placeholder="https://..."></div><div class="tool-field full"><label>Notes (optional)</label><input class="tool-input" id="unlockNote" maxlength="180" placeholder="Unlock type, percentage, vesting details..."></div><div class="tool-field full"><button class="tool-btn" id="saveUnlock">＋ Save unlock event</button></div></div><p class="tool-help" style="margin-top:10px">এখানে ইভেন্ট ম্যানুয়ালি যোগ করুন। এটি কোনো verified automatic unlock feed নয়; প্রতিটি ইভেন্টের source link যাচাই করুন।</p>';
 if(!upcoming.length){host.insertAdjacentHTML("beforeend",empty("এখনও কোনো Token Unlock event সংরক্ষণ করা হয়নি।"));return}
 host.insertAdjacentHTML("beforeend",'<div class="tool-table-wrap"><table class="tool-table"><thead><tr><th>Date</th><th>Coin</th><th>Token Amount</th><th>Notes / Source</th><th>Action</th></tr></thead><tbody>'+upcoming.map(e=>{
  const c=coins().find(x=>x.id===e.coinId);
  const days=Math.ceil((new Date(e.date+"T00:00:00")-now)/86400000);
  const when=days<0?"Past event":days===0?"Today":days+" days";
  const src=e.source&&/^https:\/\//i.test(e.source)?'<a href="'+esc(e.source)+'" target="_blank" rel="noopener" style="color:#79d9c4">Source ↗</a>':"No source link";
  return '<tr><td>'+esc(e.date)+'<small style="display:block;color:#8ba4b8">'+when+'</small></td><td>'+esc(c?c.symbol:e.symbol||"Unknown")+'</td><td>'+esc(Number(e.amount).toLocaleString("en-US",{maximumFractionDigits:4}))+'</td><td>'+esc(e.note||"—")+'<br>'+src+'</td><td><button class="tool-btn danger" data-delete-unlock="'+esc(e.id)+'">Delete</button></td></tr>';
 }).join("")+'</tbody></table></div>');
}
function renderNews(){
 const host=$("#newsContent");if(!host)return;
 if(newsBusy){host.innerHTML=empty("Crypto news লোড হচ্ছে…");return}
 if(!newsLoaded){host.innerHTML='<div class="tool-actions"><button class="tool-btn" id="loadNews">↻ Load latest news</button></div>'+empty("সর্বশেষ সংবাদ দেখতে Load latest news চাপুন।");return}
 if(!newsItems.length){host.innerHTML=empty("News feed এখন পাওয়া যায়নি। পরে আবার চেষ্টা করুন।");return}
 host.innerHTML='<div class="tool-actions"><button class="tool-btn secondary" id="reloadNews">↻ Refresh news</button><span class="tool-help" style="margin:0">CryptoCompare News · external source</span></div><div class="news-list">'+newsItems.slice(0,24).map(n=>{
  const link=String(n.url||"");
  const safe=/^https:\/\//i.test(link)?link:"#";
  const date=n.published_on?new Date(n.published_on*1000).toLocaleString():"";
  return '<article class="news-card"><a href="'+esc(safe)+'" target="_blank" rel="noopener">'+esc(n.title||"Untitled crypto news")+'</a><small>'+esc(n.source_info&&n.source_info.name||n.source||"News source")+' · '+esc(date)+'</small></article>';
 }).join("")+'</div>';
}
async function loadNews(){
 if(newsBusy)return;
 newsBusy=true;newsLoaded=false;renderNews();
 try{
  const res=await fetch("https://min-api.cryptocompare.com/data/v2/news/?lang=EN",{cache:"no-store"});
  if(!res.ok)throw new Error("News API "+res.status);
  const json=await res.json();
  newsItems=Array.isArray(json.Data)?json.Data:[];
  newsLoaded=true;
 }catch(e){newsItems=[];newsLoaded=true;console.warn("News feed unavailable",e)}
 finally{newsBusy=false;renderNews()}
}
function portfolioState(){
 const state={};
 const ordered=[...trades].sort((a,b)=>Number(a.time)-Number(b.time));
 for(const t of ordered){
  const s=state[t.coinId]||(state[t.coinId]={qty:0,cost:0,realized:0,buyQty:0,sellQty:0});
  const q=Number(t.qty),p=Number(t.price);
  if(!(q>0&&p>0))continue;
  if(t.side==="buy"){s.cost+=q*p;s.qty+=q;s.buyQty+=q}
  else if(t.side==="sell"&&s.qty>=q){
   const avg=s.qty?s.cost/s.qty:0;s.realized+=(p-avg)*q;s.cost-=avg*q;s.qty-=q;s.sellQty+=q;
  }
 }
 return state;
}
function portfolioTotals(){
 const state=portfolioState();let cost=0,value=0,realized=0,open=0,missingPriceCount=0;
 const positions=Object.entries(state).map(([id,s])=>{
  const c=byId(id),rawPrice=c&&c.price,current=rawPrice==null?NaN:Number(rawPrice);
  const hasPrice=Number.isFinite(current)&&current>0;
  const marketValue=hasPrice?s.qty*current:null;
  const pnl=hasPrice?marketValue-s.cost:null;
  if(hasPrice){cost+=s.cost;value+=marketValue}else if(s.qty>0)missingPriceCount++;
  realized+=s.realized;
  if(s.qty>0)open++;
  return {id,coin:c,qty:s.qty,cost:s.cost,value:marketValue,pnl,realized:s.realized,avg:s.qty?s.cost/s.qty:0,hasPrice};
 }).filter(p=>p.qty>0||p.realized!==0);
 return {positions,cost,value,realized,open,missingPriceCount,unrealized:value-cost,totalPnl:value-cost+realized};
}
function renderPortfolio(){
 const host=$("#portfolioContent");if(!host)return;
 const options=toolCoinSelect("tradeCoin",false);
 const totals=portfolioTotals();
 host.innerHTML='<div class="trade-form"><div class="tool-field"><label>Coin</label>'+options+'</div><div class="tool-field"><label>Transaction</label><select class="tool-select" id="tradeSide"><option value="buy">Paper Buy</option><option value="sell">Paper Sell</option></select></div><div class="tool-field"><label>Quantity</label><input class="tool-input" id="tradeQty" type="number" min="0" step="any" placeholder="0.00"></div><div class="tool-field"><label>Execution Price (USD)</label><input class="tool-input" id="tradePrice" type="number" min="0" step="any" placeholder="0.00"></div><div class="tool-field full"><button class="tool-btn" id="saveTrade">＋ Save paper transaction</button></div></div><p class="tool-help" style="margin-top:10px">এটি সম্পূর্ণ simulated portfolio; কোনো exchange বা wallet-এর সঙ্গে সংযুক্ত নয়। Sell quantity বর্তমান paper holding-এর বেশি হতে পারবে না।</p><div class="portfolio-summary"><div class="tool-card"><div class="k">Current Value</div><div class="v">'+money(totals.value)+'</div></div><div class="tool-card"><div class="k">Priced Cost Basis</div><div class="v">'+money(totals.cost)+'</div></div><div class="tool-card"><div class="k">Unrealized P/L</div><div class="v '+(totals.unrealized>=0?"pos":"neg")+'">'+money(totals.unrealized)+'</div></div><div class="tool-card"><div class="k">Realized P/L</div><div class="v '+(totals.realized>=0?"pos":"neg")+'">'+money(totals.realized)+'</div></div></div>';
 if(!totals.positions.length){host.insertAdjacentHTML("beforeend",empty("Paper Portfolio-তে কোনো transaction নেই।"));return}
 host.insertAdjacentHTML("beforeend",'<div class="tool-table-wrap"><table class="tool-table"><thead><tr><th>Coin</th><th>Quantity</th><th>Avg Cost</th><th>Current</th><th>Value</th><th>Unrealized P/L</th><th>Action</th></tr></thead><tbody>'+totals.positions.map(p=>'<tr><td>'+esc(p.coin?p.coin.symbol:p.id)+'</td><td>'+p.qty.toLocaleString("en-US",{maximumFractionDigits:8})+'</td><td>'+money(p.avg)+'</td><td data-tool-price="'+esc(p.id)+'">'+price(p.coin)+'</td><td>'+money(p.value)+'</td><td class="'+(p.pnl==null?"muted":p.pnl>=0?"pos":"neg")+'">'+money(p.pnl)+'</td><td><button class="tool-btn danger" data-delete-trade="'+esc(p.id)+'">Clear coin</button></td></tr>').join("")+'</tbody></table></div><div class="tool-help" style="margin-top:9px">P/L হিসাব average-cost পদ্ধতিতে করা হয়েছে; fees, taxes ও slippage অন্তর্ভুক্ত নয়।</div>');
}
function renderAnalytics(){
 const host=$("#analyticsContent");if(!host)return;
 const t=portfolioTotals(),roi=t.cost>0?t.unrealized/t.cost*100:0;
 const sorted=[...t.positions].sort((a,b)=>(b.pnl??-Infinity)-(a.pnl??-Infinity));
 const max=Math.max(1,...t.positions.map(p=>Math.abs(p.pnl||0)));
 host.innerHTML='<div class="tool-grid"><div class="tool-card"><div class="k">Portfolio Value</div><div class="v">'+money(t.value)+'</div><div class="hint">'+t.open+' open positions</div></div><div class="tool-card"><div class="k">Unrealized Return</div><div class="v '+(roi>=0?"pos":"neg")+'">'+roi.toFixed(2)+'%</div><div class="hint">Open cost basis-এর তুলনায়</div></div><div class="tool-card"><div class="k">Realized P/L</div><div class="v '+(t.realized>=0?"pos":"neg")+'">'+money(t.realized)+'</div><div class="hint">Completed paper sells</div></div></div><h3 style="margin-top:16px">Position Performance</h3>';
 if(!sorted.length){host.insertAdjacentHTML("beforeend",empty("Analytics দেখতে আগে Paper Portfolio-তে transaction যোগ করুন।"));return}
 host.insertAdjacentHTML("beforeend",'<div class="tool-table-wrap"><table class="tool-table"><thead><tr><th>Coin</th><th>Value</th><th>Unrealized P/L</th><th>Portfolio Weight</th></tr></thead><tbody>'+sorted.map(p=>{
  const weight=t.value>0?(p.value||0)/t.value*100:0;
  return '<tr><td>'+esc(p.coin?p.coin.symbol:p.id)+'</td><td>'+money(p.value)+'</td><td class="'+(p.pnl==null?"muted":p.pnl>=0?"pos":"neg")+'">'+money(p.pnl)+'</td><td>'+weight.toFixed(1)+'%<div class="portfolio-bar"><span style="width:'+Math.min(100,weight)+'%"></span></div></td></tr>';
 }).join("")+'</tbody></table></div><div class="tool-disclaimer">এটি paper portfolio-র হিসাব, বাস্তব রিটার্ন নয়। মূল্য-ডেটা API থেকে পাওয়া সর্বশেষ উপলভ্য দামের ওপর নির্ভরশীল।</div>');
}
function renderBackup(){
 const host=$("#backupContent");if(!host)return;
 host.innerHTML='<div class="backup-drop"><h3>Local Data Backup</h3><p>Watchlist, Price Alerts, Unlock Events, Paper Portfolio এবং Comparison list JSON ফাইলে Export / Import করুন।</p><div class="tool-actions" style="justify-content:center"><button class="tool-btn" id="exportBackup">↓ Export backup</button><label class="tool-btn secondary" for="importBackupFile" style="cursor:pointer">↑ Import backup</label><input id="importBackupFile" type="file" accept="application/json,.json" hidden></div></div><div class="tool-disclaimer">Backup ফাইল ব্যক্তিগতভাবে নিরাপদ স্থানে রাখুন। Import করলে একই ধরনের বর্তমান local data প্রতিস্থাপিত হবে।</div><div class="tool-actions"><span class="tool-help" style="margin:0">Connection status:</span><b style="font-size:10px;color:'+(navigator.onLine?"#62dfb5":"#ff9aa6")+'">'+(navigator.onLine?"Online":"Offline")+'</b><span class="tool-help" style="margin:0">· App shell offline cache supported</span></div>';
}
function renderTool(){
 if(activeTool==="watchlist")renderWatchlist();
 if(activeTool==="compare")renderCompare();
 if(activeTool==="research")renderResearch();
 if(activeTool==="unlocks")renderUnlocks();
 if(activeTool==="heatmap")renderHeatmap();
 if(activeTool==="news")renderNews();
 if(activeTool==="portfolio")renderPortfolio();
 if(activeTool==="analytics")renderAnalytics();
 if(activeTool==="backup")renderBackup();
}
function exportBackup(){
 const data={app:"Crypto 50 Watch",version:1,exportedAt:new Date().toISOString(),favorites:Array.from(favs),alerts:read("crypto20_alerts",{}),unlocks,portfolio:trades,compare:compareIds};
 const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="crypto-50-watch-backup-"+new Date().toISOString().slice(0,10)+".json";
 document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
 if(window.showToast)showToast("Backup export হয়েছে।");
}
async function importBackup(file){
 try{
  if(file.size>2*1024*1024)throw new Error("Backup file 2 MB-এর বেশি হতে পারবে না।");
  const data=JSON.parse(await file.text());
  if(!data||data.app!=="Crypto 50 Watch")throw new Error("এটি Crypto 50 Watch backup নয়।");
  if(!Array.isArray(data.favorites)||!Array.isArray(data.unlocks)||!Array.isArray(data.portfolio)||!Array.isArray(data.compare)||!data.alerts||typeof data.alerts!=="object")throw new Error("Backup structure সঠিক নয়।");
  if(!confirm("Import করলে এই অ্যাপের বর্তমান Watchlist, Alerts, Unlocks ও Paper Portfolio প্রতিস্থাপিত হবে। চালিয়ে যাবেন?"))return;
  favs.clear();data.favorites.filter(id=>coins().some(c=>c.id===id)).forEach(id=>favs.add(id));
  unlocks=data.unlocks.filter(e=>e&&typeof e.date==="string"&&coins().some(c=>c.id===e.coinId)).slice(0,500);
  trades=data.portfolio.filter(t=>t&&coins().some(c=>c.id===t.coinId)&&["buy","sell"].includes(t.side)&&Number(t.qty)>0&&Number(t.price)>0).slice(0,2000);
  compareIds=data.compare.filter(id=>coins().some(c=>c.id===id)).slice(0,4);
  write("crypto50_favorites",Array.from(favs));write("crypto50_unlocks",unlocks);write("crypto50_portfolio",trades);write("crypto50_compare",compareIds);write("crypto20_alerts",data.alerts);
  renderTool();if(window.updateAlertCount)updateAlertCount();
  if(window.showToast)showToast("Backup import সম্পন্ন হয়েছে।");
 }catch(e){if(window.showToast)showToast(e.message||"Backup import করা যায়নি।")}
}
function saveUnlock(){
 const coinId=$("#unlockCoin").value,date=$("#unlockDate").value,amount=Number($("#unlockAmount").value),source=$("#unlockSource").value.trim(),note=$("#unlockNote").value.trim();
 if(!coinId||!date||!(amount>0)){showToast("Coin, date ও সঠিক token amount দিন।");return}
 if(source&&!/^https:\/\//i.test(source)){showToast("Source URL অবশ্যই https:// দিয়ে শুরু হবে।");return}
 const c=coins().find(x=>x.id===coinId);
 unlocks.push({id:"u"+Date.now(),coinId,symbol:c.symbol,date,amount,source,note});
 write("crypto50_unlocks",unlocks);renderUnlocks();showToast("Unlock event সংরক্ষিত হয়েছে।");
}
function saveTrade(){
 const coinId=$("#tradeCoin").value,side=$("#tradeSide").value,qty=Number($("#tradeQty").value),priceValue=Number($("#tradePrice").value);
 if(!coinId||!(qty>0)||!(priceValue>0)){showToast("Coin, quantity ও price সঠিকভাবে দিন।");return}
 if(side==="sell"){
  const state=portfolioState(),held=state[coinId]?state[coinId].qty:0;
  if(qty>held+1e-10){showToast("Paper holding-এর চেয়ে বেশি sell করা যাবে না।");return}
 }
 trades.push({id:"t"+Date.now(),coinId,side,qty,price:priceValue,time:Date.now()});
 write("crypto50_portfolio",trades);renderPortfolio();showToast("Paper transaction সংরক্ষিত হয়েছে।");
}
function addCompare(){
 const id=$("#compareSelect").value;
 if(!id){showToast("একটি coin বেছে নিন।");return}
 if(compareIds.includes(id)){showToast("এই coin ইতিমধ্যে তালিকায় আছে।");return}
 if(compareIds.length>=4){showToast("একসঙ্গে সর্বোচ্চ ৪টি coin তুলনা করা যাবে।");return}
 compareIds.push(id);write("crypto50_compare",compareIds);renderCompare();
}
function refreshLiveToolCells(c){
 $$('[data-tool-price="'+c.id+'"]').forEach(el=>el.textContent=money(c.price));
 $$('[data-tool-change="'+c.id+'"]').forEach(el=>{el.textContent=pct(c.change);el.classList.toggle("pos",c.change>=0);el.classList.toggle("neg",c.change<0)});
}
function init(){
 const nav=$("#mainNav");
 if(nav&&!nav.querySelector('[data-page="tools"]'))nav.insertAdjacentHTML("beforeend",'<button class="nav-tab" data-page="tools">✦ Pro Tools</button>');
 const footer=$(".footer");
 if(footer&&!$("#toolsView")){
  footer.insertAdjacentHTML("beforebegin",'<section class="view-panel" id="toolsView" hidden><div class="page-heading"><button class="back-link" id="toolsBack">← Overview</button><div><span class="eyebrow">CRYPTO 50 WATCH · PRO SUITE</span><h2>Advanced Research Desk</h2><p>Market tracking, research, simulation and personal data tools</p></div></div><div class="tools-hero"><span class="eyebrow">PHASE 1 · 2 · 3</span><h2>One workspace. Smarter market research.</h2><p>Live market data, personal watchlist, comparison, activity research, manual unlock calendar, heatmap, news, paper portfolio and backup.</p></div><div class="tool-tabs">'+[['watchlist','★ Watchlist'],['compare','⇄ Compare'],['research','◈ Research'],['unlocks','◷ Token Unlocks'],['heatmap','▦ Heatmap'],['news','◉ News'],['portfolio','▤ Paper Portfolio'],['analytics','↗ Analytics'],['backup','⇩ Backup']].map(x=>'<button class="tool-tab" data-tool="'+x[0]+'">'+x[1]+'</button>').join("")+'</div><section class="tool-pane" data-tool-pane="watchlist"><h3>Favourite Watchlist</h3><p class="tool-help">যে কয়েনগুলো নজরে রাখতে চান, সেগুলো এখানে সংরক্ষণ করুন। Category list থেকে ☆ Watch চাপুন।</p><div id="watchlistContent"></div></section><section class="tool-pane" data-tool-pane="compare" hidden><h3>Coin Comparison</h3><p class="tool-help">একসঙ্গে সর্বোচ্চ চারটি asset-এর market metrics তুলনা করুন।</p><div id="compareContent"></div></section><section class="tool-pane" data-tool-pane="research" hidden><h3>Research Intelligence</h3><p class="tool-help">দাম, ২৪ ঘণ্টার পরিবর্তন, volume ও turnover ratio দিয়ে market activity পর্যবেক্ষণ করুন।</p><div id="researchContent"></div></section><section class="tool-pane" data-tool-pane="unlocks" hidden><h3>Token Unlock Monitor</h3><p class="tool-help">বিশ্বস্ত source থেকে পাওয়া unlock schedule নিজে যোগ করে track করুন।</p><div id="unlockContent"></div></section><section class="tool-pane" data-tool-pane="heatmap" hidden><h3>Market Heatmap</h3><p class="tool-help">৫০টি কয়েনের ২৪ ঘণ্টার price movement এক নজরে দেখুন।</p><div id="heatmapContent"></div></section><section class="tool-pane" data-tool-pane="news" hidden><h3>Crypto News & Events</h3><p class="tool-help">বাহ্যিক news feed থেকে সর্বশেষ শিরোনাম ও source link।</p><div id="newsContent"></div></section><section class="tool-pane" data-tool-pane="portfolio" hidden><h3>Paper Portfolio</h3><p class="tool-help">বাস্তব অর্থ ব্যবহার না করে কাল্পনিক buy/sell transaction লিখে portfolio হিসাব অনুশীলন করুন।</p><div id="portfolioContent"></div></section><section class="tool-pane" data-tool-pane="analytics" hidden><h3>Performance Analytics</h3><p class="tool-help">Paper portfolio-র value, unrealized return, realized P/L ও position weight।</p><div id="analyticsContent"></div></section><section class="tool-pane" data-tool-pane="backup" hidden><h3>Offline & Backup</h3><p class="tool-help">এই ডিভাইসে সংরক্ষিত ব্যক্তিগত তথ্য JSON backup হিসেবে export/import করুন।</p><div id="backupContent"></div></section><div class="tool-disclaimer">Market data ও সংবাদ তৃতীয় পক্ষের উৎসনির্ভর; latency, API limit বা outage হতে পারে। Paper Portfolio কেবল শিক্ষামূলক simulation। কোনো feature কেনাবেচার নির্দেশ বা ভবিষ্যৎ লাভের নিশ্চয়তা দেয় না। Browser notification পেজ চালু থাকলে price alert দেখাতে পারে; server-based background push-এর জন্য আলাদা backend দরকার।</div></section>');
 }
 const originalShow=window.showPage;
 if(typeof originalShow==="function"){
  window.showPage=function(page){
   originalShow(page);
   const view=$("#toolsView");if(view)view.hidden=page!=="tools";
   const tab=$('#mainNav [data-page="tools"]');if(tab)tab.classList.toggle("active",page==="tools");
  };
 }
 const originalRender=window.render;
 if(typeof originalRender==="function"){
  window.render=function(){originalRender();decorateFavButtons();if(typeof currentPage!=="undefined"&&currentPage==="tools")renderTool()};
 }
 const originalDetail=window.renderCoinDetail;
 if(typeof originalDetail==="function"){
  window.renderCoinDetail=function(){originalDetail.apply(this,arguments);decorateFavButtons()};
 }
 document.addEventListener("click",e=>{
  const t=e.target.closest("button");if(!t)return;
  if(t.dataset.page==="tools"){showTools();return}
  if(t.dataset.tool){toolTab(t.dataset.tool);return}
  if(t.id==="toolsBack"){showOverview();return}
  if(t.dataset.fav){toggleFav(t.dataset.fav);return}
  if(t.dataset.unfav){toggleFav(t.dataset.unfav);return}
  if(t.dataset.toolDetails){openCoinDetails(t.dataset.toolDetails);return}
  if(t.dataset.removeCompare){compareIds=compareIds.filter(id=>id!==t.dataset.removeCompare);write("crypto50_compare",compareIds);renderCompare();return}
  if(t.id==="addCompare"){addCompare();return}
  if(t.id==="saveUnlock"){saveUnlock();return}
  if(t.dataset.deleteUnlock){unlocks=unlocks.filter(x=>x.id!==t.dataset.deleteUnlock);write("crypto50_unlocks",unlocks);renderUnlocks();return}
  if(t.id==="saveTrade"){saveTrade();return}
  if(t.dataset.deleteTrade){
   if(!confirm("এই coin-এর সব paper transaction মুছে ফেলবেন?"))return;
   trades=trades.filter(x=>x.coinId!==t.dataset.deleteTrade);write("crypto50_portfolio",trades);renderPortfolio();return;
  }
  if(t.id==="exportBackup"){exportBackup();return}
  if(t.id==="loadNews"||t.id==="reloadNews"){loadNews();return}
 });
 document.addEventListener("change",e=>{
  if(e.target.id==="importBackupFile"&&e.target.files&&e.target.files[0])importBackup(e.target.files[0]);
 });
 const oldUpdate=window.updateLivePrice;
 if(typeof oldUpdate==="function"){
  window.updateLivePrice=function(){oldUpdate.apply(this,arguments);const c=arguments[0];if(c)refreshLiveToolCells(c)};
 }
 const oldNotify=$("#notifyBtn");
 if(oldNotify){
  const note=document.createElement("span");note.className="small";note.style.display="none";
  oldNotify.insertAdjacentElement("afterend",note);
 }
 window.addEventListener("online",()=>{if(window.showToast)showToast("Internet connection restored.")});
 window.addEventListener("offline",()=>{if(window.showToast)showToast("Offline mode: cached app shell is available.")});
 decorateFavButtons();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
