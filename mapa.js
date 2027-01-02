// Mapa do percurso: MapLibre + OpenFreeMap, com estilo próprio em verde e preto.
// Uso: Mapa.abre({C, T, P, km, pace, rapido, legenda}) e Mapa.fecha()
window.Mapa=(()=>{
const $=i=>document.getElementById(i),OFM='https://tiles.openfreemap.org';
let map=null,dados=null,tocando=0,mk=null,inicio=0,feito=0,vez=0,sumiu=0;
const tx=['coalesce',['get','name:pt'],['get','name']],cl=(...a)=>['match',['get','class'],a,true,false],zw=(...a)=>['interpolate',['exponential',1.5],['zoom'],...a];
const via=(id,classes,cor,w,extra)=>({id,type:'line',source:'m','source-layer':'transportation',filter:['all',cl(...classes),['!=',['get','brunnel'],'tunnel']],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':cor,'line-width':zw(...w),...extra}});
const estilo=()=>({version:8,glyphs:OFM+'/fonts/{fontstack}/{range}.pbf',sources:{m:{type:'vector',url:OFM+'/planet'}},light:{anchor:'map',position:[1.3,210,35],intensity:.35},layers:[
  {id:'fundo',type:'background',paint:{'background-color':'#0b110d'}},
  {id:'verde',type:'fill',source:'m','source-layer':'landcover',filter:cl('wood','grass','farmland'),paint:{'fill-color':['match',['get','class'],'wood','#10261a','#0f1f16'],'fill-opacity':.9}},
  {id:'parque',type:'fill',source:'m','source-layer':'park',paint:{'fill-color':'#11291b'}},
  {id:'uso',type:'fill',source:'m','source-layer':'landuse',filter:cl('pitch','track','stadium','school','university','hospital','cemetery'),paint:{'fill-color':['match',['get','class'],['pitch','track','stadium'],'#15362250','#111a14']}},
  {id:'agua',type:'fill',source:'m','source-layer':'water',paint:{'fill-color':'#0a2530'}},
  {id:'rio',type:'line',source:'m','source-layer':'waterway',paint:{'line-color':'#0d2f3c','line-width':zw(10,.6,18,6)}},
  {id:'trilha',type:'line',source:'m','source-layer':'transportation',minzoom:14,filter:cl('path'),layout:{'line-cap':'round'},paint:{'line-color':'#31483a','line-width':zw(14,.8,18,2.5),'line-dasharray':[1.5,1.8]}},
  via('rua',['minor','service'],'#26342b',[12,.5,15,3,18,14],{}),
  via('avenida0',['secondary','tertiary','primary','trunk','motorway'],'#0b110d',[10,1.6,15,9,18,28],{}),
  via('avenida',['secondary','tertiary'],'#314539',[10,.8,15,6,18,22],{}),
  via('principal',['primary','trunk','motorway'],'#3a5143',[8,.8,15,7.5,18,26],{}),
  {id:'trem',type:'line',source:'m','source-layer':'transportation',filter:cl('rail','transit'),paint:{'line-color':'#2b352f','line-width':1.2,'line-dasharray':[3,3]}},
  {id:'predio',type:'fill-extrusion',source:'m','source-layer':'building',minzoom:14,paint:{'fill-extrusion-color':'#1b2720','fill-extrusion-height':['coalesce',['get','render_height'],5],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':.75}},
  {id:'n-rua',type:'symbol',source:'m','source-layer':'transportation_name',minzoom:14,layout:{'symbol-placement':'line','text-field':tx,'text-font':['Noto Sans Regular'],'text-size':['interpolate',['linear'],['zoom'],14,10.5,18,14],'symbol-spacing':320},paint:{'text-color':'#8ba396','text-halo-color':'#0b110d','text-halo-width':1.6}},
  {id:'n-agua',type:'symbol',source:'m','source-layer':'water_name',layout:{'text-field':tx,'text-font':['Noto Sans Regular'],'text-size':12},paint:{'text-color':'#4f8a9c','text-halo-color':'#0a2530','text-halo-width':1}},
  {id:'n-lugar',type:'symbol',source:'m','source-layer':'place',filter:cl('city','town','village','suburb','quarter','neighbourhood'),layout:{'text-field':tx,'text-font':['Noto Sans Bold'],'text-variable-anchor':['center','left','right','bottom','top'],'text-radial-offset':1.3,'text-justify':'auto','text-size':['match',['get','class'],'city',18,'town',16,13],'text-max-width':8},paint:{'text-color':'#c9d8ce','text-halo-color':'#0b110d','text-halo-width':1.8,'text-opacity':['interpolate',['linear'],['zoom'],14,1,16.5,.55]}}
]});
// lugar reservado para marcadores e percurso: os nomes do mapa desviam em vez de ficar atrás
// pts: [[lon,lat], tamanho em px, [dx,dy] em px]
function reserva(m,pts){
  if(!m.hasImage('vazio'))m.addImage('vazio',{width:16,height:16,data:new Uint8Array(1024)});
  const data={type:'FeatureCollection',features:pts.map(([c,t,o=[0,0]])=>({type:'Feature',properties:{t:t/16,o:[o[0]*16/t,o[1]*16/t]},geometry:{type:'Point',coordinates:c}}))},f=m.getSource('reserva');
  if(f)return f.setData(data);m.addSource('reserva',{type:'geojson',data});
  m.addLayer({id:'reserva',type:'symbol',source:'reserva',layout:{'icon-image':'vazio','icon-size':['get','t'],'icon-offset':['get','o'],'icon-allow-overlap':true,'icon-padding':1}});
}
const aoLongo=(d,n=90)=>{const t=d.C.at(-1),q=Math.min(n,Math.max(12,Math.round(t/35)));return Array.from({length:q+1},(_,i)=>[naDist(t*i/q,d),12])};
// baixa a biblioteca só na primeira vez que um mapa é aberto
let lib=null;
const carrega=()=>lib||(lib=new Promise((ok,er)=>{const l=document.createElement('link');l.rel='stylesheet';l.href='maplibre-gl.css';document.head.append(l);const s=document.createElement('script');s.src='maplibre-gl.js';s.onload=()=>ok(window.maplibregl);s.onerror=()=>{lib=null;er()};document.head.append(s)}));
const calmo=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
// posição a uma distância (m) ou a um tempo (s) do percurso
const acha=(V,x)=>{let a=0,b=V.length-1;while(b-a>1){const m=a+b>>1;V[m]<=x?a=m:b=m}return[a,V[b]>V[a]?Math.min(1,Math.max(0,(x-V[a])/(V[b]-V[a]))):0]};
const em=(i,k,{X}=dados)=>{const a=X[i],b=X[Math.min(i+1,X.length-1)];return[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]},naDist=(m,d=dados)=>em(...acha(d.C,m),d);
// lento escuro, rápido claro: a mesma cor verde, do escuro ao quase branco
const RAMPA=[[0,[18,104,55]],[.5,[31,209,95]],[1,[226,255,234]]];
const cor=v=>{v=Math.min(1,Math.max(0,v));const i=v<.5?0:1,[a,A]=RAMPA[i],[b,B]=RAMPA[i+1],k=(v-a)/(b-a);return`rgb(${A.map((x,j)=>Math.round(x+(B[j]-x)*k)).join(',')})`};
function degrade(d=dados){
  const{pace,km}=d,v=pace.map(a=>a[1]).sort((a,b)=>a-b),r=v[Math.floor(v.length*.08)],l=v[Math.floor(v.length*.92)];d.r=r;d.l=l;
  const o=['interpolate',['linear'],['line-progress']];let u=-1;for(const[x,p]of pace){const k=Math.min(1,x/km);if(k<=u)continue;u=k;o.push(k,cor(l-r<15?.5:(l-p)/(l-r)))}return o.length>6?o:'#1fd15f';
}
const el=(c,h)=>{const e=document.createElement('div');e.className=c;e.innerHTML=h;return e};
const moldura=()=>{const c=$('map').classList.contains('cheio'),b=dados.X.reduce((b,p)=>b.extend(p),new maplibregl.LngLatBounds(dados.X[0],dados.X[0])),s=parseFloat(getComputedStyle($('mapui')).paddingTop)||0;
  return[b,{padding:c?{top:s+80,bottom:110,left:46,right:84}:{top:s+52,bottom:98,left:40,right:92},maxZoom:17}]};
const enquadra=an=>{const[b,o]=moldura();const t=dados.tres,c=map.cameraForBounds(b,{...o,pitch:t?50:0,bearing:t?-18:0});if(c)map.easeTo({center:c.center,zoom:c.zoom+(t?.35:0),pitch:t?50:0,bearing:t?-18:0,padding:{top:0,bottom:0,left:0,right:0},duration:an&&!calmo()?700:0})};
function botoes(){const c=$('map').classList.contains('cheio'),u=(i,n)=>{$(i).innerHTML=`<svg class="i"><use href="#i-${n}"/></svg>`};u('mp-play',tocando?'pause':'play');$('mp-play').setAttribute('aria-label',tocando?'Parar replay':'Rever a corrida');u('mp-tela',c?'fecha':'amplia');$('mp-tela').setAttribute('aria-label',c?'Fechar mapa':'Ampliar mapa');$('mp-3d').setAttribute('aria-pressed',!!dados?.tres);$('mp-alvo').hidden=!c}
function tela(c){
  if(!map)return;$('map').classList.toggle('cheio',c);document.documentElement.style.overflow=c?'hidden':'';for(const g of['dragPan','scrollZoom','touchZoomRotate','doubleClickZoom','dragRotate','touchPitch','keyboard'])map[g][c?'enable':'disable']();map.resize();enquadra(true);botoes();$('mp-tela').focus({preventScroll:true});
}
const hms=s=>{s=Math.round(s);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function marca(m){if(!map||!mk)return;if(m==null){mk.getElement().style.visibility='hidden';return}mk.setLngLat(naDist(m));mk.getElement().style.visibility='visible'}
function para(){if(!tocando)return;cancelAnimationFrame(tocando);tocando=0;marca(null);$('mp-info').hidden=true;if(map?.getLayer('rota')){map.setPaintProperty('rota','line-opacity',1);map.getSource('feito').setData({type:'Feature',geometry:{type:'LineString',coordinates:[]}})}botoes()}
function toca(){
  if(!map||!map.getLayer('rota'))return;if(tocando)return para();const{T,C,X,pace}=dados,tt=T.at(-1),dur=Math.min(18,Math.max(9,tt/90))*1000;inicio=0;feito=0;map.setPaintProperty('rota','line-opacity',.28);$('mp-info').hidden=false;
  const passo=t=>{inicio=inicio||t;const k=Math.min(1,(t-inicio)/dur),s=tt*k,[i,q]=acha(T,s),p=em(i,q),m=C[i]+((C[i+1]??C[i])-C[i])*q;mk.setLngLat(p);mk.getElement().style.visibility='visible';
    if(t-feito>45||k==1){feito=t;map.getSource('feito').setData({type:'Feature',geometry:{type:'LineString',coordinates:[...X.slice(0,i+1),p]}});const[j]=acha(pace.map(a=>a[0]),m/1000);$('mp-info').innerHTML=`<span><b>${(m/1000).toFixed(2).replace('.',',')}</b> km</span><span><b>${hms(pace[j][1])}</b> /km</span><span><b>${hms(s)}</b></span>`}
    if(k<1)tocando=requestAnimationFrame(passo);else{tocando=setTimeout(para,1600)}};
  tocando=requestAnimationFrame(passo);botoes();
}
async function abre(d){
  fecha();const eu=++vez;dados={...d,X:d.P.map(a=>[a[1],a[0]]),tres:false};const g=degrade();
  $('mp-leg').innerHTML=dados.l-dados.r<15?'':`<span>${hms(dados.l)}</span><i></i><span>${hms(dados.r)}</span>`;$('mp-leg').hidden=dados.l-dados.r<15;botoes();
  let M;try{M=await carrega()}catch{return}if(eu!=vez)return;
  try{map=new M.Map({container:'mapgl',style:estilo(),center:dados.X[0],zoom:14,attributionControl:{compact:true},interactive:true,maxPitch:65,pitchWithRotate:true,fadeDuration:150})}catch{map=null;return} // sem WebGL fica o traçado simples
  for(const g1 of['dragPan','scrollZoom','touchZoomRotate','doubleClickZoom','dragRotate','touchPitch','keyboard','boxZoom'])map[g1].disable();
  map.on('error',()=>{});enquadra(false);
  const poe=()=>{if(eu!=vez||!map||map.getSource('rota'))return;const linha={type:'Feature',geometry:{type:'LineString',coordinates:dados.X}},lay={'line-cap':'round','line-join':'round'};
    map.addSource('rota',{type:'geojson',lineMetrics:true,data:linha});map.addSource('feito',{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:[]}}});const sob=map.getLayer('n-rua')?'n-rua':undefined;
    map.addLayer({id:'brilho',type:'line',source:'rota',layout:lay,paint:{'line-color':'#1fd15f','line-width':zw(11,10,17,26),'line-blur':zw(11,8,17,20),'line-opacity':.3}},sob);
    map.addLayer({id:'borda',type:'line',source:'rota',layout:lay,paint:{'line-color':'#050806','line-width':zw(11,5.5,17,13)}},sob);
    if(dados.rapido){const{de,ate}=dados.rapido,i=acha(dados.C,de)[0]+1,j=acha(dados.C,ate)[0];map.addSource('melhor',{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:[naDist(de),...dados.X.slice(i,j+1),naDist(ate)]}}});map.addLayer({id:'melhor',type:'line',source:'melhor',layout:lay,paint:{'line-color':'#fff','line-width':zw(11,6.5,17,14)}},sob)}
    map.addLayer({id:'rota',type:'line',source:'rota',layout:lay,paint:{'line-width':zw(11,3.5,17,9),...(typeof g=='string'?{'line-color':g}:{'line-gradient':g})}},sob);
    map.addLayer({id:'feito',type:'line',source:'feito',layout:lay,paint:{'line-color':'#eafff0','line-width':zw(11,3.5,17,9)}},sob);
    const X=dados.X,A=X[0],B=X.at(-1),perto=Math.hypot((A[0]-B[0])*Math.cos(A[1]*Math.PI/180),A[1]-B[1])*111195<150,longe=(p,q,n)=>{const a=map.project(p),b=map.project(q);return Math.hypot(a.x-b.x,a.y-b.y)>n},livre=p=>longe(p,A,perto?36:27)&&longe(p,B,perto?36:27),poeM=(e,p,o={})=>new M.Marker({element:e,...o}).setLngLat(p).addTo(map);
    for(let k=1;k<=Math.floor(dados.km+.001);k++)if(dados.km<=25&&livre(naDist(k*1000)))poeM(el('mk-km',`<b>${k}</b>`),naDist(k*1000));
    poeM(el('mk-pt ini','<i></i>'),A,{offset:perto?[-14,0]:[0,0]});poeM(el('mk-pt fim','<svg class="i"><use href="#i-flag"/></svg>'),B,{offset:perto?[14,0]:[0,0]});
    if(dados.rapido)poeM(el('mk-md',dados.rapido.svg),naDist(dados.rapido.meio),{anchor:'bottom',offset:[0,4]});
    const kms=[];for(let k=1;dados.km<=25&&k<=Math.floor(dados.km+.001);k++)if(livre(naDist(k*1000)))kms.push([naDist(k*1000),28]);
    reserva(map,[...aoLongo(dados),...kms,[A,30,perto?[-14,0]:[0,0]],[B,30,perto?[14,0]:[0,0]],...(dados.rapido?[[naDist(dados.rapido.meio),34,[0,-14]]]:[])]);
    mk=poeM(el('mk-eu','<i></i>'),A);mk.getElement().style.visibility='hidden';
    $('map').classList.add('pronto');
    if(!calmo()){map.setPaintProperty('rota','line-opacity',0);map.setPaintProperty('rota','line-opacity-transition',{duration:350});const C=dados.C,tt=C.at(-1),fonte=map.getSource('feito');let t0=0;
      const risca=t=>{if(eu!=vez||!map||tocando)return;t0=t0||t;const k=Math.min(1,(t-t0)/1100),e=1-(1-k)**3,[i]=acha(C,tt*e);fonte.setData({type:'Feature',geometry:{type:'LineString',coordinates:[...X.slice(0,i+1),naDist(tt*e)]}});if(k<1)requestAnimationFrame(risca);else{map.setPaintProperty('rota','line-opacity',1);setTimeout(()=>{if(eu==vez&&map&&!tocando)fonte.setData({type:'Feature',geometry:{type:'LineString',coordinates:[]}})},360)}};requestAnimationFrame(risca)}};
  if(map.isStyleLoaded())poe();else map.once('styledata',()=>{const t=()=>{if(eu!=vez||!map)return;try{poe()}catch{setTimeout(t,80)}};t()});
}
function fecha(){vez++;if(tocando){cancelAnimationFrame(tocando);clearTimeout(tocando);tocando=0}$('mp-info').hidden=true;$('map').classList.remove('pronto','cheio');document.documentElement.style.overflow='';mk=null;if(map){try{map.remove()}catch{}map=null}}
// Miniaturas da lista: um único mapa escondido desenha cada percurso, vira imagem e fica guardado no aparelho
const MV='mini-2-',prontas={},fila=[];let mm=null,ocupado=false,fimMini=0,falhou=false;
const poeMini=at=>{for(const e of document.querySelectorAll(`[data-mapa="${at}"]`))if(!e.querySelector('img')){const i=new Image;i.alt='';i.src=prontas[at];i.decode().catch(()=>{}).then(()=>{if(!e.querySelector('img')){e.append(i);requestAnimationFrame(()=>requestAnimationFrame(()=>i.classList.add('on')))}})}};
if(window.caches)caches.open('mapas').then(async c=>{for(const r of await c.keys())if(!r.url.includes(MV))c.delete(r)}).catch(()=>{});
const cofre=()=>window.caches?caches.open('mapas'):Promise.reject();
function oito(x,c,l,r,cor){x.beginPath();[[-l+r,-l],[l-r,-l],[l,-l+r],[l,l-r],[l-r,l],[-l+r,l],[-l,l-r],[-l,-l+r]].forEach(([a,b],i)=>x[i?'lineTo':'moveTo'](c.x+a,c.y+b));x.closePath();x.fillStyle=cor;x.fill()}
async function desenha(d,W,H){
  const M=await carrega();await document.fonts?.load('700 13px "Chakra Petch"').catch(()=>{});
  if(!mm){const c=document.createElement('div');c.style.cssText=`position:fixed;left:-3000px;top:0;width:${W}px;height:${H}px`;c.setAttribute('aria-hidden','true');c.inert=true;document.body.append(c);
    try{mm=new M.Map({container:c,style:estilo(),center:[d.P[0][1],d.P[0][0]],zoom:14,interactive:false,attributionControl:false,preserveDrawingBuffer:true,pixelRatio:2,fadeDuration:0})}catch(e){c.remove();throw e}
    mm.on('error',e=>{if(e.tile||e.sourceId)falhou=true});await Promise.race([new Promise(ok=>mm.once('load',ok)),new Promise((_,no)=>setTimeout(no,15000))])}
  falhou=false;const X=d.X=d.P.map(a=>[a[1],a[0]]),g=degrade(d),lay={'line-cap':'round','line-join':'round'};
  for(const i of['rota','borda'])if(mm.getLayer(i))mm.removeLayer(i);if(mm.getSource('rota'))mm.removeSource('rota');
  const b=X.reduce((b,p)=>b.extend(p),new M.LngLatBounds(X[0],X[0]));mm.jumpTo(mm.cameraForBounds(b,{padding:{top:26,bottom:28,left:34,right:34},maxZoom:16.5}));
  mm.addSource('rota',{type:'geojson',lineMetrics:true,data:{type:'Feature',geometry:{type:'LineString',coordinates:X}}});
  mm.addLayer({id:'borda',type:'line',source:'rota',layout:lay,paint:{'line-color':'#050806','line-width':7.5}},'n-rua');mm.addLayer({id:'rota',type:'line',source:'rota',layout:lay,paint:{'line-width':4.5,...(typeof g=='string'?{'line-color':g}:{'line-gradient':g})}},'n-rua');
  const canto=(x,y)=>mm.unproject([x,y]).toArray();
  reserva(mm,[...aoLongo(d),[X[0],34],[X.at(-1),34],...(d.km<=12?Array.from({length:Math.floor(d.km+.001)},(_,i)=>[naDist((i+1)*1000,d),22]):[]),...[22,54,86,118].map(x=>[canto(W-x,26),34]),...Array.from({length:16},(_,i)=>[canto(W-8-i*16,H-8),16]),...Array.from({length:Math.ceil(W/12)},(_,i)=>[[canto(6+i*12,4),8],[canto(6+i*12,H-4),8]]).flat(),...Array.from({length:Math.ceil(H/12)},(_,i)=>[[canto(4,6+i*12),8],[canto(W-4,6+i*12),8]]).flat()]);
  await Promise.race([new Promise(ok=>mm.once('idle',ok)),new Promise((_,no)=>setTimeout(no,15000))]);if(falhou)throw 0;
  const o=document.createElement('canvas'),x=o.getContext('2d');o.width=W*2;o.height=H*2;x.drawImage(mm.getCanvas(),0,0,o.width,o.height);x.scale(2,2);x.textAlign='center';x.textBaseline='middle';
  if(d.km<=12)for(let k=1;k<=Math.floor(d.km+.001);k++){const p=mm.project(naDist(k*1000,d));if([X[0],X.at(-1)].some(q=>{q=mm.project(q);return Math.hypot(q.x-p.x,q.y-p.y)<27}))continue;oito(x,p,9,3,'#fff');x.fillStyle='#0b120d';x.font='700 12px "Chakra Petch",sans-serif';x.fillText(k,p.x,p.y+.5)}
  const a=mm.project(X[0]),z=mm.project(X.at(-1)),pt=Math.hypot(a.x-z.x,a.y-z.y)<16?9:0;
  z.x+=pt;oito(x,z,9,3,'#fff');oito(x,z,6,2,'#0b120d');a.x-=pt;oito(x,a,9,3,'#fff');oito(x,a,6,2,'#15a84b');
  x.font='10px -apple-system,sans-serif';x.textAlign='right';const t='OpenFreeMap © OpenMapTiles, OpenStreetMap',w=x.measureText(t).width;x.fillStyle='#0b120dcc';x.fillRect(W-w-12,H-16,w+12,16);x.fillStyle='#b9c8be';x.fillText(t,W-6,H-7.5);
  return new Promise((ok,no)=>o.toBlob(b=>b?ok(b):no(),'image/jpeg',.86));
}
async function anda(){
  if(ocupado)return;ocupado=true;clearTimeout(fimMini);
  while(fila.length){const{at,dar,W,H}=fila.shift();if(prontas[at]){poeMini(at);continue}
    try{const k=MV+at,c=await cofre().catch(()=>null),v=await c?.match(k);let b=v&&await v.blob();if(!b){const d=dar(at);if(!d)continue;b=await desenha(d,W,H);c?.put(k,new Response(b)).catch(()=>{})}prontas[at]=URL.createObjectURL(b);poeMini(at)}catch{if(!mm)fila.length=0}} // sem internet ou WebGL fica o traçado simples
  ocupado=false;fimMini=setTimeout(()=>{if(mm&&!ocupado){const c=mm.getContainer();mm.remove();c.remove();mm=null}},3000);
}
let olho=null;
function minis(raiz,dar){
  olho?.disconnect();olho=new IntersectionObserver(L=>{for(const l of L)if(l.isIntersecting){olho.unobserve(l.target);const at=l.target.dataset.mapa;if(!fila.some(a=>a.at==at))fila.push({at,dar,W:Math.round(l.target.clientWidth),H:l.target.clientHeight})}anda()},{rootMargin:'300px'});
  for(const e of raiz.querySelectorAll('[data-mapa]')){const at=e.dataset.mapa;if(prontas[at]){const i=new Image;i.alt='';i.src=prontas[at];i.className='on';e.append(i)}else olho.observe(e)}
}
const esquece=at=>{if(prontas[at])URL.revokeObjectURL(prontas[at]);delete prontas[at];cofre().then(c=>c.delete(MV+at)).catch(()=>{})};
document.addEventListener('DOMContentLoaded',()=>{
  $('mp-play').onclick=toca;$('mp-tela').onclick=()=>tela(!$('map').classList.contains('cheio'));$('mp-alvo').onclick=()=>map&&enquadra(true);
  $('mp-3d').onclick=()=>{if(!map)return;dados.tres=!dados.tres;enquadra(true);botoes()};
  $('mapgl').addEventListener('click',e=>{if(!$('map').classList.contains('cheio')&&!e.target.closest('.maplibregl-ctrl'))tela(true)});
  document.addEventListener('keydown',e=>{if(e.key=='Escape'&&$('map').classList.contains('cheio'))tela(false)});
});
return{abre,fecha,minis,esquece,marca:m=>{if(!tocando)marca(m)}};
})();
