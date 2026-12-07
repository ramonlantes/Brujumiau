import { drawRig, makeRig, SCALE, characterAssets, makeCharacterRig, drawCharacterTurn, drawMealBridge } from './rig.mjs';
import { makeTracks, sampleTrack, trackDuration } from './secuencias.mjs';

'use strict';
const $=id=>document.getElementById(id), ctx=$('scene').getContext('2d');
const clips={
 breathe:['Respiración',4,'Expansión y contracción localizada del pecho. Las patas permanecen apoyadas.'],
 blink:['Parpadeo',4,'Cierre y apertura de los ojos mediante deformación localizada de la ilustración.'],
 head:['Cabeza',5,'Inclinación y desplazamiento de la cabeza sin mover el resto del gato. No simula todavía un giro tridimensional.'],
 ears:['Orejas',4,'Cada oreja reacciona por separado mediante una deformación alrededor de su base.'],
 tail:['Cola',4,'Movimiento de la punta y zona media de la cola, con la base estable.'],
 left:['Marcha izquierda',0,'Cuatro apoyos independientes hacia la izquierda.'],
 right:['Marcha derecha',0,'Cuatro apoyos independientes hacia la derecha.'],
 rise:['Levantarse y caminar',0,'Eleva la cadera antes de iniciar la marcha.'],
 'halt-sit':['Frenar y sentarse',0,'Se detiene, recoge las patas traseras y se sienta.'],
 turn:['Girar',0,'Da la vuelta pasando por los perfiles lateral, tres cuartos y frontal.'],
 halt:['Caminar y frenar',0,'Una orden de parada activa el frenado progresivo.'],
 auto:['Secuencia autónoma',0,'Por iniciativa propia se acerca al comedero y al bebedero y se sienta al terminar.'],
 walk:['Marcha v0.3',5,'Comparación con los ocho fotogramas de la marcha anterior.'],
 eat:['Comer',0,'Acercamiento, descenso de cabeza, pequeños movimientos de mandíbula y vuelta a la postura erguida.'],
 drink:['Beber',0,'Acercamiento, descenso de cabeza y lamidos simulados con movimiento de lengua.'],
 sleep:['Dormir',6,'Postura de descanso con respiración localizada y pequeños movimientos de oreja.'],
 play:['Mirar el ovillo',0,'Observa el ovillo y se acerca con el motor de marcha.']};
const tracks = makeTracks();
for (const [clip, track] of Object.entries(tracks)) clips[clip][1] = trackDuration(track);
let rig, newRig;
let lastDraw=0;let mode='right',t=0,playing=true,speed=1,dir=1,prev=0,ready=false,review={};try{review=JSON.parse(localStorage.getItem('brujumiau-v05-review')||'{}')||{}}catch{};
const images={}, names=['idle','curious','sleep','stretch','play','groom','walk-right',...Array.from({length:8},(_,i)=>'gait-'+i),...Array.from({length:7},(_,i)=>'feed-'+i)];
const W=640,H=480, AX=320,AY=420,TAU=Math.PI*2;
const texCanvas=document.createElement('canvas');texCanvas.width=W;texCanvas.height=H;const tc=texCanvas.getContext('2d');
const gpu=document.createElement('canvas');gpu.width=W;gpu.height=H;let gl,program,texture,uniform={},lastTex='',gpuOK=false;
const vs=`attribute vec2 a; varying vec2 uv; void main(){gl_Position=vec4(a,0.,1.);uv=vec2((a.x+1.)*.5,(1.-a.y)*.5);}`;
const fs=`precision mediump float; varying vec2 uv; uniform sampler2D img; uniform vec4 joints[8]; uniform vec2 radii[8]; uniform vec4 eyes; uniform float blink;
void main(){vec2 p=uv*vec2(640.,480.);vec2 base=p;
for(int i=0;i<8;i++){vec2 d=(base-joints[i].xy)/max(radii[i],vec2(1.));float w=exp(-dot(d,d)*2.1);p-=joints[i].zw*w;}
for(int k=0;k<2;k++){vec2 c=k==0?eyes.xy:eyes.zw;vec2 q=p-c;float blend=exp(-pow(abs(q.x)/25.,4.));float y=abs(q.y);float h=35.;float core=22.;float squeezed=mix(core,1.8,blink);if(y<h){float target=y<squeezed?y*core/max(squeezed,1.):core+(y-squeezed)*(h-core)/max(h-squeezed,1.);p.y+=sign(q.y)*(target-y)*blend;}}
vec2 pos=p/vec2(640.,480.);if(pos.x<0.||pos.x>1.||pos.y<0.||pos.y>1.){gl_FragColor=vec4(0.);}else{gl_FragColor=texture2D(img,pos);}}`;
function initGPU(){try{gl=gpu.getContext('webgl',{alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true});if(!gl)return false;const compile=(type,src)=>{let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vs));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);let buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);let a=gl.getAttribLocation(program,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);for(const n of ['joints[0]','radii[0]','eyes','blink','img'])uniform[n]=gl.getUniformLocation(program,n);gl.uniform1i(uniform.img,0);gl.viewport(0,0,W,H);return true}catch(e){console.warn('Deformación no disponible',e);return false}}
const pulse=(time,at,len)=>Math.max(0,1-Math.abs(time-at)/len);const sin=(t,p)=>Math.sin(TAU*t/p);
function frame(time){let a={name:'idle',x:350,y:330,scale:.66,j:[],blink:0,phase:'En reposo',prop:null};const add=(x,y,dx,dy,rx,ry)=>a.j.push([x,y,dx,dy,rx,ry]);
 if(mode==='breathe'){let b=sin(time,4);add(180,247,-2.5*b,-4*b,90,65);add(247,245,3*b,-2*b,48,65);a.phase='Respiración tranquila';}
 if(mode==='blink'){a.blink=Math.max(pulse(time,1.4,.15),pulse(time,2.9,.2));a.phase=a.blink>.3?'Cierra los ojos':'Mirada tranquila';}
 if(mode==='head'){let f=sin(time,5);add(205,105,14*f,-5*f,145,115);add(116,50,5*f,9*f,45,50);add(266,38,5*f,-7*f,45,50);a.blink=pulse(time,3.8,.15);a.phase='Inclina la cabeza';}
 if(mode==='ears'){let l=pulse(time,1,.48),r=pulse(time,2.8,.48);add(100,50,-10*l,9*l,48,55);add(260,30,12*r,10*r,45,55);a.phase=l>.1?'Oreja izquierda':r>.1?'Oreja derecha':'Escucha';}
 if(mode==='tail'){let b=sin(time,4);add(54,225,12*b,-12*b,44,55);add(30,266,8*b,5*b,35,48);a.phase='Mueve la cola';}
 if(mode==='walk'){let cycle=time/5;let forward=cycle<.5;let q=forward?cycle*2:(1-cycle)*2;a.x=155+390*q;a.name='gait-'+Math.floor(time*9)%8;a.flip=forward?1:-1;a.phase=forward?'Camina hacia un lado':'Regresa';}
 if(mode==='sleep'){a.name='sleep';let b=sin(time,3);add(105,83,-2*b,-4*b,91,69);add(220,37,2*pulse(time,4.7,.3),5*pulse(time,4.7,.3),35,38);a.phase='Duerme y respira';}
 return a;}
function ellipse(x,y,rx,ry,color){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fillStyle=color;ctx.fill()}
function bowl(x,y,type,front){ctx.save();ctx.translate(x,y);if(!front){ellipse(0,9,38,10,'#7f5a3820');ellipse(0,0,33,12,type==='water'?'#6da9ac':'#c8844d');ellipse(0,0,26,8,type==='water'?'#b8e3e1':'#795233');if(type==='food'){for(let i=0;i<12;i++)ellipse(-20+(i%6)*8,-3+Math.floor(i/6)*6,3,2.5,'#c38f4f');}}else{ctx.beginPath();ctx.moveTo(-33,0);ctx.quadraticCurveTo(-31,19,-22,21);ctx.quadraticCurveTo(0,27,22,21);ctx.quadraticCurveTo(31,19,33,0);ctx.quadraticCurveTo(0,15,-33,0);ctx.fillStyle=type==='water'?'#619da2':'#c48b51';ctx.fill();ctx.strokeStyle='#7d665240';ctx.stroke();}ctx.restore()}

// CPU fallback: local inverse deformation, same control points as the WebGL renderer.
const sw=320,sh=240,soft=document.createElement('canvas');soft.width=sw;soft.height=sh;const sc=soft.getContext('2d',{willReadFrequently:true});let softName='',softSrc=null,softOut=null;
function software(a,im,ox,oy){
 if(softName!==a.name){sc.clearRect(0,0,sw,sh);sc.drawImage(im,ox/2,oy/2,im.width/2,im.height/2);softSrc=sc.getImageData(0,0,sw,sh);softOut=sc.createImageData(sw,sh);softName=a.name;}
 const joints=a.j.filter(j=>Math.abs(j[2])+Math.abs(j[3])>.03).map(j=>[(j[0]+ox)/2,(j[1]+oy)/2,j[2]/2,j[3]/2,j[4]/2,j[5]/2]);const blink=a.name==='idle'?a.blink:0;const eyes=blink>.01?[[ (172+ox)/2,(127+oy)/2],[(254+ox)/2,(110+oy)/2]]:[];
 if(!joints.length&&!eyes.length)return null;
 const src=softSrc.data,out=softOut.data;out.set(src);let minx=sw,miny=sh,maxx=0,maxy=0;for(const [x,y,dx,dy,rx,ry] of joints){minx=Math.min(minx,x-rx*1.7);maxx=Math.max(maxx,x+rx*1.7);miny=Math.min(miny,y-ry*1.7);maxy=Math.max(maxy,y+ry*1.7)}for(const [x,y] of eyes){minx=Math.min(minx,x-19);maxx=Math.max(maxx,x+19);miny=Math.min(miny,y-18);maxy=Math.max(maxy,y+18)}
 for(let y=Math.max(0,Math.floor(miny));y<Math.min(sh,Math.ceil(maxy));y++)for(let x=Math.max(0,Math.floor(minx));x<Math.min(sw,Math.ceil(maxx));x++){let px=x,py=y;for(const [cx,cy,dx,dy,rx,ry] of joints){let xx=(x-cx)/rx,yy=(y-cy)/ry,q=xx*xx+yy*yy;if(q<3){let w=Math.exp(-q*2.1);px-=dx*w;py-=dy*w}}for(const [cx,cy] of eyes){let qx=(px-cx)/12.5,qy=py-cy,ay=Math.abs(qy);if(Math.abs(qx)<1.5&&ay<17.5){let blend=Math.exp(-qx*qx*qx*qx),sq=11*(1-blink)+.9*blink;let target=ay<sq?ay*11/Math.max(sq,.5):11+(ay-sq)*6.5/Math.max(17.5-sq,.5);py+=Math.sign(qy)*(target-ay)*blend;}}
 const i=(y*sw+x)*4;if(px<0||py<0||px>=sw-1||py>=sh-1){out[i+3]=0;continue}const ix=Math.floor(px),iy=Math.floor(py),fx=px-ix,fy=py-iy,i0=(iy*sw+ix)*4,i1=i0+4,i2=i0+sw*4,i3=i2+4;for(let c=0;c<4;c++)out[i+c]=(src[i0+c]*(1-fx)+src[i1+c]*fx)*(1-fy)+(src[i2+c]*(1-fx)+src[i3+c]*fx)*fy;
 }sc.putImageData(softOut,0,0);return soft;
}

function draw(){if(!ready)return;
 const direction = mode === 'left' ? -1 : mode === 'right' ? 1 : dir;
 const track = tracks[mode];
 const a = track ? { scale: SCALE, j: [], ...sampleTrack(track, t, direction) } : frame(t);
 if (a.sprite) a.name = a.sprite;
 const im=images[a.name || 'feed-0'],flip=direction*(a.flip||1),scale=a.scale;const ox=AX-im.width/2,oy=AY-im.height;ctx.clearRect(0,0,700,430);let g=ctx.createLinearGradient(0,0,0,430);g.addColorStop(0,'#fbf2df');g.addColorStop(1,'#e8d9bf');ctx.fillStyle=g;ctx.fillRect(0,0,700,430);ctx.strokeStyle='#ac977321';ctx.lineWidth=1;for(let i=80;i<700;i+=60){ctx.beginPath();ctx.moveTo(i,55);ctx.lineTo(i,365);ctx.stroke()}for(let i=65;i<366;i+=50){ctx.beginPath();ctx.moveTo(20,i);ctx.lineTo(680,i);ctx.stroke()}ctx.strokeStyle='#ae9b7a66';ctx.beginPath();ctx.moveTo(20,333);ctx.lineTo(680,333);ctx.stroke();let sx=direction===1?a.x:700-a.x;ellipse(sx,333,Math.max(50,im.width*scale*.43),12,'#8a6c4130');const bowls = a.bowls || (a.prop === 'water' || a.prop === 'food' ? [{ type: a.prop, x: a.propX }] : []);
 for (const { type, x } of bowls) bowl(direction === 1 ? x : 700 - x, 315, type, false);if(a.prop==='ball'){let bx=direction===1?a.propX:700-a.propX;ellipse(bx,312,21,21,'#c383a3');ctx.strokeStyle='#9e527b';for(let i=-1;i<=1;i++){ctx.beginPath();ctx.ellipse(bx,312,10,20,i*.65,0,TAU);ctx.stroke()}}
 if (a.rig) {
   const useNew = $('rig-version').value === 'new';
   if (useNew && a.rig.turn) drawCharacterTurn(ctx, images, newRig, a.rig);
   else if (useNew && a.rig.mealBridge) drawMealBridge(ctx, newRig, a.rig, images['feed-0']);
   else drawRig(ctx, useNew ? newRig : rig, a.rig);
   if ($('debug').checked) for (const foot of a.rig.feet) {
     ellipse(foot.x, 333 - foot.height, 4, 4, foot.height ? '#b67542' : '#47755c');
   }
 } else {
 ctx.save();ctx.translate(sx,a.y);ctx.scale(flip*scale,scale);let source=im;
 if(gpuOK){if(lastTex!==a.name){tc.clearRect(0,0,W,H);tc.drawImage(im,ox,oy);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,texCanvas);lastTex=a.name;}let j=new Float32Array(32),r=new Float32Array(16);a.j.slice(0,8).forEach(([x,y,dx,dy,rx,ry],i)=>{j.set([x+ox,y+oy,dx,dy],i*4);r.set([rx,ry],i*2)});gl.uniform4fv(uniform['joints[0]'],j);gl.uniform2fv(uniform['radii[0]'],r);gl.uniform4f(uniform.eyes,172+ox,127+oy,254+ox,110+oy);gl.uniform1f(uniform.blink,a.name==='idle'?a.blink:0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);ctx.drawImage(gpu,-AX,-AY);}else{const warped=software(a,im,ox,oy);if(warped)ctx.drawImage(warped,-AX,-AY,W,H);else ctx.drawImage(source,-im.width/2,-im.height);}
 if(a.lap){ctx.fillStyle='#d57c83';ctx.beginPath();let x=ox+425-AX,y=oy+280-AY;ctx.ellipse(x+2,y+5+a.lap*5,4,3+a.lap*5,-.4,0,TAU);ctx.fill()}
 if($('debug').checked){for(const [x,y,dx,dy,rx,ry] of a.j){let px=ox+x-AX,py=oy+y-AY;ctx.strokeStyle='#47755c';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(px,py,rx*.55,ry*.55,0,0,TAU);ctx.stroke();ellipse(px+dx,py+dy,4,4,'#47755c');ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+dx,py+dy);ctx.stroke();}}
 ctx.restore();}for (const { type, x } of bowls) bowl(direction === 1 ? x : 700 - x, 315, type, true);$('phase').textContent=a.phase;$('time').textContent=t.toFixed(1).replace('.',',')+' / '+clips[mode][1].toFixed(1).replace('.',',')+' s';$('scrub').value=String(Math.round(t/clips[mode][1]*1000));}
function refreshReview(){for(const b of $('clips').children)b.dataset.reviewed=review[b.dataset.clip]||'';$('review').value=review[mode]||'';$('reviewCount').textContent=Object.keys(clips).filter(k=>review[k]).length+' de '+Object.keys(clips).length+' movimientos evaluados';}
function setMode(m){mode=m;t=0;$('direction').disabled=m==='left'||m==='right';for(const b of $('clips').children)b.setAttribute('aria-pressed',String(b.dataset.clip===m));$('tag').textContent=clips[m][0];$('description').textContent=clips[m][2];refreshReview();draw()}
for(const [k,v] of Object.entries(clips)){let b=document.createElement('button');b.textContent=v[0];b.dataset.clip=k;b.setAttribute('aria-pressed','false');b.addEventListener('click',()=>setMode(k));$('clips').appendChild(b)}
function setPlaying(v){playing=v;$('toggle').textContent=v?'Pausar':'Reproducir';$('toggle').setAttribute('aria-pressed',String(v));}
$('toggle').onclick=()=>{if(!playing && t>=clips[mode][1]) t=0;setPlaying(!playing)};$('restart').onclick=()=>{t=0;draw()};$('direction').onchange=e=>{dir=Number(e.target.value);draw()};$('speed').oninput=e=>{speed=Number(e.target.value);$('speedLabel').textContent=String(speed).replace('.',',')+'×'};$('scrub').oninput=e=>{setPlaying(false);t=Number(e.target.value)/1000*clips[mode][1];draw()};$('debug').onchange=draw;$('rig-version').onchange=draw;$('review').onchange=e=>{if(e.target.value)review[mode]=e.target.value;else delete review[mode];try{localStorage.setItem('brujumiau-v05-review',JSON.stringify(review))}catch{}refreshReview()};$('export').onclick=()=>{let content=Object.entries(clips).map(([k,v])=>v[0]+': '+({ok:'Natural',revise:'Necesita ajustes'}[review[k]]||'Sin valorar')).join('\n');let url=URL.createObjectURL(new Blob(['Brujumiau v0.5 · evaluación\n\n'+content],{type:'text/plain;charset=utf-8'}));let a=document.createElement('a');a.href=url;a.download='Brujumiau-evaluacion.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
function tick(now){let delta=prev?Math.min(.1,(now-prev)/1000):0;prev=now;if(playing&&!document.hidden){t += delta * speed;
 if (tracks[mode] && t >= clips[mode][1]) { t = clips[mode][1]; setPlaying(false); draw(); }
 else if (!tracks[mode]) t %= clips[mode][1];if(gpuOK||now-lastDraw>=32){lastDraw=now;draw()}}requestAnimationFrame(tick)}
Promise.all([...names, ...characterAssets].map(n=>new Promise((resolve,reject)=>{let im=new Image();im.onload=()=>{images[n]=im;resolve()};im.onerror=()=>reject(Error(n));im.src=(typeof EMBEDDED!=='undefined'&&EMBEDDED[n])||(characterAssets.includes(n)?'assets/character/extracted/'+n+'.png':'assets/'+n+'.webp')}))).then(()=>{rig = makeRig(images['feed-0']);newRig = makeCharacterRig(images);gpuOK=initGPU();$('engine').textContent=gpuOK?'Capas 2D + WebGL':'Capas 2D + Canvas';ready=true;for(const id of ['toggle','restart','scrub'])$(id).disabled=false;setMode(mode);setPlaying(false);requestAnimationFrame(tick)}).catch(e=>{$('engine').textContent='Error de carga';$('phase').textContent='No se pudo cargar: '+e.message;console.error(e)});
