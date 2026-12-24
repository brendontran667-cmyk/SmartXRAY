const fs=require('fs'),read=f=>fs.readFileSync(f,'utf8')
const code=require('esbuild').buildSync({entryPoints:['app.js'],external:['./vision_bundle.mjs'],bundle:true,minify:true,write:false}).outputFiles[0].text
fs.writeFileSync('docs/index.html',read('template.html').replace('LICENSE_TEXT',()=>read('License.txt')).replace('APP_SCRIPT',()=>code))
fs.writeFileSync('docs/head.bin',Buffer.from(read('data.js').split('"')[1],'base64'))
