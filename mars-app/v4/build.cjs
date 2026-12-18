const fs=require('node:fs'),path=require('node:path')
process.chdir(__dirname)
const read=f=>fs.readFileSync(f,'utf8')
const b64=f=>fs.readFileSync(f,'base64')
const deps=require('esbuild').buildSync({stdin:{contents:"import 'fake-indexeddb/auto';import {keccak_256} from 'js-sha3';window.keccak=keccak_256;",resolveDir:__dirname},nodePaths:(process.env.NODE_PATH||'').split(path.delimiter).filter(Boolean),bundle:true,write:false,minify:true,platform:'browser'}).outputFiles[0].text
const ganache=require.resolve('ganache/dist/web/ganache.min.js')
const licenses=['core/licenses/BUSL_LICENSE','core/licenses/MIT_LICENSE','oz/LICENSE','OFL.txt',
  ganache+'.LICENSE.txt',path.resolve(path.dirname(ganache),'../../LICENSE'),
  path.resolve(path.dirname(require.resolve('fake-indexeddb')),'../../LICENSE'),
  path.resolve(path.dirname(require.resolve('js-sha3')),'../LICENSE.txt')]
const notices=licenses.map(f=>path.basename(f)+'\n'+read(f)).join('\n\n')
const code=[deps,";(function(fetch){\n"+read(ganache)+"\n})(async url=>{if(!String(url).startsWith('data:'))throw Error('Offline');const raw=atob(url.split(',')[1]);return {ok:true,arrayBuffer:async()=>Uint8Array.from(raw,x=>x.charCodeAt(0)).buffer}});",'const bytecode='+read('dist/contracts.json')+';const notices='+JSON.stringify(notices),read('engine.js'),read('ui.js')].join('\n;\n').replace(/<\/script/gi,'<\\/script').replace(/<!--/g,'<\\x21--')
const contents={font:b64('StackSansNotch.ttf'),mark:b64('mark.png'),code}
const html=read('template.html').replace(/{{(font|mark|code)}}/g,(_,k)=>contents[k])
if((html.match(/<\/script>/gi)||[]).length!==1)throw Error('Script embedding failed')
fs.writeFileSync('dist/index.html',html)
console.log('Standalone build',html.length,'characters')
