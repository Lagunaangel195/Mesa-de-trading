/* Motor de señales de Mesa de trading.
   Lo usan la app (navegador) y el vigilante de avisos (Node, en GitHub Actions),
   para que las reglas sean exactamente las mismas en los dos sitios. */
(function(g){
const dec=p=>Math.abs(p)<2?4:2;
const fN=(x,d=2)=>isFinite(x)?x.toLocaleString('es-ES',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const fP=x=>fN(x,dec(x));
const sma=(a,n)=>a.map((_,i)=>i<n-1?null:a.slice(i-n+1,i+1).reduce((s,x)=>s+x,0)/n);
function rsi(c,n=14){const o=Array(c.length).fill(null);let g=0,l=0;for(let i=1;i<c.length;i++){const d=c[i]-c[i-1],up=Math.max(d,0),dn=Math.max(-d,0);
 if(i<=n){g+=up;l+=dn;if(i===n){g/=n;l/=n;o[i]=l?100-100/(1+g/l):100}}else{g=(g*(n-1)+up)/n;l=(l*(n-1)+dn)/n;o[i]=l?100-100/(1+g/l):100}}return o}
function atr(b,n=14){const o=Array(b.length).fill(null);let a=0;for(let i=1;i<b.length;i++){const tr=Math.max(b[i].high-b[i].low,Math.abs(b[i].high-b[i-1].close),Math.abs(b[i].low-b[i-1].close));
 if(i<=n){a+=tr;if(i===n){a/=n;o[i]=a}}else{a=(a*(n-1)+tr)/n;o[i]=a}}return o}
const IVS={'5m':{s:300,b:'5m',t:'5min',h:'1h',n:'5 min'},'15m':{s:900,b:'15m',t:'15min',h:'1h',n:'15 min'},'1h':{s:3600,b:'1h',t:'1h',h:'4h',n:'1 hora'},'4h':{s:14400,b:'4h',t:'4h',h:'1d',n:'4 horas'},'1d':{s:86400,b:'1d',t:'1day',h:'1w',n:'diario'},'1w':{s:604800,b:'1w',t:'1week',h:null,n:'semanal'}};
const CRYPTO=/^(BTC|ETH|SOL|XRP|ADA|DOGE|BNB|LTC|AVAX|DOT|LINK|MATIC|TRX|SHIB|TON|PEPE|SUI|NEAR|ATOM|UNI|BCH|XLM)/;
const SETN={pb:'Pullback a la media de 20',br:'Ruptura de rango de 20 velas',rv:'Giro con vela envolvente'};
function mapSym(sym){const u=String(sym).toUpperCase().trim(),[ex,b0]=u.includes(':')?u.split(':'):['',u],b=b0.replace(/\.P$/,'');
 if(ex==='BINANCE'||/USDT$/.test(b))return{src:'bin',s:b.replace('/','')};
 if(['BITSTAMP','COINBASE','KRAKEN','BITFINEX','BYBIT','OKX','CRYPTO'].includes(ex)||(CRYPTO.test(b)&&/USDC?$/.test(b)))return{src:'bin',s:b.replace('/','').replace(/USDC?$/,'')+'USDT'};
 const MAP={SPXUSD:'SPY',NSXUSD:'QQQ',DJI:'DIA',SPX:'SPY',NDX:'QQQ',US30USD:'DIA',GOLD:'XAU/USD',XAUUSD:'XAU/USD',SILVER:'XAG/USD',XAGUSD:'XAG/USD'};
 if(MAP[b])return{src:'td',s:MAP[b],note:/^(SPX|NSX|DJI|NDX|US30)/.test(b)?`Para el índice se usa ${MAP[b]}, el ETF que lo replica.`:''};
 if(/!/.test(b)||['CME_MINI','CME','NYMEX','COMEX','CBOT'].includes(ex)||/USOIL|UKOIL/.test(b))return{src:'none'};
 if(['FX','OANDA','FX_IDC','FOREXCOM','PEPPERSTONE','FXCM','SAXO'].includes(ex)&&/^[A-Z]{6}$/.test(b))return{src:'td',s:b.slice(0,3)+'/'+b.slice(3)};
 return{src:'td',s:b}}
function ema(a,n){const k=2/(n+1),o=Array(a.length).fill(null);let e=null;for(let i=0;i<a.length;i++){if(a[i]==null)continue;if(e==null){if(i>=n-1&&a[i-n+1]!=null){e=a.slice(i-n+1,i+1).reduce((s,x)=>s+x,0)/n;o[i]=e}}else{e=a[i]*k+e*(1-k);o[i]=e}}return o}
function adxCalc(B,n=14){const L=B.length,o=Array(L).fill(null),pd=Array(L).fill(null),md=Array(L).fill(null);let tr=0,p=0,m=0,ad=null;const dxs=[];
 for(let i=1;i<L;i++){const up=B[i].h-B[i-1].h,dn=B[i-1].l-B[i].l,P=up>dn&&up>0?up:0,M=dn>up&&dn>0?dn:0,T=Math.max(B[i].h-B[i].l,Math.abs(B[i].h-B[i-1].c),Math.abs(B[i].l-B[i-1].c));
  if(i<=n){tr+=T;p+=P;m+=M}else{tr=tr-tr/n+T;p=p-p/n+P;m=m-m/n+M}
  if(i>=n&&tr>0){const a=100*p/tr,b=100*m/tr,dx=a+b?100*Math.abs(a-b)/(a+b):0;pd[i]=a;md[i]=b;if(ad==null){dxs.push(dx);if(dxs.length===n)ad=dxs.reduce((s,x)=>s+x,0)/n}else ad=(ad*(n-1)+dx)/n;o[i]=ad}}
 return{adx:o,pdi:pd,mdi:md}}
function indicators(B){const c=B.map(b=>b.c),v=B.map(b=>b.v);
 const I={e20:ema(c,20),e50:ema(c,50),e200:ema(c,200),rsi:rsi(c),atr:atr(B.map(b=>({high:b.h,low:b.l,close:b.c}))),...adxCalc(B),vs:sma(v,20),hasVol:v.filter(x=>x>0).length>B.length*.8};
 const e12=ema(c,12),e26=ema(c,26),line=c.map((_,i)=>e26[i]==null?null:e12[i]-e26[i]),sg=ema(line,9);I.hist=line.map((x,i)=>x==null||sg[i]==null?null:x-sg[i]);
 const st=Array(B.length).fill(0),H=[],Lw=[];let cur=0;
 for(let j=4;j<B.length;j++){const i=j-2;
  if(B[i].h>B[i-1].h&&B[i].h>B[i-2].h&&B[i].h>=B[i+1].h&&B[i].h>=B[i+2].h)H.push(B[i].h);
  if(B[i].l<B[i-1].l&&B[i].l<B[i-2].l&&B[i].l<=B[i+1].l&&B[i].l<=B[i+2].l)Lw.push(B[i].l);
  if(H.length>1&&Lw.length>1){const hh=H[H.length-1]>H[H.length-2],hl=Lw[Lw.length-1]>Lw[Lw.length-2];cur=hh&&hl?1:!hh&&!hl?-1:0}st[j]=cur}
 I.st=st;return I}
function htfAlign(B,iv,HB){if(!HB||HB.length<60)return B.map(()=>0);const hc=HB.map(b=>b.c),h20=ema(hc,20),h50=ema(hc,50),hs=IVS[IVS[iv].h].s,ls=IVS[iv].s;
 const tr=HB.map((b,k)=>h50[k]==null?0:b.c>h50[k]&&h20[k]>h50[k]?1:b.c<h50[k]&&h20[k]<h50[k]?-1:0);let k=-1;
 return B.map(b=>{while(k+1<HB.length&&HB[k+1].t+hs<=b.t+ls)k++;return k>=0?tr[k]:0})}
function setupAt(B,I,i){const b=B[i],p=B[i-1],a=I.atr[i];if(i<21||!a||I.e50[i]==null||I.e200[i]==null||I.rsi[i]==null)return null;
 const e20=I.e20[i],e50=I.e50[i],e200=I.e200[i],r=I.rsi[i],out=[];
 const lo=k=>Math.min(...B.slice(i-k+1,i+1).map(x=>x.l)),hi=k=>Math.max(...B.slice(i-k+1,i+1).map(x=>x.h));
 const up=e20>e50&&e50>e200&&b.c>e200,dn=e20<e50&&e50<e200&&b.c<e200;
 if(up&&lo(3)<=e20*1.001&&b.c>e20&&b.c>b.o&&b.c>p.h&&r>40&&r<70)out.push({dir:1,k:'pb',stop:lo(5)-.2*a});
 if(dn&&hi(3)>=e20*.999&&b.c<e20&&b.c<b.o&&b.c<p.l&&r<60&&r>30)out.push({dir:-1,k:'pb',stop:hi(5)+.2*a});
 const pH=Math.max(...B.slice(i-20,i).map(x=>x.h)),pL=Math.min(...B.slice(i-20,i).map(x=>x.l)),vol=!I.hasVol||b.v>1.5*(I.vs[i]||Infinity),adxOk=(I.adx[i]||0)>20;
 if(b.c>pH&&p.c<=pH&&vol&&adxOk&&b.c>e50)out.push({dir:1,k:'br',stop:pH-.5*a});
 if(b.c<pL&&p.c>=pL&&vol&&adxOk&&b.c<e50)out.push({dir:-1,k:'br',stop:pL+.5*a});
 const rs=I.rsi.slice(i-3,i).filter(x=>x!=null),engU=b.c>b.o&&p.c<p.o&&b.c>=p.o&&b.o<=p.c,engD=b.c<b.o&&p.c>p.o&&b.c<=p.o&&b.o>=p.c;
 if(rs.length&&b.c>e200&&Math.min(...rs)<35&&r>I.rsi[i-1]&&engU)out.push({dir:1,k:'rv',stop:Math.min(b.l,p.l)-.2*a});
 if(rs.length&&b.c<e200&&Math.max(...rs)>65&&r<I.rsi[i-1]&&engD)out.push({dir:-1,k:'rv',stop:Math.max(b.h,p.h)+.2*a});
 for(const s of out){if((s.stop-b.c)*s.dir>=0)s.stop=b.c-s.dir*.5*a;let risk=Math.abs(b.c-s.stop);if(risk<.5*a){s.stop=b.c-s.dir*.5*a;risk=.5*a}if(risk<=3*a)return{...s,entry:b.c,risk}}
 return null}
function backtest(B,I,htf){const res={pb:[],br:[],rv:[]},sigs=[];let busy=-1;
 for(let i=201;i<B.length-1;i++){if(i<=busy)continue;const s=setupAt(B,I,i);if(!s||htf[i]===-s.dir)continue;
  const en=B[i+1].o,risk=(en-s.stop)*s.dir;if(!(risk>0))continue;const tg=en+s.dir*2*risk,end=Math.min(B.length,i+41);let R=null,j=i+1;
  for(;j<end;j++){const b=B[j];if(s.dir===1?b.l<=s.stop:b.h>=s.stop){R=-1;break}if(s.dir===1?b.h>=tg:b.l<=tg){R=2;break}}
  if(R==null){if(j>=B.length&&i+41>B.length){sigs.push({...s,i,open:true});break}R=(B[j-1].c-en)*s.dir/risk}
  res[s.k].push(R);sigs.push({...s,i,R});busy=j}
 return{res,sigs}}
function scoreAt(B,I,i,h){const b=B[i],items=[];let s=0;const add=(d,w,t)=>{items.push({d,t});s+=d*w};
 const e20=I.e20[i],e50=I.e50[i],e200=I.e200[i];
 if(e200!=null){const o=e20>e50&&e50>e200?1:e20<e50&&e50<e200?-1:0;add(o,20,o>0?'Medias ordenadas al alza (20 > 50 > 200)':o<0?'Medias ordenadas a la baja (20 < 50 < 200)':'Medias mezcladas: sin tendencia limpia');
  add(b.c>e200?1:-1,10,`Precio ${b.c>e200?'sobre':'bajo'} la media de 200 (${fP(e200)})`)}
 const hs=I.hist[i],hp=I.hist[i-1];if(hs!=null)add(hs>0&&hs>=hp?1:hs<0&&hs<=hp?-1:0,15,hs>0?(hs>=hp?'MACD positivo y acelerando':'MACD positivo pero frenando'):(hs<=hp?'MACD negativo y acelerando':'MACD negativo pero frenando'));
 const r=I.rsi[i];if(r!=null)add(r>55&&r<70?1:r<45&&r>30?-1:0,10,`RSI ${fN(r,0)}`+(r>=70?': sobrecompra, no compres tarde':r<=30?': sobreventa, no vendas tarde':r>55?': domina la compra':r<45?': domina la venta':': zona neutral'));
 const ax=I.adx[i]||0;add(ax>22?(I.pdi[i]>I.mdi[i]?1:-1):0,10,ax>22?`ADX ${fN(ax,0)}: movimiento con fuerza ${I.pdi[i]>I.mdi[i]?'compradora':'vendedora'}`:`ADX ${fN(ax,0)}: sin fuerza, mercado lateral`);
 add(I.st[i],15,I.st[i]===1?'Máximos y mínimos crecientes':I.st[i]===-1?'Máximos y mínimos decrecientes':'Estructura sin dirección');
 if(I.hasVol){const hv=b.v>1.2*(I.vs[i]||Infinity);add(hv?(b.c>=b.o?1:-1):0,5,hv?`Volumen alto en vela ${b.c>=b.o?'alcista':'bajista'}`:'Volumen normal')}else items.push({d:0,t:'Este mercado no da volumen fiable'});
 add(h,15,h===1?'Temporalidad mayor alcista':h===-1?'Temporalidad mayor bajista':'Temporalidad mayor sin dirección');
 return{s,items}}
function stat(a){const n=a.length,pos=a.filter(r=>r>0),sp=pos.reduce((s,x)=>s+x,0),sn=-a.filter(r=>r<=0).reduce((s,x)=>s+x,0);return{n,wr:n?pos.length/n:NaN,exp:n?(sp-sn)/n:NaN,pf:sn?sp/sn:sp?Infinity:NaN}}
function analyzeCore(B,HB,iv,minN=8){const I=indicators(B),htf=htfAlign(B,iv,HB),L=B.length-1,bt=backtest(B,I,htf),sc=scoreAt(B,I,L,htf[L]),st={};for(const k in bt.res)st[k]=stat(bt.res[k]);
 const s=setupAt(B,I,L);let verdict={kind:'none'};
 if(s&&htf[L]!==-s.dir){const h=st[s.k];verdict={kind:h.n>=minN&&h.exp>0?'ok':'warn',s,h}}else if(s)verdict={kind:'against',s};
 return{B,I,htf,L,bt,sc,st,verdict,iv}}
function closedOnly(bars,iv,now=Date.now()/1000){const out=bars.slice();while(out.length&&out[out.length-1].t+IVS[iv].s>now)out.pop();return out}
function parseBinance(j){return j.map(k=>({t:Math.round(k[0]/1000),o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]}))}
function parseTD(j){return j.values.map(x=>({t:Math.round(Date.parse(String(x.datetime).length<=10?x.datetime+'T00:00:00Z':String(x.datetime).replace(' ','T')+'Z')/1000),o:+x.open,h:+x.high,l:+x.low,c:+x.close,v:+(x.volume||0)})).filter(b=>isFinite(b.c)&&isFinite(b.t)).sort((a,b)=>a.t-b.t)}
g.Engine={IVS,SETN,mapSym,sma,rsi,atr,ema,adxCalc,indicators,htfAlign,setupAt,backtest,scoreAt,stat,analyzeCore,closedOnly,parseBinance,parseTD,fP,fN};
})(typeof window!=='undefined'?window:globalThis);
