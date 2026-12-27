interface Env { DB: D1Database; ASSETS: Fetcher; ADMIN_SETUP_TOKEN?: string; APP_ORIGIN?: string; }
const json = (data: unknown, status=200) => new Response(JSON.stringify(data), {status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const id = () => crypto.randomUUID();
const enc = new TextEncoder();
async function sha(value:string){const b=await crypto.subtle.digest('SHA-256',enc.encode(value));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function passwordHash(password:string,salt?:string){const s=salt||crypto.randomUUID();const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(s),iterations:210000,hash:'SHA-256'},key,256);return `${s}:${btoa(String.fromCharCode(...new Uint8Array(bits)))}`;}
async function verifyPassword(password:string,stored:string){const [salt,hash]=stored.split(':');return (await passwordHash(password,salt))===stored && btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:210000,hash:'SHA-256'},await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']),256))))===hash;}
function cookies(req:Request){return Object.fromEntries((req.headers.get('Cookie')||'').split(';').map(x=>x.trim().split('=').map(decodeURIComponent)).filter(x=>x.length===2));}
function cookie(name:string,value:string,maxAge:number){return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;}
function csrfCookie(value:string){return `ordark_csrf=${encodeURIComponent(value)}; Path=/; Secure; SameSite=Strict; Max-Age=7200`;}
async function admin(req:Request,env:Env){const token=cookies(req).ordark_session;if(!token)return null;const row=await env.DB.prepare('SELECT admins.id, admins.email FROM sessions JOIN admins ON admins.id=sessions.admin_id WHERE sessions.token_hash=? AND sessions.expires_at>?').bind(await sha(token),Date.now()).first<{id:string,email:string}>();return row||null;}
function headers(req:Request,env:Env){const h=new Headers();h.set('X-Content-Type-Options','nosniff');h.set('Referrer-Policy','strict-origin-when-cross-origin');h.set('X-Frame-Options','DENY');h.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');h.set('Content-Security-Policy',"default-src 'self'; img-src 'self' https: data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");return h;}
async function body(req:Request){const ct=req.headers.get('content-type')||'';if(!ct.includes('application/json'))throw new Error('JSON_REQUIRED');const data=await req.json() as Record<string,unknown>;if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('INVALID_BODY');return data;}
function str(v:unknown,max=3000){return typeof v==='string'?v.trim().slice(0,max):'';}
function slug(v:string){return v.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70)||crypto.randomUUID().slice(0,8);}
async function audit(env:Env,a:string,action:string,type:string,eid:string){await env.DB.prepare('INSERT INTO audit_logs(id,admin_id,action,entity_type,entity_id) VALUES(?,?,?,?,?)').bind(id(),a,action,type,eid).run();}
async function route(req:Request,env:Env):Promise<Response>{
 const url=new URL(req.url),p=url.pathname,m=req.method;
 if(p==='/api/health')return json({ok:true,service:'ORDARK Systems'});
 if(p==='/api/products'&&m==='GET'){
  const rows=await env.DB.prepare('SELECT * FROM products WHERE is_published=1 ORDER BY sort_order ASC, created_at DESC').all();
  const products=await Promise.all(rows.results.map(async (x:any)=>({...x,demos:(await env.DB.prepare('SELECT id,title,description,demo_url,demo_type FROM demos WHERE product_id=? AND is_active=1 ORDER BY sort_order').bind(x.id).all()).results})));
  return json(products);
 }
 if(p==='/api/admin/setup'&&m==='POST'){
  if(!env.ADMIN_SETUP_TOKEN)return json({error:'Setup is disabled. Configure ADMIN_SETUP_TOKEN first.'},503);
  const d=await body(req);if(req.headers.get('x-setup-token')!==env.ADMIN_SETUP_TOKEN)return json({error:'Forbidden'},403);
  const email=str(d.email,180).toLowerCase(),password=str(d.password,200);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<14)return json({error:'Use a valid email and a password of at least 14 characters.'},400);
  const exists=await env.DB.prepare('SELECT id FROM admins LIMIT 1').first();if(exists)return json({error:'Admin already initialized.'},409);
  await env.DB.prepare('INSERT INTO admins(id,email,password_hash) VALUES(?,?,?)').bind(id(),email,await passwordHash(password)).run();return json({ok:true},201);
 }
 if(p==='/api/admin/login'&&m==='POST'){
  const d=await body(req),email=str(d.email,180).toLowerCase(),password=str(d.password,200);
  const a=await env.DB.prepare('SELECT * FROM admins WHERE email=?').bind(email).first<any>();
  if(!a||!(await verifyPassword(password,a.password_hash)))return json({error:'Invalid credentials'},401);
  const token=crypto.randomUUID()+crypto.randomUUID(),csrf=crypto.randomUUID(),expires=Date.now()+8*60*60*1000;
  await env.DB.prepare('INSERT INTO sessions(token_hash,admin_id,expires_at) VALUES(?,?,?)').bind(await sha(token),a.id,expires).run();
  return new Response(JSON.stringify({ok:true,email:a.email,csrf}),{headers:{'content-type':'application/json','cache-control':'no-store','Set-Cookie':cookie('ordark_session',token,28800)+'\n'+csrfCookie(csrf)}});
 }
 if(p==='/api/admin/logout'&&m==='POST'){
  const token=cookies(req).ordark_session;if(token)await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await sha(token)).run();
  return new Response(JSON.stringify({ok:true}),{headers:{'content-type':'application/json','Set-Cookie':cookie('ordark_session','',0)+'\n'+csrfCookie('',0)}});
 }
 if(p.startsWith('/api/admin/')){
  const a=await admin(req,env);if(!a)return json({error:'Unauthorized'},401);
  const ck=cookies(req),csrf=req.headers.get('x-csrf-token');if(['POST','PUT','PATCH','DELETE'].includes(m)&&(!csrf||csrf!==ck.ordark_csrf))return json({error:'CSRF validation failed'},403);
  if(p==='/api/admin/products'&&m==='GET')return json((await env.DB.prepare('SELECT * FROM products ORDER BY sort_order,created_at DESC').all()).results);
  if(p==='/api/admin/products'&&m==='POST'){
   const d=await body(req),name=str(d.name,140),category=str(d.category,80);if(!name||!category)return json({error:'Name and category are required'},400);
   const pid=id(),s=slug(str(d.slug,100)||name);
   try{await env.DB.prepare('INSERT INTO products(id,name,slug,category,summary,description,image_url,price_label,sort_order,is_published) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(pid,name,s,category,str(d.summary,400),str(d.description),str(d.image_url,1000),str(d.price_label,100)||'Contact us',Number(d.sort_order)||0,d.is_published===false?0:1).run();await audit(env,a.id,'create','product',pid);return json({id:pid},201);}catch{return json({error:'Could not create product. Check that its slug is unique.'},400);}
  }
  const pm=p.match(/^\/api\/admin\/products\/([a-f0-9-]+)$/);
  if(pm&&m==='PUT'){
   const d=await body(req),pid=pm[1],name=str(d.name,140),category=str(d.category,80);if(!name||!category)return json({error:'Name and category are required'},400);
   await env.DB.prepare('UPDATE products SET name=?,slug=?,category=?,summary=?,description=?,image_url=?,price_label=?,sort_order=?,is_published=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(name,slug(str(d.slug,100)||name),category,str(d.summary,400),str(d.description),str(d.image_url,1000),str(d.price_label,100),Number(d.sort_order)||0,d.is_published===false?0:1,pid).run();await audit(env,a.id,'update','product',pid);return json({ok:true});
  }
  if(pm&&m==='DELETE'){await env.DB.prepare('DELETE FROM products WHERE id=?').bind(pm[1]).run();await audit(env,a.id,'delete','product',pm[1]);return json({ok:true});}
  const dm=p.match(/^\/api\/admin\/demos\/([a-f0-9-]+)$/);
  if(p==='/api/admin/demos'&&m==='POST'){
   const d=await body(req),productId=str(d.product_id,50),title=str(d.title,140),demoUrl=str(d.demo_url,1000),type=d.demo_type==='embed'?'embed':'external';
   if(!productId||!title||!/^https:\/\/[^ ]+$/i.test(demoUrl))return json({error:'Choose a product, title and valid HTTPS demo URL.'},400);
   const did=id();await env.DB.prepare('INSERT INTO demos(id,product_id,title,description,demo_url,demo_type,is_active,sort_order) VALUES(?,?,?,?,?,?,?,?)').bind(did,productId,title,str(d.description,500),demoUrl,type,d.is_active===false?0:1,Number(d.sort_order)||0).run();await audit(env,a.id,'create','demo',did);return json({id:did},201);
  }
  if(dm&&m==='PUT'){
   const d=await body(req),title=str(d.title,140),demoUrl=str(d.demo_url,1000);if(!title||!/^https:\/\/[^ ]+$/i.test(demoUrl))return json({error:'Title and valid HTTPS URL are required.'},400);
   await env.DB.prepare('UPDATE demos SET title=?,description=?,demo_url=?,demo_type=?,is_active=?,sort_order=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(title,str(d.description,500),demoUrl,d.demo_type==='embed'?'embed':'external',d.is_active===false?0:1,Number(d.sort_order)||0,dm[1]).run();await audit(env,a.id,'update','demo',dm[1]);return json({ok:true});
  }
  if(dm&&m==='DELETE'){await env.DB.prepare('DELETE FROM demos WHERE id=?').bind(dm[1]).run();await audit(env,a.id,'delete','demo',dm[1]);return json({ok:true});}
  if(p==='/api/admin/demos'&&m==='GET')return json((await env.DB.prepare('SELECT demos.*,products.name AS product_name FROM demos JOIN products ON products.id=demos.product_id ORDER BY demos.sort_order').all()).results);
 }
 return env.ASSETS.fetch(req);
}
export default {async fetch(req:Request,env:Env){const origin=req.headers.get('Origin');if(origin&&env.APP_ORIGIN&&origin!==env.APP_ORIGIN)return json({error:'Origin not allowed'},403);try{const res=await route(req,env);const h=headers(req,env);res.headers.forEach((v,k)=>h.set(k,v));return new Response(res.body,{status:res.status,statusText:res.statusText,headers:h});}catch(e){return json({error:e instanceof Error?e.message:'Internal error'},500);}}};