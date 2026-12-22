import assert from 'node:assert/strict';
import {build} from 'esbuild';
const result=await build({stdin:{contents:"export {switchVisibleRowScroll as scroll,switchGameInstanceScale as scale,switchLastHomeSelection as last} from './src/themes/switchGameGeometry';",resolveDir:process.cwd()},bundle:true,write:false,format:'esm'});
const {scroll,scale,last}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
const base={scroll:0,anchor:{x:640,y:360},x:0,y:0,width:200,height:200,viewportWidth:1280,viewportHeight:720,rotation:{X:0,Y:0,Z:0}};
assert.equal(scroll(base),0,'an already visible selection must not pan');
assert.equal(scroll({...base,x:1000}),460,'horizontal launcher is brought fully into view');
assert.equal(scroll({...base,x:1000,rotation:{X:0,Y:0,Z:270}}),740,'vertical launcher pans along the rotated row');
assert.equal(scroll({...base,x:1000,rotation:{X:0,Y:0,Z:90}}),740,'opposite vertical direction uses the same local row distance');
assert.equal(scroll({...base,x:-1000}),-460,'reversed rows can pan backwards');
assert.equal(scroll({...base,x:1000,width:2000}),1000,'an oversized backing centers without impossible bounds');
assert.equal(scroll({...base,scroll:100,x:0}),100,'an existing valid scroll remains stable');
console.log('PASS horizontal, vertical, reversed and oversized row focus bounds');

assert.equal(scale(1,.5),.5);
assert.equal(scale(.3,.3),.3);
assert.equal(scale(.4,.38),.4);
assert.equal(scale(0,.5),0);
assert.equal(scale(undefined,.5),.5);

assert.equal(last(42,false),41);
assert.equal(last(3,false),2);
assert.equal(last(1,false),0);
assert.equal(last(42,true),42);
assert.equal(last(0,false),0);
