// Cópia dos treinos e planos no Supabase. O iPhone continua sendo a fonte: tudo grava aqui primeiro e sobe quando há internet.
// A chave abaixo é pública por natureza; quem protege os dados são o login e as regras por usuário no banco.
window.Nuvem=(()=>{
const U='https://trkqgazbtwuzzfhwgpkh.supabase.co',K='sb_publishable_1xpwPI1XQbpQjBpyiVg7pQ_YOXKlOk0',APP='https://samuelpimentel4sys.github.io/corre-5km/';
const le=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},poe=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}};
let ses=le('nuv',null),app=null,rodando=null,denovo=false,relogio=0,erro='',ultimo=0,avisa=()=>{};
const novoSt=uid=>({uid,cur:'1970-01-01T00:00:00Z',h:{},lap:[],e:null,ea:'',em:0}),st=()=>{const a=le('nuvs',null);return a&&ses&&a.uid==ses.uid?a:novoSt(ses?.uid)};
const marca=t=>{let a=5381;for(let i=0;i<t.length;i++)a=(a*33^t.charCodeAt(i))>>>0;return a.toString(36)+t.length.toString(36)};
const MSG={invalid_credentials:'E-mail ou senha não conferem.',email_not_confirmed:'Falta confirmar o e-mail. Abra o link que chegou na sua caixa de entrada.',user_already_exists:'Esse e-mail já tem conta. Toque em Entrar.',email_exists:'Esse e-mail já tem conta. Toque em Entrar.',weak_password:'Senha fraca. Use pelo menos 8 caracteres.',over_email_send_rate_limit:'Muitos e-mails em pouco tempo. Tente de novo em uma hora.',over_request_rate_limit:'Muitas tentativas. Espere alguns minutos.',email_address_not_authorized:'Use o mesmo e-mail da sua conta do Supabase.',email_address_invalid:'Esse e-mail não parece válido.',same_password:'A senha nova precisa ser diferente da antiga.'};
async function pede(c,{m='GET',corpo,tk,h={}}={}){
  let r;const ab=new AbortController(),t=setTimeout(()=>ab.abort(),25000);
  try{r=await fetch(U+c,{method:m,signal:ab.signal,headers:{apikey:K,...(tk?{Authorization:'Bearer '+tk}:{}),...(corpo?{'Content-Type':'application/json'}:{}),...h},body:corpo?JSON.stringify(corpo):undefined})}catch{throw Object.assign(new Error('Sem internet.'),{rede:true})}finally{clearTimeout(t)}
  const x=await r.text();let j=null;try{j=x?JSON.parse(x):null}catch{}
  if(!r.ok){const cod=j?.error_code||j?.code||j?.error;throw Object.assign(new Error(MSG[cod]||(r.status>=500?'A nuvem não respondeu. Seus dados estão no iPhone e sobem quando ela voltar.':'Não deu certo agora. Tente mais tarde.')),{st:r.status,cod})}return j;
}
const guarda=j=>{ses={tk:j.access_token,rt:j.refresh_token,exp:Date.now()+(j.expires_in||3600)*1000,uid:j.user?.id||ses?.uid,email:j.user?.email||ses?.email};poe('nuv',ses)};
let ren=null;
async function token(){
  if(!ses?.rt)throw Object.assign(new Error('Entre de novo para continuar salvando.'),{fora:true});if(ses.exp-Date.now()>9e4)return ses.tk;
  return ren||(ren=(async()=>{try{const j=await pede('/auth/v1/token?grant_type=refresh_token',{m:'POST',corpo:{refresh_token:ses.rt}});guarda(j);return ses.tk}catch(e){if(!e.rede&&e.st>=400&&e.st<500&&e.st!=429){ses={uid:ses.uid,email:ses.email};poe('nuv',ses);throw Object.assign(new Error('Entre de novo para continuar salvando.'),{fora:true})}throw e}finally{ren=null}})());
}
const ord=v=>Array.isArray(v)?v.map(ord):v&&typeof v=='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,ord(v[k])])):v; // o banco devolve as chaves em outra ordem
const limpo=h=>{const{ef,ev,...a}=h;return a},sela=({h,rota})=>marca(JSON.stringify(ord(limpo(h)))+'|'+(rota||''));
const pend=()=>{if(!ses||!app)return 0;const s=st();return app.treinos().filter(a=>s.h[a.h.at]!=sela(a)).length+s.lap.length+(s.e!=marca(JSON.stringify(app.estado()))?1:0)};
async function roda(){
  const s=st(),uid=ses.uid,ok=()=>ses?.uid==uid,S=()=>{if(ok())poe('nuvs',s)},api=async(c,o={})=>pede('/rest/v1/'+c,{...o,tk:await token()});
  // 1. traz o que mudou em outro aparelho; o que foi mexido aqui e ainda não subiu tem prioridade
  if(!app.ocupado()){
    for(;;){const L=await api(`treinos?select=id,dados,rota,apagado,atualizado&atualizado=gt.${encodeURIComponent(s.cur)}&order=atualizado.asc&limit=40`);if(!L.length)break;if(!ok()||app.ocupado())return;
      const aqui=new Map(app.treinos().map(a=>[a.h.at,a])),fora=[],novos=[];
      for(const r of L){const a=aqui.get(r.id),sujo=a&&s.h[r.id]!=sela(a);if(s.lap.includes(r.id)||sujo)continue;if(r.apagado){if(a)fora.push(r.id);delete s.h[r.id]}else if(!a||sela(a)!=sela({h:r.dados,rota:r.rota}))novos.push({...r.dados,at:r.id,_r:r.rota})}
      if(fora.length||novos.length){app.aplica(novos.map(({_r,...h})=>h),Object.fromEntries(novos.filter(a=>a._r).map(a=>[a.at,a._r])),fora);const d=new Set(novos.map(a=>a.at));for(const a of app.treinos())if(d.has(a.h.at))s.h[a.h.at]=sela(a)}
      s.cur=L.at(-1).atualizado;S();if(L.length<40)break}
    const[e]=await api('estado?select=dados,atualizado');if(!ok()||app.ocupado())return;
    if(e&&(s.e==null||s.ea<e.atualizado&&s.e==marca(JSON.stringify(app.estado())))){app.aplicaEstado(e.dados,s.e==null);s.e=marca(JSON.stringify(app.estado()));s.ea=e.atualizado;S()}
  }
  // 2. manda o que falta
  const falta=app.treinos().map(a=>({...a,z:sela(a)})).filter(a=>s.h[a.h.at]!=a.z);
  for(let i=0;i<falta.length;i+=15){const P=falta.slice(i,i+15);await api('treinos?on_conflict=user_id,id',{m:'POST',h:{Prefer:'resolution=merge-duplicates,return=minimal'},corpo:P.map(({h,rota})=>({user_id:uid,id:h.at,km:h.km||0,tempo:h.t||0,titulo:h.tt||null,dados:limpo(h),rota:rota||null,apagado:false}))});
    const v=ok()&&le('nuvs',null);if(v&&v.uid==uid)s.lap=v.lap;for(const a of P)s.h[a.h.at]=a.z;S()}
  const fica=new Set(app.treinos().map(a=>a.h.at)),lap=st().lap.filter(a=>!fica.has(a));
  if(lap.length){await api('treinos?on_conflict=user_id,id',{m:'POST',h:{Prefer:'resolution=merge-duplicates,return=minimal'},corpo:lap.map(id=>({user_id:uid,id,km:0,tempo:0,titulo:null,dados:{},rota:null,apagado:true}))})}
  s.lap=st().lap.filter(a=>!lap.includes(a)&&!fica.has(a));for(const a of lap)delete s.h[a];S();
  const d=app.estado(),z=marca(JSON.stringify(d));if(s.e!=z&&(s.e!=null||!app.ocupado())){const r=await api('estado?on_conflict=user_id&select=atualizado',{m:'POST',h:{Prefer:'resolution=merge-duplicates,return=representation'},corpo:{user_id:uid,dados:d}});s.e=z;s.ea=r?.[0]?.atualizado||''}
  s.em=Date.now();S();
}
function sinc(){
  if(!ses||!app)return Promise.resolve();if(rodando){denovo=true;return rodando}clearTimeout(relogio);ultimo=Date.now();
  rodando=roda().then(()=>{erro=''},e=>{erro=e.rede?'rede':e.message;if(e.rede)relogio=setTimeout(sinc,60000)}).finally(()=>{rodando=null;avisa();if(denovo){denovo=false;agenda()}});avisa();return rodando;
}
function agenda(){if(!ses?.rt||!app)return;clearTimeout(relogio);relogio=setTimeout(()=>{if(pend())sinc();else avisa()},2500)}
const entrou=()=>{erro='';avisa();return sinc()};
addEventListener('online',()=>sinc());document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-ultimo>6e4)sinc()});
return{
  liga(a,f){app=a;avisa=f;f();sinc()},agenda,sinc,
  async entra(email,password){guarda(await pede('/auth/v1/token?grant_type=password',{m:'POST',corpo:{email,password}}));return entrou()},
  async cria(email,password){const j=await pede('/auth/v1/signup?redirect_to='+encodeURIComponent(APP),{m:'POST',corpo:{email,password}});if(j.access_token){guarda(j);await entrou();return true}if(j.identities&&!j.identities.length)throw new Error(MSG.user_already_exists);return false},
  esqueci:email=>pede('/auth/v1/recover?redirect_to='+encodeURIComponent(APP),{m:'POST',corpo:{email}}),
  novaSenha:(tk,password)=>pede('/auth/v1/user',{m:'PUT',tk,corpo:{password}}),
  sai(){const tk=ses?.tk;ses=null;poe('nuv',null);clearTimeout(relogio);erro='';avisa();if(tk)pede('/auth/v1/logout?scope=local',{m:'POST',tk}).catch(()=>{})},
  apaga(at){if(!ses)return;const s=st();if(!s.lap.includes(at))s.lap.push(at);poe('nuvs',s);agenda()},
  como(){return{email:ses?.email||'',dentro:!!ses?.rt,rodando:!!rodando,erro,em:ses?st().em:0,falta:pend()}}};
})();
