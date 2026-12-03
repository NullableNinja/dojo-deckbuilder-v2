import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const oldRoot=path.resolve('C:/Users/Thoma/OneDrive/Web Design/Dojo Deckbuilder Paper-Fu v1.7 Review');
const root=path.resolve('C:/Users/Thoma/OneDrive/Web Design/Dojo Deckbuilder v2');
const archive=path.join(root,'review/migration-2026-12-02');
fs.mkdirSync(archive,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex');
const files=[];
function walk(folder,relative=''){
  for(const entry of fs.readdirSync(folder,{withFileTypes:true})){
    if(!relative&&['.git','node_modules'].includes(entry.name))continue;
    const rel=path.join(relative,entry.name),from=path.join(oldRoot,rel),to=path.join(root,rel);
    if(entry.isDirectory()){walk(from,rel);continue;}
    const bytes=fs.readFileSync(from),sourceSha256=sha(bytes);
    let retainedAt=rel,disposition='identical in v2';
    if(!fs.existsSync(to)){fs.mkdirSync(path.dirname(to),{recursive:true});fs.writeFileSync(to,bytes);disposition='copied missing file';}
    else if(sha(fs.readFileSync(to))!==sourceSha256){
      retainedAt=path.relative(root,path.join(archive,'older-versions',rel));
      fs.mkdirSync(path.dirname(path.join(root,retainedAt)),{recursive:true});
      fs.writeFileSync(path.join(root,retainedAt),bytes);disposition='old version archived; v2 preserved';
    }
    if(sha(fs.readFileSync(path.join(root,retainedAt)))!==sourceSha256)throw Error('Verification failed: '+rel);
    files.push({path:rel.replaceAll('\\','/'),bytes:bytes.length,sha256:sourceSha256,retainedAt:retainedAt.replaceAll('\\','/'),disposition});
  }
}
walk(oldRoot);
const git=(...args)=>execFileSync('git',['-C',oldRoot,...args],{maxBuffer:40*1024*1024});
fs.writeFileSync(path.join(archive,'old-worktree-status.txt'),git('status','--short','--branch'));
fs.writeFileSync(path.join(archive,'old-working-changes.patch'),git('diff','--binary','HEAD'));
fs.writeFileSync(path.join(archive,'old-git-pointer.txt'),fs.readFileSync(path.join(oldRoot,'.git')));
const bundle=path.join(archive,'paper-fu-review-history.bundle');
if(!fs.existsSync(bundle))git('bundle','create',bundle,'paper-fu-card-rebuild-v1.7');
git('bundle','verify',bundle);
const report={date:'2026-12-02',oldRoot,newRoot:root,excludedRebuildableDependencies:['node_modules'],gitHistory:'paper-fu-review-history.bundle',verified:true,totalFiles:files.length,bytes:files.reduce((s,x)=>s+x.bytes,0),differences:files.filter(x=>x.disposition!=='identical in v2'),files};
fs.writeFileSync(path.join(archive,'verified-transfer.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({verified:true,files:report.totalFiles,bytes:report.bytes,archivedDifferences:report.differences.length,historyBundle:bundle}));
