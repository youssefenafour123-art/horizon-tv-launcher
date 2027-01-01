// Preview server: /now/* = the launcher as it is, /new/* = the polished copy, both share the repo's other files
const http=require('http'),fs=require('fs'),path=require('path'),root=path.join(__dirname,'..');
const T={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',json:'application/json',jpg:'image/jpeg',png:'image/png',webp:'image/webp',woff2:'font/woff2',svg:'image/svg+xml',mp3:'audio/mpeg'};
http.createServer((q,r)=>{if(q.method==='POST'&&/^\/save\/[a-z0-9-]+\.(png|jpg)$/.test(q.url)){const b=[];q.on('data',d=>b.push(d)).on('end',()=>{fs.writeFileSync(path.join(__dirname,'page',q.url.slice(6)),Buffer.concat(b));r.end('ok')});return}let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';
 const c=p.startsWith('/new/')?[path.join(__dirname,p),path.join(root,p.slice(4))]:p.startsWith('/now/')?[path.join(root,p.slice(4))]:[path.join(__dirname,p)];
 const f=c.find(f=>f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile());if(!f){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':T[f.split('.').pop()]||'application/octet-stream','cache-control':'no-store'});fs.createReadStream(f).pipe(r)}).listen(4173,'127.0.0.1');
