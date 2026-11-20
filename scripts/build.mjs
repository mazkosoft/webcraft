import {cp,mkdir,readdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';

// Check every production module, including newly added milestone files.
// A maintained-by-hand list silently misses new modules and can certify a
// broken build even when the invalid JavaScript is copied into dist/.
async function* modulesIn(directory){
 const entries=await readdir(directory,{withFileTypes:true});
 for(const entry of entries){
  const path=join(directory,entry.name);
  if(entry.isDirectory())yield* modulesIn(path);
  else if(entry.isFile()&&/\.(?:m?js)$/.test(entry.name))yield path;
 }
}
let checked=0;
for(const directory of ['src','scripts']){
 for await(const path of modulesIn(directory)){
  execFileSync(process.execPath,['--check',path],{stdio:'pipe'});
  checked++;
 }
}
await mkdir('dist',{recursive:true});
for(const file of ['index.html','m1-migration.html','src'])await cp(file,`dist/${file}`,{recursive:true});
console.log(`Build passed: dist/ (${checked} JavaScript modules syntax-checked)`);
