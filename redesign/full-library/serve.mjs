// Review-only streaming server with explicitly allowed Forge sprite folders.
// No production files or application routes are changed.
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const port=Number(process.argv.find(a=>a.startsWith('--port='))?.slice(7)??50678);
const allowedRoots=['/redesign/','/app/assets/forge/props/','/app/assets/forge/actors/','/app/assets/editions/cast/','/app/assets/fighters/'];
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.md':'text/plain; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.zip':'application/zip'};
createServer(async(req,res)=>{
 try{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
  let pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(pathname==='/'){res.writeHead(302,{Location:'/redesign/index.html'});res.end();return;}
  if(pathname.startsWith('/artwork/'))pathname='/redesign'+pathname;
  const allowedRoot=allowedRoots.find(prefix=>pathname.startsWith(prefix));
  if(!allowedRoot){res.writeHead(404);res.end();return;}
  let file=path.resolve(root,'.'+pathname);
  if(!file.startsWith(path.resolve(root,'.'+allowedRoot)+path.sep)||pathname.split('/').some(p=>p.startsWith('.'))){res.writeHead(403);res.end();return;}
  let info=await stat(file);if(info.isDirectory()){file=path.join(file,'index.html');info=await stat(file);}
  if(!info.isFile())throw Error('Not a file');
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Content-Length':info.size,'Cache-Control':'no-cache'});
  if(req.method==='HEAD'){res.end();return;}
  createReadStream(file).on('error',()=>res.destroy()).pipe(res);
 }catch{if(!res.headersSent)res.writeHead(404);res.end();}
}).listen(port,'127.0.0.1',()=>console.log('Paper-Fu review: http://127.0.0.1:'+port+'/redesign/index.html'));
