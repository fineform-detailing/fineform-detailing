import * as T from './ff-drive-three.mjs';
import gsap from './ff-drive-gsap-core.mjs';
export async function runDrive({stage,mark,white,done,signal,soundButton}){
 if(!gsap||signal.aborted){done('unavailable');return}
stage.dataset.phase='initializing';const scene=new T.Scene();scene.background=new T.Color(0xffffff);
const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,innerWidth<700?1.25:1.6));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;stage.prepend(renderer.domElement);renderer.domElement.className='ff-drive-canvas';renderer.domElement.setAttribute('aria-hidden','true');
const pmrem=new T.PMREMGenerator(renderer),studio=new T.Scene();
studio.background=new T.Color(0x242b33);
function softbox(x,y,z,w,h,c,power){const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(power),side:T.DoubleSide}));o.position.set(x,y,z);o.lookAt(0,.7,0);studio.add(o)}
softbox(0,6,1,10,2,0xe8f0ff,3.5);softbox(0,4,-5,9,1.2,0xfff1e2,3.2);softbox(4,3,5,1.1,6,0xffa354,3.1);softbox(-5,2,4,2,5,0xf1f5ff,2.5);softbox(0,1,-5,8,.35,0xe8eeff,2);softbox(0,-3,0,12,12,0x91979f,.6);softbox(-1,3,5,6,.28,0xffd7af,2.6);
scene.environment=pmrem.fromScene(studio,.025).texture;studio.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});pmrem.dispose();
const camera=new T.PerspectiveCamera(32,1,.1,100);
scene.add(new T.HemisphereLight(0xffffff,0x5f646a,1.25));const key=new T.DirectionalLight(0xfff7ee,2.4);key.position.set(4,8,6);scene.add(key);const rimLight=new T.DirectionalLight(0xc9defe,1.8);rimLight.position.set(-3,4,-5);scene.add(rimLight);const kicker=new T.DirectionalLight(0xffb070,.55);kicker.position.set(1,2,6);scene.add(kicker);
const mat=(c,m=0,r=.35,more={})=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:r,side:T.DoubleSide,...more});
const paint=new T.MeshPhysicalMaterial({color:0x3c414b,metalness:.78,roughness:.21,clearcoat:1,clearcoatRoughness:.075,envMapIntensity:1.15,side:T.DoubleSide});
const black=mat(0x101216,.15,.44),rubber=mat(0x151518,.03,.8),glass=new T.MeshPhysicalMaterial({color:0x080d14,metalness:.20,roughness:.16,clearcoat:.65,clearcoatRoughness:.13,envMapIntensity:.48,side:T.DoubleSide}),metal=mat(0x9ca1a7,.92,.23),rim=mat(0x13171c,.86,.22),orange=mat(0xfc9f2a,.45,.3),whiteLED=mat(0xe7f6ff,.1,.2,{emissive:0xc5e8ff,emissiveIntensity:2.2}),redLED=mat(0x9c0a15,.2,.26,{emissive:0xff1520,emissiveIntensity:.8}),meshDark=mat(0x070809,.45,.52);
const car=new T.Group(),body=new T.Group(),wheels=[];car.add(body);scene.add(car);
function mesh(g,m,p=body){let o=new T.Mesh(g,m);p.add(o);return o}
function box(w,h,d,x,y,z,m,p=body){let o=mesh(new T.BoxGeometry(w,h,d),m,p);o.position.set(x,y,z);return o}
function smooth(v){v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)}
function ramp(a,b,x){return smooth((x-a)/(b-a))}
function lerp(a,b,t){return a+(b-a)*t}
function line(points,r,m,p=body){const path=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)));return mesh(new T.TubeGeometry(path,Math.max(8,points.length*5),r,6,false),m,p)}
function face(points,m,p=body){const g=new T.BufferGeometry(),arr=[];for(let i=1;i<points.length-1;i++)arr.push(...points[0],...points[i],...points[i+1]);g.setAttribute('position',new T.Float32BufferAttribute(arr,3));g.computeVertexNormals();return mesh(g,m,p)}
// Longitudinal body sections: x, half-width, deck height, shoulder height, lower sill height.
const stations=[[-2.38,.83,.84,.76,.29],[-2.29,.95,.99,.88,.24],[-2.08,.985,1.04,.93,.21],[-1.70,1.015,1.075,.99,.20],[-1.32,1.025,1.09,1.00,.20],[-.88,.99,1.095,.955,.20],[-.25,.973,1.105,.945,.20],[.45,.985,1.11,.965,.20],[.92,1.015,1.115,.99,.21],[1.40,1.032,1.10,1.005,.21],[1.90,1.005,1.02,.95,.21],[2.14,.966,.96,.88,.22],[2.28,.92,.895,.80,.23],[2.36,.84,.84,.735,.26]];
const wheelX=[-1.43,1.40],wheelY=.432;
function at(xs,x){let i=0;while(i<xs.length-2&&x>xs[i+1][0])i++;let a=xs[i],b=xs[i+1],p=xs[Math.max(0,i-1)],q=xs[Math.min(xs.length-1,i+2)],dx=b[0]-a[0],t=Math.max(0,Math.min(1,(x-a[0])/dx));return a.map((n,k)=>{if(k===0)return x;let slope=(b[k]-a[k])/dx,ma=(b[k]-p[k])/(b[0]-p[0]),mb=(q[k]-a[k])/(q[0]-a[0]);if(Math.abs(slope)<1e-7){ma=0;mb=0}else{ma=Math.sign(ma)===Math.sign(slope)?Math.sign(ma)*Math.min(Math.abs(ma),3*Math.abs(slope)):0;mb=Math.sign(mb)===Math.sign(slope)?Math.sign(mb)*Math.min(Math.abs(mb),3*Math.abs(slope)):0}return (2*t*t*t-3*t*t+1)*a[k]+(t*t*t-2*t*t+t)*dx*ma+(-2*t*t*t+3*t*t)*b[k]+(t*t*t-t*t)*dx*mb})}
function arch(x,y){let a=y;for(let w of wheelX){let d=Math.abs(x-w),r=.49;if(d<r)a=Math.max(a,wheelY+Math.sqrt(r*r-d*d)+.018)}return a}
function skin(rows,material,parent=body){const arr=[],idx=[],n=rows[0].length;for(const row of rows)for(const p of row)arr.push(...p);for(let i=0;i<rows.length-1;i++)for(let j=0;j<n-1;j++){let a=i*n+j,b=a+n;idx.push(a,a+1,b,a+1,b+1,b)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(arr,3));g.setIndex(idx);g.computeVertexNormals();return mesh(g,material,parent)}
let rows=[];for(let i=0;i<=180;i++){let x=lerp(-2.38,2.36,i/180),[,w,y,s,b]=at(stations,x),bottom=arch(x,b),fender=Math.max(Math.exp(-Math.pow((x+1.43)/.48,2)),Math.exp(-Math.pow((x-1.4)/.48,2)));let shoulder=s+.025*fender;let one=[[x,y,0],[x,y+.006,w*.27],[x,y-.010,w*.49],[x,y-.025,w*.68],[x,shoulder+.047,w*.83],[x,shoulder+.023,w*.94],[x,shoulder,w],[x,Math.max(bottom,shoulder-.09),w*1.012],[x,Math.max(bottom,shoulder-.19),w*.986],[x,Math.max(bottom,b+(shoulder-b)*.42),w*.954],[x,Math.max(bottom,b+.105),w*.96],[x,bottom,w*.935]];rows.push(one.slice(1).reverse().map(p=>[p[0],p[1],-p[2]]).concat(one))}
skin(rows,paint);face(rows[0],paint);face(rows.at(-1).slice().reverse(),paint);box(4.25,.085,1.52,-.03,.275,0,black);
// Continuous fastback roof, shaped with smooth sections and glass panels.
const cabin=[[-1.83,.69,1.08,1.04],[-1.60,.76,1.15,1.07],[-1.36,.77,1.26,1.08],[-1.05,.77,1.43,1.10],[-.70,.77,1.51,1.10],[-.30,.76,1.545,1.11],[.05,.75,1.54,1.11],[.30,.76,1.49,1.115],[.60,.80,1.35,1.12],[.95,.84,1.16,1.115],[1.06,.80,1.12,1.11]];
function cabPoint(x,u){let [,w,y,b]=at(cabin,x);let a=Math.abs(u);let yy=y-(y-b)*(a<.72?.095*Math.pow(a/.72,2):.095+.905*Math.pow((a-.72)/.28,1.15));return [x,yy,w*u]}
const cabRows=[];for(let i=0;i<=94;i++){let x=lerp(-1.83,1.06,i/94),row=[];for(let j=0;j<=40;j++)row.push(cabPoint(x,lerp(-1,1,j/40)));cabRows.push(row)}skin(cabRows,glass);face(cabRows[0],glass);face(cabRows.at(-1).slice().reverse(),glass);
const roofRows=[];for(let i=0;i<=55;i++){let x=lerp(-1.08,.27,i/55),row=[];for(let j=0;j<=28;j++){let p=cabPoint(x,lerp(-.76,.76,j/28));p[1]+=.015;row.push(p)}roofRows.push(row)}skin(roofRows,paint);
const roofGlass=[];for(let i=0;i<=25;i++){let x=lerp(-.67,.20,i/25),row=[];for(let j=0;j<=20;j++){let p=cabPoint(x,lerp(-.64,.64,j/20));p[1]+=.018;row.push(p)}roofGlass.push(row)}skin(roofGlass,glass);
for(let s of [-1,1]){
 let rail=[];for(let i=0;i<=25;i++){let x=lerp(-1.75,1.02,i/25),[,w,y,b]=at(cabin,x);rail.push([x,b+.008,(w+.005)*s])}line(rail,.007,black);
 // Window pillars follow roof silhouette, keeping sportback proportions.
 for(let xx of [-1.42,-.34,.29]){let pts=[];for(let j=0;j<=18;j++){let u=lerp(.75,1,j/18),x=xx+(xx===.29?.62:xx===-1.42?-.26:.055)*(j/18),p=cabPoint(x,u*s);p[1]+=.009;p[2]+=.006*s;pts.push(p)}line(pts,xx===-.34?.018:.014,black)}let roofEdge=[];for(let i=0;i<=50;i++){let x=lerp(-1.61,.86,i/50),p=cabPoint(x,.76*s);p[1]+=.015;p[2]+=.006*s;roofEdge.push(p)}line(roofEdge,.014,paint);
 let belt=[];for(let i=0;i<=30;i++){let x=lerp(-2.11,2.13,i/30),[,w,y,sh]=at(stations,x);belt.push([x,sh-.04,(w+.009)*s])}line(belt,.009,mat(0x65717d,.8,.23));
 // Door seams, handles, rocker trim and mirrors.
 for(let x of [-.8,.39]){let [,w,y,sh]=at(stations,x);line([[x,sh-.04,w*s],[x+.025,.71,w*1.013*s],[x+.055,.46,w*.982*s],[x+.05,.29,w*.92*s]],.006,black);box(.145,.022,.024,x-.18,sh-.085,w*1.012*s,black)}
 line([[-.92,.26,.91*s],[-.45,.25,.94*s],[.50,.25,.94*s],[.91,.27,.95*s]],.035,black);line([[-.90,.29,.945*s],[0,.285,.955*s],[.90,.29,.955*s]],.009,orange);
 let mirror=mesh(new T.SphereGeometry(1,32,20),black);mirror.scale.set(.15,.064,.125);mirror.position.set(.79,1.15,.96*s);box(.09,.056,.16,.77,1.11,.85*s,black);line([[.68,1.155,1.034*s],[.80,1.158,1.085*s],[.89,1.154,1.04*s]],.008,orange);
 // Arch lips: each tire opening gets a separate curved lip.
 for(let x of wheelX){let pts=[];for(let i=0;i<=28;i++){let a=lerp(.14,Math.PI-.14,i/28),px=x+Math.cos(a)*.50,py=wheelY+Math.sin(a)*.50;let [,w]=at(stations,px);pts.push([px,py,w*.94*s])}line(pts,.016,paint)}
}
// Hood character lines and inner wheel liners.
for(let s of [-1,1]){let pts=[];for(let i=0;i<=22;i++){let x=lerp(.85,2.25,i/22),[,w,y]=at(stations,x);pts.push([x,y-.018,lerp(.31,.43,i/22)*s])}line(pts,.006,mat(0x3b4b5c,.65,.26));for(let x of wheelX){let rr=[];for(let i=0;i<=30;i++){let a=lerp(.03,Math.PI-.03,i/30),px=x+.485*Math.cos(a),py=wheelY+.485*Math.sin(a),[,w]=at(stations,px);rr.push([[px,py,(w*.915-.16)*s],[px,py,w*.915*s]])}skin(rr,black)}}
// Front and rear fascia with independent grilles, lamps, intakes and splitter.
const front=2.385,back=-2.39;
function fascia(x,outline,m){return face(outline.map(([y,z])=>[x,y,z]),m)}
const grille=[[.755,-.57],[.755,.57],[.64,.685],[.355,.54],[.315,.39],[.315,-.39],[.355,-.54],[.64,-.685]];
fascia(front,grille,meshDark);line(grille.concat([grille[0]]).map(([y,z])=>[front+.013,y,z]),.021,black);
const honeyMat=mat(0x353b40,.65,.38);
for(let j=0;j<7;j++){let y=.357+j*.060,w=y<.42?.47:y>.69?.55:.61;for(let k=-7;k<=7;k++){let z=k*.083+(j%2)*.0415;if(Math.abs(z)>w-.025)continue;let pts=[];for(let i=0;i<=6;i++){let a=i*Math.PI/3;pts.push([front+.017,y+.030*Math.sin(a),z+.043*Math.cos(a)])}line(pts,.005,honeyMat)}}
for(let s of [-1,1]){
 const lamp=[[2.388,.80,.575*s],[2.33,.875,.72*s],[2.185,.91,.942*s],[2.145,.86,.975*s],[2.22,.785,.90*s],[2.37,.755,.62*s]];face(lamp,black);line(lamp.concat([lamp[0]]),.009,black);
 line([[2.393,.805,.585*s],[2.345,.852,.715*s],[2.195,.897,.925*s]],.016,whiteLED);line([[2.195,.897,.925*s],[2.18,.857,.95*s],[2.23,.81,.91*s]],.012,whiteLED);
 for(let i=0;i<5;i++){let f=i/5;line([[lerp(2.35,2.195,f)+.013,lerp(.842,.885,f),lerp(.69,.906,f)*s],[lerp(2.35,2.195,f)+.015,lerp(.817,.858,f),lerp(.72,.925,f)*s]],.011,whiteLED)}
 const vent=[[2.388,.635,.68*s],[2.27,.65,.935*s],[2.25,.35,.92*s],[2.40,.315,.65*s]];face(vent,black);line(vent.concat([vent[0]]),.015,black);for(let i=0;i<4;i++)line([[2.402,.365+i*.056,.682*s],[2.276,.405+i*.05,.906*s]],.011,mat(0x252a2d,.58,.42));line([[2.38,.34,.672*s],[2.40,.54,.69*s]],.009,orange);
 const tail=[[back,.88,.42*s],[-2.31,.94,.76*s],[-2.19,.91,.95*s],[-2.24,.835,.95*s],[-2.40,.813,.48*s]];face(tail,black);line([[back-.006,.858,.47*s],[-2.32,.91,.75*s],[-2.205,.889,.93*s]],.021,redLED);
 box(.13,.072,.20,-2.31,.265,.63*s,black);line([[-2.42,.26,.53*s],[-2.42,.26,.72*s]],.017,metal);
 let skirt=[[-.96,.22,1.002*s],[-.44,.19,.989*s],[.48,.19,1.002*s],[.94,.23,1.035*s]];line(skirt,.041,black);line(skirt.map(p=>[p[0],p[1]-.008,p[2]+.024*s]),.008,orange);
}
const lipOutline=[[2.19,.24,-.94],[2.37,.22,-.72],[2.445,.205,-.39],[2.455,.205,0],[2.445,.205,.39],[2.37,.22,.72],[2.19,.24,.94],[2.19,.29,.94],[2.42,.285,.58],[2.45,.28,0],[2.42,.285,-.58],[2.19,.29,-.94]];face(lipOutline,black);
line(lipOutline.slice(0,7),.021,black);line(lipOutline.slice(0,7).map(p=>[p[0]+.008,p[1]+.001,p[2]]),.008,orange);
line([[-2.28,.26,-.88],[-2.42,.24,-.64],[-2.43,.24,0],[-2.42,.24,.64],[-2.28,.26,.88]],.039,black);
line([[-2.08,1.047,-.81],[-2.10,1.055,-.5],[-2.11,1.059,0],[-2.10,1.055,.5],[-2.08,1.047,.81]],.014,black);
// Separate 3D wheel assemblies, actual sidewalls and brake discs.
for(const x of wheelX)for(const s of [-1,1]){let mount=new T.Group();mount.position.set(x,wheelY,s*.90);car.add(mount);const wheel=new T.Group();mount.add(wheel);wheels.push(wheel);
 const tire=mesh(new T.TorusGeometry(.351,.078,22,64),rubber,wheel);tire.scale.z=1.36;
 const inner=mesh(new T.CylinderGeometry(.332,.332,.19,64),black,wheel);inner.rotation.x=Math.PI/2;
 const disc=mesh(new T.CylinderGeometry(.257,.257,.027,48),metal,mount);disc.rotation.x=Math.PI/2;disc.position.z=.102*s;box(.112,.154,.055,.199,.035,.14*s,orange,mount);
 const lip=mesh(new T.TorusGeometry(.321,.012,10,64),rim,wheel);lip.position.z=.143*s;const edge=mesh(new T.TorusGeometry(.331,.0055,8,64),metal,wheel);edge.position.z=.146*s;
 for(let i=0;i<10;i++){let a=i*Math.PI/5;const rot=(x,y)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),.15*s];let pts=[rot(-.025,.055),rot(-.042,.20),rot(-.008,.313),rot(.028,.315),rot(.014,.21),rot(.029,.075)];face(pts,rim,wheel);line([rot(.018,.068),rot(.005,.20),rot(.026,.313)],.005,metal,wheel);}
 const hub=mesh(new T.CylinderGeometry(.079,.079,.042,32),black,wheel);hub.rotation.x=Math.PI/2;hub.position.z=.154*s;for(let i=0;i<5;i++){let a=i*Math.PI*2/5;let lug=mesh(new T.CylinderGeometry(.010,.010,.01,12),metal,wheel);lug.rotation.x=Math.PI/2;lug.position.set(Math.cos(a)*.05,Math.sin(a)*.05,.178*s)}
}
// Merge static meshes by material within each moving group. Preserve independently rotating wheels.
function mergeGroup(group){group.updateMatrixWorld(true);const inverse=group.matrixWorld.clone().invert(),batches=new Map();for(const o of [...group.children]){if(!o.isMesh||Array.isArray(o.material)||!o.geometry?.attributes?.normal)continue;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld));const batch=batches.get(o.material)||{p:[],n:[],meshes:[]};batch.p.push(g.attributes.position.array.slice());batch.n.push(g.attributes.normal.array.slice());batch.meshes.push(o);batches.set(o.material,batch);g.dispose()}for(const [m,b] of batches){if(b.meshes.length<2)continue;const concat=arrays=>{const out=new Float32Array(arrays.reduce((n,a)=>n+a.length,0));let offset=0;for(const a of arrays){out.set(a,offset);offset+=a.length}return out};const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(concat(b.p),3));g.setAttribute('normal',new T.BufferAttribute(concat(b.n),3));g.computeBoundingSphere();for(const o of b.meshes){group.remove(o);o.geometry.dispose()}group.add(new T.Mesh(g,m))}}
mergeGroup(body);for(const w of wheels)mergeGroup(w);
// Contact shadow is procedural, not an image of the car.
function textureSmoke(seed){const c=document.createElement('canvas');c.width=c.height=128;let a=c.getContext('2d');let r=n=>{let q=Math.sin(n*127.1+seed*91.7)*43758.5453;return q-Math.floor(q)};for(let i=0;i<20;i++){let x=64+(r(i)-.5)*65,y=64+(r(i+21)-.5)*60,z=13+r(i+42)*28,g=a.createRadialGradient(x,y,0,x,y,z);g.addColorStop(0,'rgba(156,161,165,.40)');g.addColorStop(.5,'rgba(211,215,217,.30)');g.addColorStop(1,'rgba(255,255,255,0)');a.fillStyle=g;a.fillRect(x-z,y-z,z*2,z*2)}return new T.CanvasTexture(c)}
const sc=document.createElement('canvas');sc.width=sc.height=128;let cc=sc.getContext('2d'),gr=cc.createRadialGradient(64,64,2,64,64,64);gr.addColorStop(0,'rgba(0,0,0,.32)');gr.addColorStop(.52,'rgba(0,0,0,.20)');gr.addColorStop(1,'rgba(0,0,0,0)');cc.fillStyle=gr;cc.fillRect(0,0,128,128);const shadow=mesh(new T.PlaneGeometry(5.9,3.1),new T.MeshBasicMaterial({map:new T.CanvasTexture(sc),transparent:true,depthWrite:false}),scene);shadow.rotation.x=-Math.PI/2;shadow.position.y=.008;
const smokeTextures=Array.from({length:5},(_,i)=>textureSmoke(i+1)),clouds=[];for(let i=0;i<68;i++){let m=new T.SpriteMaterial({map:smokeTextures[i%5],transparent:true,depthWrite:false,opacity:0});let sp=new T.Sprite(m);scene.add(sp);clouds.push(sp)}
const clock={t:0};let tl=null,raf=0,sound=false,ac=null,voices=[],W=1,H=1,span=9;const project=new T.Vector3(),target=new T.Vector3();const rand=i=>{let q=Math.sin(i*127.1+31)*43758.5453;return q-Math.floor(q)};
function resize(){W=innerWidth;H=innerHeight;renderer.setSize(W,H,false);camera.aspect=W/H;camera.fov=W<H?42:32;camera.updateProjectionMatrix();span=W<H?9.9:11.5}
function carX(t){return t<1.5?lerp(-span,0,1-Math.pow(1-Math.min(1,t/1.5),2.4)):t<2.62?0:Math.pow(Math.min(1,(t-2.62)/1.28),2.1)*(span+5)}
function screen(v){project.copy(v).project(camera);return [(project.x*.5+.5)*W,(-project.y*.5+.5)*H]}
function draw(t){let x=carX(t),brake=Math.sin(Math.PI*ramp(.75,1.52,t)),launch=ramp(2.62,2.92,t);car.position.set(x,0,0);car.rotation.y=-.17*(1-ramp(.1,1.5,t))+.25*launch-.16*ramp(2.95,3.8,t);body.position.y=.012*Math.sin(t*29)*(1-ramp(1.1,1.5,t))-.045*brake-.028*launch+.009*Math.sin((t-1.5)*24)*Math.exp(-Math.max(0,t-1.5)*5)*ramp(1.45,1.55,t);body.rotation.z=-.052*brake+.045*launch;for(let w of wheels)w.rotation.z=-(x+span)/.405-(t>2.62?launch*1.6:0);shadow.position.x=x;
 let az=lerp(.50,.94,ramp(0,2.35,t))-.32*ramp(2.7,3.85,t),d=(W<H?15.1:12.7)-.65*ramp(.2,1.5,t)+.95*ramp(2.8,4,t);camera.position.set(Math.sin(az)*d,2.7+.45*ramp(.1,1.6,t),Math.cos(az)*d);camera.lookAt(.35* ramp(2.8,3.8,t),1.12,0);camera.updateMatrixWorld();car.updateMatrixWorld(true);
 let roof=car.localToWorld(new T.Vector3(-.10,1.62,0)),p=screen(roof),fsize=Math.min(W*.19,110),carrySize=Math.min(W*.13,76);let a,b,z,rotation=0;
 if(t<1.56){a=p[0];b=p[1]-carrySize*.52;z=carrySize}
 else if(t<2.44){let q=Math.max(0,Math.min(1,(t-1.56)/.88)),q2=smooth(q);a=lerp(p[0],W*.5,q2);b=lerp(p[1]-carrySize*.52,H*.43,q2)-Math.sin(Math.PI*q)*Math.min(88,H*.10);z=lerp(carrySize,fsize,q2);rotation=-9*Math.sin(Math.PI*q)}
 else{a=W*.5;b=H*.43-Math.sin(Math.PI*Math.min(1,(t-2.44)/.19))*5;z=fsize}
 mark.style.transform='translate3d('+(a-50)+'px,'+(b-50)+'px,0) rotate('+rotation+'deg) scale('+(z/100)+')';mark.style.opacity=String(1-ramp(4.0,4.45,t));
 for(let i=0;i<clouds.length;i++){let sp=clouds[i],born=2.60+i*.015,age=t-born;if(age<0||age>2.0){sp.visible=false;continue}sp.visible=true;sp.position.set(carX(born)-1.48-age*(1.7+rand(i)*2.0),.24+age*(.65+rand(i+19)*.75),(i%2?1:-1)*(.83+age*.33)+Math.sin(age*5+i)*.32);let r=.42+age*(2.9+rand(i+48)*1.1);sp.scale.set(r*1.35,r,1);sp.material.rotation=rand(i+7)*6+age*.5;sp.material.opacity=ramp(0,.15,age)*(1-ramp(1.03,2,age))*.92;}
 renderer.render(scene,camera);
 if(t>=3.9){let v=t<4.45?ramp(4.0,4.45,t):1-ramp(4.55,5.3,t);white.style.opacity=String(v);if(t>=4.45){stage.style.background='transparent';renderer.domElement.style.visibility='hidden';mark.style.visibility='hidden';stage.classList.add('ff-drive-revealing')}}else{white.style.opacity='0';stage.style.background='#fff';renderer.domElement.style.visibility='visible';mark.style.visibility=t>0&&stage.classList.contains('ff-drive-rendering')?'visible':'hidden'}
}
function audio(){if(!sound)return;try{ac=ac||new AudioContext();ac.resume();let n=ac.currentTime,master=ac.createGain();master.gain.value=.055;master.connect(ac.destination);for(let i=1;i<=3;i++){let o=ac.createOscillator(),g=ac.createGain();o.type=i===1?'triangle':'sine';o.frequency.setValueAtTime(35*i,n);o.frequency.exponentialRampToValueAtTime(68*i,n+1);o.frequency.exponentialRampToValueAtTime(28*i,n+1.55);o.frequency.setValueAtTime(28*i,n+2.62);o.frequency.exponentialRampToValueAtTime(125*i,n+3.55);g.gain.setValueAtTime(.2/i,n);g.gain.exponentialRampToValueAtTime(.0001,n+4.1);o.connect(g);g.connect(master);o.start();o.stop(n+4.2);voices.push(o)}}catch(e){}}

let disposed=false;
const cleanup=()=>{if(disposed)return;disposed=true;cancelAnimationFrame(raf);if(tl)tl.kill();window.removeEventListener('resize',resize);renderer.domElement.removeEventListener('webglcontextlost',lost);soundButton?.removeEventListener('click',toggleSound);for(const v of voices)try{v.stop()}catch{};try{ac?.close()}catch{};const geometries=new Set(),materials=new Set(),textures=new Set();scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material){for(const m of [o.material].flat()){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v)}}});if(scene.environment)textures.add(scene.environment);for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();renderer.dispose();renderer.domElement.remove();signal.removeEventListener('abort',cleanup)};
const lost=e=>{e.preventDefault();done('context-lost')};
const toggleSound=()=>{if(sound)return;sound=true;soundButton.textContent='Som ligado';soundButton.setAttribute('aria-pressed','true');audio()};
signal.addEventListener('abort',cleanup,{once:true});renderer.domElement.addEventListener('webglcontextlost',lost);window.addEventListener('resize',resize,{passive:true});soundButton?.addEventListener('click',toggleSound);
try{resize();await renderer.compileAsync(scene,camera);if(signal.aborted){cleanup();return}draw(0);stage.dataset.phase='ready';stage.dataset.engine='three-gsap';stage.classList.add('ff-drive-rendering');tl=gsap.timeline({paused:true});tl.to(clock,{t:5.3,duration:3.76,ease:'none'});const started=performance.now();const tick=now=>{if(signal.aborted)return;const seconds=Math.min(3.76,Math.max(0,(now-started)/1000));try{tl.time(seconds);draw(clock.t);if(seconds>=3.76){done('complete');return}raf=requestAnimationFrame(tick)}catch(e){stage.dataset.error=String(e?.message||e).slice(0,180);done('render-error')}};raf=requestAnimationFrame(tick);return cleanup}catch(e){cleanup();throw e}
}
