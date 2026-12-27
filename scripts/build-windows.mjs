import {readdirSync,readFileSync,mkdirSync,writeFileSync,rmSync,mkdtempSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const manifest=JSON.parse(readFileSync(join(root,'package.json'),'utf8'));
if(process.platform!=='win32')throw Error('Build CineVault.exe on Windows with Node.js 25.5 or newer.');
const [major,minor]=process.versions.node.split('.').map(Number);
if(major<25||(major===25&&minor<5))throw Error('Node.js 25.5 or newer is required for --build-sea.');
const output=join(root,'dist','CineVault.exe');
const build=mkdtempSync(join(tmpdir(),'cinevault-sea-'));
mkdirSync(dirname(output),{recursive:true});

function files(folder,prefix){
 const result={};
 for(const entry of readdirSync(join(root,folder),{withFileTypes:true})){
  const relative=join(folder,entry.name).replaceAll('\\','/');
  if(entry.isDirectory())Object.assign(result,files(relative,prefix));
  else result[relative]=join(root,relative);
 }
 return result;
}

const assets={...files('src'),...files('public'),'package.json':join(root,'package.json')};
const config={
 main:join(root,'scripts','sea-main.mjs'),
 mainFormat:'module',
 output,
 assets,
 useCodeCache:false,
 useSnapshot:false,
 disableExperimentalSEAWarning:true
};
const configPath=join(build,'sea-config.json');
writeFileSync(configPath,JSON.stringify(config,null,2));
try{
 const result=spawnSync(process.execPath,['--build-sea',configPath],{cwd:root,stdio:'inherit',windowsHide:true});
 if(result.error)throw result.error;
 if(result.status!==0)throw Error('Node.js single-executable build failed with exit code '+result.status+'.');
}finally{rmSync(build,{recursive:true,force:true});}
console.log('Built '+output+' ('+manifest.version+').');
console.log('Double-click the executable to start CineVault and open its browser page.');
