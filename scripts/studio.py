from pathlib import Path
s=Path('examples/index.html').read_text()
for f in ['palettes.css','components.css']:
 s=s.replace('<link rel="stylesheet" href="../src/'+f+'">','<style>'+Path('src/'+f).read_text()+'</style>')
for f,d in [('engine.js',''),('selector.js','defer ')]:
 s=s.replace('<script '+d+'src="../src/'+f+'"></script>','<script>'+Path('src/'+f).read_text()+'</script>')
import gzip,base64
def bundle(name):
 return base64.b64encode(gzip.compress(Path('vendor/'+name).read_bytes(),mtime=0)).decode()
s=s.replace("const lib=await import('../vendor/pdf.min.mjs');", """async function unpack(data){
 const stream=new Blob([Uint8Array.from(atob(data),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'));
 return URL.createObjectURL(new Blob([await new Response(stream).arrayBuffer()],{type:'text/javascript'}));
}
 const lib=await import(await unpack('"""+bundle('pdf.min.mjs')+"""'));""").replace("'../vendor/pdf.worker.min.mjs'","await unpack('"+bundle('pdf.worker.min.mjs')+"')")
s=s.replace('</body>', '<template id="pdfjs-license">'+Path('vendor/LICENSE').read_text()+'</template></body>')
Path('ChromaShift.html').write_text(s)
