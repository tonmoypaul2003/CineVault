import {mkdirSync,writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {dirname,join,resolve,sep} from 'node:path';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {getAsset,getAssetKeys} from 'node:sea';

const manifest=JSON.parse(getAsset('package.json','utf8'));
const userRoot=process.env.LOCALAPPDATA||homedir();
const appRoot=join(userRoot,'CineVault');
const runtimeRoot=join(appRoot,'runtime',manifest.version);
const dataRoot=join(dirname(process.execPath),'data');
const port=Number(process.env.CINEVAULT_PORT||48766);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid CineVault port.');
mkdirSync(runtimeRoot,{recursive:true});
mkdirSync(dataRoot,{recursive:true});
for(const key of getAssetKeys()){
 const target=resolve(runtimeRoot,key);
 if(target!==runtimeRoot&&!target.startsWith(runtimeRoot+sep))throw Error('Invalid embedded file path.');
 mkdirSync(dirname(target),{recursive:true});
 writeFileSync(target,new Uint8Array(getAsset(key)));
}
const require=createRequire(import.meta.url);
const {createServer}=require(join(runtimeRoot,'src','server.mjs'));
const server=createServer({database:join(dataRoot,'cinevault.sqlite')});
server.on('error',error=>{
 console.error('CineVault could not start on port '+port+': '+error.message);
 process.exitCode=1;
});
server.listen(port,'127.0.0.1',()=>{
 const address='http://127.0.0.1:'+port;
 console.log('CineVault is running at '+address);
 if(process.platform==='win32'&&process.env.CINEVAULT_NO_BROWSER!=='1'){
  const browser=spawn('rundll32.exe',['url.dll,FileProtocolHandler',address],{detached:true,stdio:'ignore',windowsHide:true});
  browser.unref();
 }
});
process.once('SIGINT',()=>server.close(()=>process.exit(0)));
process.once('SIGTERM',()=>server.close(()=>process.exit(0)));
