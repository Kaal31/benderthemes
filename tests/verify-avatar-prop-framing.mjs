import assert from 'node:assert/strict';
import {perspectivePadding} from '../py_modules/avatar_engine/source/avatar-framing.js';
const tan=Math.tan(28*Math.PI/360);
const scenarios=[
  {name:'NXE canvas',width:558,left:206,right:764,screen:1280},
  {name:'Kinect screen edge',width:504,left:858,right:1362,screen:1280},
  {name:'Metro canvas',width:373.5,left:350,right:723.5,screen:1280},
];
for(const view of scenarios){
  const aspect=view.width/496;
  const limits={left:1-12/view.width,right:2*(Math.min(view.screen,view.right)-view.left-6)/view.width-1};
  // Extended wings/hammer, a rideable's tail, and geometry reaching toward the camera.
  const points=[{x:-2.4,y:.2,z:-4},{x:2.8,y:1,z:-3.1},{x:0,y:2,z:-4.2},{x:.1,y:-1.9,z:-4}];
  const retreat=Math.max(...points.map(p=>perspectivePadding(p,tan,aspect,limits)));
  assert(retreat>0,view.name+' needs more room for large props');
  for(const p of points){
    const ndcX=p.x/((retreat-p.z)*tan*aspect);
    const ndcY=p.y/((retreat-p.z)*tan);
    const pixel=view.left+(ndcX+1)*view.width/2;
    assert(pixel>=view.left+6-1e-8&&pixel<=Math.min(view.screen,view.right)-6+1e-8,view.name+' prop stays visible');
    assert(Math.abs(ndcY)<=.96+1e-8,view.name+' protects head/boots');
    assert(perspectivePadding({...p,z:p.z-retreat},tan,aspect,limits)<1e-8,'fitting is stable');
  }
  assert.equal(perspectivePadding({x:.2,y:.8,z:-5},tan,aspect,limits),0,view.name+' keeps normal body size');
}
// A deep point can need more retreat even when an equally wide point farther away fits.
assert(perspectivePadding({x:1,y:0,z:-.5},tan,1)>perspectivePadding({x:1,y:0,z:-5},tan,1));
console.log('Avatar perspective fitting: NXE, Kinect viewport, Metro, head/boots, normal size, stable repeated fitting passed');
