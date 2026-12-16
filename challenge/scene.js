/* A morning studio, painted live and out of focus: window light, leaf shadows, a potted plant, dust in the sun.
   Every leaf is a strip that bends in a shared breeze. No images or libraries. */
window.Scene=function(cv,still){
  const gl=cv.getContext('webgl',{alpha:false,antialias:false,depth:false});if(!gl)return null;
  const COMMON='precision highp float;uniform float T,L,G;uniform vec2 V,O,M;uniform float K;';
  const BV='attribute vec2 p;varying vec2 q;'+COMMON+'void main(){q=((p*vec2(.5,-.5)+.5)*V-O)/K;gl_Position=vec4(p,0.,1.);}';
  const BF=COMMON+`varying vec2 q;
  float box(float v,float a,float b,float s){return smoothstep(a-s,a+s,v)*(1.-smoothstep(b-s,b+s,v));}
  float h(vec2 p){p=fract(p*vec2(123.3,456.2));p+=dot(p,p+45.3);return fract(p.x*p.y);}
  void main(){
    vec2 p=q-M*5.;
    vec3 c=mix(vec3(.902,.890,.828),vec3(.812,.808,.718),smoothstep(0.,1150.,p.y));
    c=mix(c,vec3(1.,.976,.906),.62*exp(-dot(p-vec2(500.,180.),p-vec2(500.,180.))/9e5));
    c=mix(c,vec3(.640,.710,.560),.40*exp(-dot(p-vec2(1950.,1050.),p-vec2(1950.,1050.))/5e5));
    vec2 s=p+vec2(sin(T*.17)*26.,cos(T*.13)*11.);
    float b=((s.y+140.)-.2*(s.x-560.))/1.084,a=(s.x-560.)+.42*b;
    float pane=box(mod(a,330.),8.,300.,19.)*box(mod(b,235.),6.,210.,19.)*box(a,0.,985.,14.)*box(b,-60.,935.,14.);
    c=mix(c,vec3(1.,.966,.860),pane*(.35+.62*L));
    float t=smoothstep(950.,1008.,p.y);
    vec3 w=mix(vec3(.800,.640,.490),vec3(.560,.390,.270),smoothstep(980.,1200.,p.y));
    w=mix(w,vec3(.960,.800,.610),.5*L*exp(-pow((p.x-820.+(p.y-1000.)*.8)/330.,2.)));
    w*=1.-.42*exp(-pow((p.x-1760.)/230.,2.)-pow((p.y-1045.)/46.,2.));
    c=mix(c,w,t);
    float y=(p.y-820.)/212.,hw=mix(124.,86.,y),x=(p.x-1680.)/hw;
    vec3 pot=mix(vec3(.880,.500,.330),vec3(.610,.270,.150),smoothstep(-.8,1.1,x))*(.88+.16*L);
    c=mix(c,pot,box(p.x,1680.-hw,1680.+hw,18.)*box(p.y,822.,1030.,17.));
    float rx=(p.x-1680.)/136.;
    c=mix(c,mix(vec3(.930,.570,.390),vec3(.680,.320,.180),smoothstep(-.8,1.1,rx))*(.88+.16*L),box(p.x,1544.,1816.,17.)*box(p.y,790.,838.,13.));
    c*=.955+.055*L;c+=(h(gl_FragCoord.xy)-.5)/170.;
    gl_FragColor=vec4(c,1.);
  }`;
  const LV=`attribute vec4 a,b;attribute vec4 c;attribute vec4 d;attribute vec2 e;varying vec4 C;varying vec4 D;varying float t;`+COMMON+`
  void main(){
    /* a: base x,y, length, half width | b: angle, curve, phase, sway | c: colour | d: blur, depth, spare | e: along, across */
    t=e.x;float g=a.x*.0019;
    float gust=.50*sin(T*.74-g)+.34*sin(T*1.36-g*1.9+1.3)+.16*sin(T*2.05+b.z)+.10*sin(T*3.3+b.z*2.7);
    float sw=b.w*(gust*(1.+G*1.8)+G*.9);
    vec2 p=a.xy;float st=t/12.,an=b.x;
    for(int i=0;i<12;i++){float k=(float(i)+.5)*st;an=b.x+b.y*k+sw*k*(1.+k);p+=vec2(cos(an),sin(an))*a.z*st;}
    float wd=a.w+d.x;p+=vec2(-sin(an),cos(an))*e.y*wd;p+=M*d.y;
    C=c;D=vec4(e.y*wd,a.w,d.x,a.z);vec2 v=(p*K+O)/V;gl_Position=vec4(v.x*2.-1.,1.-v.y*2.,0.,1.);
  }`;
  const LF='precision highp float;varying vec4 C;varying vec4 D;varying float t;uniform float L;'+`void main(){
    float u=clamp(t,0.,1.),w=D.y*pow(max(0.,sin(3.1416*pow(u,.72))),.85),b=D.z;
    float al=(1.-smoothstep(-b,b,abs(D.x)-w+b*.35))*(1.-smoothstep(1.-b*1.5/D.w,1.+b*.5/D.w,t))*smoothstep(-.01,.05,t);
    float rib=1.-smoothstep(0.,D.y*.5+b*.3,abs(D.x)),side=clamp(.5-D.x/D.y*.5,0.,1.);
    vec3 c=C.rgb*(.80+.26*side+.14*rib+.16*u)*(.86+.18*L);
    gl_FragColor=vec4(c,al*C.a);}`;
  const SF='precision highp float;varying vec4 C;varying vec4 D;varying float t;uniform float L;'+`void main(){
    float u=clamp(t,0.,1.),w=D.y*pow(max(0.,sin(3.1416*pow(u,.72))),.85),b=D.z;
    gl_FragColor=vec4(C.rgb,C.a*(.35+.65*L)*(1.-smoothstep(-b,b,abs(D.x)-w+b*.35))*(1.-smoothstep(1.-b*1.5/D.w,1.+b*.5/D.w,t)));}`;
  const MV='attribute vec4 m;varying float A;'+COMMON+`void main(){
    vec2 p=vec2(m.x+sin(T*.21+m.w*6.)*70.+T*7.*(.4+m.z),m.y-T*9.*(.5+m.z)+sin(T*.5+m.w*9.)*22.);
    p=vec2(mod(p.x-380.,1250.)+380.,mod(p.y+60.,1080.)-60.);p+=M*(8.+m.z*14.);
    float f=min(smoothstep(380.,560.,p.x)*(1.-smoothstep(1450.,1630.,p.x)),smoothstep(-60.,80.,p.y)*(1.-smoothstep(860.,1020.,p.y)));
    A=f*L*(.45+.55*sin(T*.9+m.w*20.))*(.35+.5*m.z);vec2 v=(p*K+O)/V;gl_Position=vec4(v.x*2.-1.,1.-v.y*2.,0.,1.);gl_PointSize=max(3.,(7.+m.z*15.)*K);}`;
  const MF='precision highp float;varying float A;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.975,.88,max(0.,A)*smoothstep(1.,.15,d));}';
  const prog=(v,f)=>{const P=gl.createProgram();[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]].forEach(([k,s])=>{const o=gl.createShader(k);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));gl.attachShader(P,o)});
    gl.linkProgram(P);const U={};['T','L','G','V','O','M','K'].forEach(n=>U[n]=gl.getUniformLocation(P,n));const A={};for(let i=gl.getProgramParameter(P,gl.ACTIVE_ATTRIBUTES);i--;){const n=gl.getActiveAttrib(P,i).name;A[n]=gl.getAttribLocation(P,n)}return{P,U,A}};
  let pb,pl,ps,pm;try{pb=prog(BV,BF);pl=prog(LV,LF);ps=prog(LV,SF);pm=prog(MV,MF)}catch(e){console.warn('Scene is off:',e.message);return null}

  let seed=11;const R=()=>(seed=seed*16807%2147483647)/2147483647,hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),SEG=14;
  const plant=(o)=>{const v=[];for(let i=0;i<o.n;i++){const f=o.n>1?i/(o.n-1)-.5:0,an=o.dir+f*o.fan+(R()-.5)*.28,l=o.len*(.68+R()*.5)*(1-Math.abs(f)*.28),c=hex(o.cols[R()*o.cols.length|0]),w=o.w*(.75+R()*.5),cu=(o.curve||0)*Math.sign(Math.cos(an)||1)*(.45+Math.abs(Math.cos(an)))+(R()-.5)*.25;
      const row=[o.x+(R()-.5)*(o.sp||30),o.y+(R()-.5)*14,l,w,an,cu,R()*6.28,o.sway*(.75+R()*.5),...c,o.a||1,o.blur,o.depth,0,0];
      for(let s=0;s<SEG;s++){const A=s/SEG*1.1,B=(s+1)/SEG*1.1;[[A,-1],[A,1],[B,-1],[B,-1],[A,1],[B,1]].forEach(e=>v.push(...row,...e))}}return v};
  const buf=d=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(d),gl.STATIC_DRAW);return b};
  const mk=d=>({b:buf(d),n:d.length/18});
  const P=Math.PI;
  const shade=mk([...plant({x:1400,y:-40,n:20,dir:2.35,fan:2.2,len:800,w:34,curve:.35,sway:0.19,cols:['#8b9668'],a:.25,blur:17,depth:6}),...plant({x:1990,y:210,n:17,dir:2.85,fan:1.7,len:900,w:34,curve:.4,sway:0.19,cols:['#8b9668'],a:.22,blur:18,depth:6})]);
  const pot=mk([...plant({x:1680,y:822,n:15,dir:-P/2,fan:2.5,len:560,w:33,curve:.75,sway:0.17,cols:['#4d6a3a','#587a42','#42602f'],blur:23,depth:16,sp:90}),...plant({x:1680,y:826,n:17,dir:-P/2,fan:2.2,len:500,w:30,curve:.6,sway:0.25,cols:['#7ea061','#92b07a','#688c4e','#a3bf86'],blur:18,depth:20,sp:80})]);
  const front=mk(plant({x:-60,y:1290,n:17,dir:-.82,fan:1.7,len:700,w:46,curve:.45,sway:0.19,cols:['#557341','#7b9a62','#69894f','#486438'],blur:42,depth:46,sp:90}));
  const quad=buf([-1,-1,3,-1,-1,3]),dust=(()=>{const d=[];for(let i=0;i<46;i++)d.push(R()*1300+380,R()*1080,R(),R());return{b:buf(d),n:46}})();

  let W,H,K,O;const Q=innerWidth<820?.75:.62;let q=Q;
  const size=()=>{const w=cv.clientWidth,h=cv.clientHeight;W=Math.round(w*q);H=Math.round(h*q);cv.width=W;cv.height=H;K=Math.max(W/1920,H/1200)*1.03;const f=w<820?.86:.72;O=[(W-1920*K)*f,(H-1200*K)*.6]};
  let cw=0,ch=0;const fit=()=>{if(cv.clientWidth===cw&&Math.abs(cv.clientHeight-ch)<130)return;cw=cv.clientWidth;ch=cv.clientHeight;size();if(still)draw()};
  const set=(p,t,l)=>{gl.useProgram(p.P);gl.uniform1f(p.U.T,t);gl.uniform1f(p.U.L,l);gl.uniform1f(p.U.G,gust);gl.uniform1f(p.U.K,K);gl.uniform2f(p.U.V,W,H);gl.uniform2fv(p.U.O,O);gl.uniform2f(p.U.M,m[0],m[1])};
  const on=(p,o,list,stride)=>{for(let i=0;i<8;i++)gl.disableVertexAttribArray(i);gl.bindBuffer(gl.ARRAY_BUFFER,o);list.forEach(([n,s,f])=>{const k=p.A[n];if(k===undefined)return;gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,s,gl.FLOAT,false,stride*4,f*4)})};
  const LA=[['a',4,0],['b',4,4],['c',4,8],['d',4,12],['e',2,16]];
  let T=44,gust=0,goal=0,m=[0,0],mt=[0,0],dead=false;
  function draw(){const s=Math.sin(T*.34)*.6+Math.sin(T*.15+1)*.4,l=Math.min(1,Math.max(.12,.64+.52*s));
    gl.viewport(0,0,W,H);gl.disable(gl.BLEND);set(pb,T,l);on(pb,quad,[['p',2,0]],2);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    const leaves=(p,o)=>{set(p,T,l);on(p,o.b,LA,18);gl.drawArrays(gl.TRIANGLES,0,o.n)};
    leaves(ps,shade);leaves(pl,pot);set(pm,T,l);on(pm,dust.b,[['m',4,0]],4);gl.drawArrays(gl.POINTS,0,dust.n);leaves(pl,front)}
  fit();addEventListener('resize',fit);
  if(still){draw();return{gust(){}}}
  addEventListener('pointermove',e=>{if(e.pointerType==='mouse')mt=[(.5-e.clientX/innerWidth),(.5-e.clientY/innerHeight)*.6]},{passive:true});
  cv.addEventListener('webglcontextlost',()=>{dead=true;cv.style.visibility='hidden'});
  let next=T+6,last=0,slow=20,n=0;
  const tick=now=>{if(dead)return;requestAnimationFrame(tick);const d=now-last;if(d<15)return;last=now;if(document.hidden||d>400)return;
    slow=slow*.95+d*.05;if(++n>80&&slow>34){n=0;slow=20;if(q>.35){q*=.7;size()}}
    const s=d/1000;T+=s;if(T>next){goal=.45+Math.random()*.45;next=T+6+Math.random()*7}goal*=Math.exp(-s*.9);gust+=(goal-gust)*Math.min(1,s*3.2);m[0]+=(mt[0]-m[0])*Math.min(1,s*2.2);m[1]+=(mt[1]-m[1])*Math.min(1,s*2.2);draw()};
  draw();requestAnimationFrame(tick);
  return{gust(v=1){goal=v},set light(v){T=v},get q(){return q}};
};
