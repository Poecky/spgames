// 3D-Darstellung ohne Bibliothek. Steht das Bild still, werden viele Teilbilder mit leicht
// verschobener Sonne, Himmelsrichtung und Linse gemittelt: weiche Schatten, Tiefenschärfe, glatte Kanten.
(() => {
const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l) };
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o };
const blick = (e, t, u = [0, 1, 0]) => { const z = nrm(sub(e, t)), x = nrm(cross(u, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]) };
const persp = (f, a, n, g) => { const t = 1 / Math.tan(f / 2); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (g + n) / (n - g), -1, 0, 0, 2 * g * n / (n - g), 0]) };
const orto = (r, n, f) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
// Lage: erst um die z-Achse rollen, dann kippen, dann drehen, dann verschieben
const lage = (p, dreh = 0, kipp = 0, roll = 0) => {
  const cy = Math.cos(dreh), sy = Math.sin(dreh), cx = Math.cos(kipp), sx = Math.sin(kipp), cz = Math.cos(roll), sz = Math.sin(roll);
  return new Float32Array([cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz, 0, -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz, 0, sy * cx, -sx, cy * cx, 0, p[0], p[1], p[2], 1]);
};

// ---------- Körper ----------
function gitter(pos, nor, w, h, zu) { const id = []; for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - (zu ? 0 : 1); i++) { const a = j * w + i, b = j * w + (i + 1) % w, c = a + w, d = b + w; id.push(a, c, b, b, c, d) } return {pos, nor, id} }
// Drehkörper mit rundem (0) oder abgerundet vieleckigem Querschnitt
function dreh(profil, ecken, schaerfe, seg = 120) {
  const pts = []; // Kanten des Profils verrunden
  profil.forEach((p, i) => { const [r, y, b] = p; if (!b) return pts.push([r, y]);
    const v = profil[i - 1], n = profil[i + 1], d1 = nrm([v[0] - r, v[1] - y, 0]), d2 = nrm([n[0] - r, n[1] - y, 0]), A = [r + d1[0] * b, y + d1[1] * b], B = [r + d2[0] * b, y + d2[1] * b];
    pts.push([A[0] + d1[0] * .002, A[1] + d1[1] * .002]); for (let k = 0; k <= 6; k++) { const t = k / 6, s = 1 - t; pts.push([s * s * A[0] + 2 * s * t * r + t * t * B[0], s * s * A[1] + 2 * s * t * y + t * t * B[1]]) } pts.push([B[0] + d2[0] * .002, B[1] + d2[1] * .002]) });
  const pos = [], nor = [];
  pts.forEach((p, j) => { const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)], t = nrm([b[0] - a[0], b[1] - a[1], 0]), nr = t[1], ny = -t[0];
    for (let i = 0; i < seg; i++) { const w = i / seg * 2 * Math.PI, c = Math.cos(w), s = Math.sin(w); let k = 1, gx = c, gz = s;
      if (ecken) { let S = 0; gx = gz = 0; for (let e = 0; e < ecken; e++) { const u = (e + .5) / ecken * 2 * Math.PI + (ecken === 4 ? Math.PI / 4 : 0), q = Math.max(0, Math.cos(w - u)), z = q ** (schaerfe - 1); S += z * q; gx += z * Math.cos(u); gz += z * Math.sin(u) } k = S ** (-1 / schaerfe); const l = Math.hypot(gx, gz); gx /= l; gz /= l }
      pos.push(p[0] * k * c, p[1], p[0] * k * s); const N = nrm([gx * nr, ny, gz * nr]); nor.push(...N) } });
  return gitter(pos, nor, seg, pts.length, true);
}
function quader(w, h, d, r) {
  const H = [w / 2, h / 2, d / 2], pos = [], nor = [], id = [], st = [0, .3, .6, 1];
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, L = q => [...st.map(t => -H[q] + r * t), ...st.map(t => H[q] - r * (1 - t))].sort((a, b) => a - b), U = L(u), V = L(v), b0 = pos.length / 3;
    for (const b of V) for (const a of U) { const P = []; P[ax] = s * H[ax]; P[u] = a; P[v] = b; const I = P.map((x, i) => Math.max(-H[i] + r, Math.min(H[i] - r, x))), N = nrm(sub(P, I)); pos.push(...I.map((x, i) => x + N[i] * r)); nor.push(...N) }
    const n = U.length; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = b0 + j * n + i; s > 0 ? id.push(a, a + 1, a + n, a + 1, a + n + 1, a + n) : id.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) } }
  return {pos, nor, id};
}
const H = .17, R = .335; // Höhe und halbe Breite eines Steins
const flachP = r => [[.0001, -H / 2], [r, -H / 2, .03], [r, H / 2, .035], [.0001, H / 2]];
const KOERPER = {
  hell: () => dreh(flachP(R), 4, 14), dunkel: () => dreh(flachP(R + .005), 6, 34),
  hellC: () => dreh([[.0001, 0], [.27, 0, .025], [.27, .13, .03], [.19, .19, .02], [.135, .70, .03], [.0001, .90]], 4, 14),
  dunkelC: () => dreh([[.0001, 0], [.285, 0, .025], [.285, .13, .03], [.20, .18, .03], [.105, .46, .1], [.15, .57, .03], [.215, .70, .12], [.13, .86, .07], [.0001, .885]], 0, 0),
  brett: () => quader(5.9, .34, 5.9, .07), tisch: () => ({pos: [-60, 0, -60, 60, 0, -60, 60, 0, 60, -60, 0, 60], nor: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], id: [0, 2, 1, 0, 3, 2]})
};

// ---------- Shader ----------
const RAUSCH = `uniform mediump sampler3D N3;
vec4 n3(vec3 p){return texture(N3,p/32.);}
float fb(vec3 p){return n3(p).r*.5+n3(p*2.07+7.1).g*.26+n3(p*4.3+3.7).b*.14+n3(p*8.9).a*.1;}
`, SONNE = `uniform vec3 SD;uniform float LAUB;
float laub1(vec3 w,vec2 v){vec2 q=w.xz+SD.xz/SD.y*(6.5-w.y)+v;vec3 p=vec3(q.x*.42,q.y*.42,3.7);float a=textureLod(N3,p/32.,0.).r*.62+textureLod(N3,(p*2.9+5.)/32.,0.).g*.38;float r=length(w.xz-vec2(-.3,.4));return mix(.13,1.,smoothstep(.66-.075*r,.58-.075*r,1.-a));}
// Sofortbild: Halbschatten der Blätter gleich mitrechnen, sonst springt das Licht beim Übergang zum Standbild
float laub(vec3 w,bool weich){if(LAUB<.5)return 1.;if(!weich)return laub1(w,vec2(0.));float a=0.;for(int i=0;i<6;i++){float k=float(i)*2.39996,d=sqrt((float(i)+.5)/6.)*.29;a+=laub1(w,vec2(cos(k),sin(k))*d);}return a/6.;}
`, UMWELT = `
vec3 umw(vec3 d,float rau){float l=rau*4.5;vec3 p=d*vec3(5.,5.,5.);float f=textureLod(N3,(p+9.)/32.,l*.6).r*.6+textureLod(N3,(p*2.6)/32.,l*.8).g*.4;
 vec3 him=mix(vec3(1.25,1.32,1.25),vec3(.62,.86,1.25),smoothstep(.1,.9,d.y));vec3 gr=mix(vec3(.16,.24,.07),vec3(.50,.62,.20),smoothstep(.35,.65,f));
 float o=smoothstep(.62-.2*(1.-rau),.42,f+.28*(d.y-.55)*-1.-.14);vec3 c=mix(him,gr,mix(1.-o,.55,rau*.5));
 c=mix(c,vec3(.42,.45,.22)*(.7+.5*f),smoothstep(.22,-.02,d.y));c=mix(c,vec3(.34,.27,.20),smoothstep(-.02,-.25,d.y));
 return c+vec3(1.5,1.0,.5)*pow(max(dot(d,SD),0.),mix(30.,5.,rau))*.5;}
`;
const VS = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;uniform mat4 VP,M;out vec3 w,o,n;void main(){vec4 q=M*vec4(aP,1.);w=q.xyz;o=aP;n=mat3(M)*aN;gl_Position=VP*q;}`;
const FSQ = `out vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(v*2.-1.,1.,1.);}`;
const FS = `in vec3 w,o,n;out vec4 O;uniform int MAT;uniform float seed,glow,MITTEL,WEICH;uniform vec3 AUG,AD;uniform mat4 SM,AM;uniform mediump sampler2DShadow tS,tA;uniform float HL[25];
${RAUSCH}${SONNE}${UMWELT}
float ho=0.;
// Siegerstraße: WG Punkte des Wegs, WN Anzahl, WK wie weit der Rest schon im Schatten liegt
uniform vec2 WG[24];uniform int WN;uniform float WK;
float weg(vec2 p){float d=9.;for(int i=0;i<WN-1;i++){vec2 a=WG[i],b=WG[i+1]-a;d=min(d,length(p-a-b*clamp(dot(p-a,b)/max(dot(b,b),1e-5),0.,1.)));}return d;}
float sch(mediump sampler2DShadow t,mat4 m,vec3 p,float r,float rot){vec4 q=m*vec4(p,1.);vec3 s=q.xyz*.5+.5;if(any(greaterThan(abs(s-.5),vec3(.499))))return 1.;s.z-=.0012;if(r<=0.)return texture(t,s);
 float a=0.;for(int i=0;i<14;i++){float k=float(i)*2.39996+rot,d=sqrt((float(i)+.5)/14.)*r;a+=texture(t,vec3(s.xy+vec2(cos(k),sin(k))*d,s.z));}return a/14.;}
vec3 holz(vec3 p,vec3 a,vec3 b,out float r){vec3 q=p*vec3(.35,1.,1.);float wa=n3(q*1.6+2.).r*1.4;float ri=length(p.yz+vec2(1.9,.7)+wa*.22);float g=.5+.5*sin(ri*46.+n3(q*3.).g*5.);float fa=n3(p*vec3(3.,34.,34.)).b,fe=n3(p*vec3(9.,110.,110.)).a;
 float t=clamp(.46*g+.42*fa+.24*fe-.08,0.,1.);r=.50+.22*fa-.1*g;ho=fa*.5+fe*.5;return mix(a,b,t)*(.86+.28*n3(p*.9+4.).b);}
void main(){vec3 N=normalize(n),V=normalize(AUG-w),A;float r=.6,met=0.,bu=.0;vec3 em=vec3(0.);vec3 s3=vec3(seed*17.3,seed*5.1,seed*29.7);
 if(MAT==0){vec3 p=o*3.+s3;float a=fb(p*1.3),b=n3(p*vec3(1.6,7.,1.6)).g,c=n3(p*14.).r,d=n3(p*30.).b;A=mix(vec3(.62,.51,.37),vec3(.86,.79,.67),smoothstep(.25,.75,a*.75+b*.3));float loch=smoothstep(.76,.86,c)*smoothstep(.45,.6,n3(p*3.).a);A*=.90+.16*d;A*=1.-.38*loch;A*=.95+.1*seed;r=.52+.2*d;ho=d*.35-loch*1.6;bu=.010;}
 else if(MAT==1){vec3 p=o*3.+s3;float a=fb(p*2.),d=n3(p*34.).b,c=n3(p*20.).r;A=mix(vec3(.022,.026,.031),vec3(.062,.069,.077),a);A+=vec3(.12)*smoothstep(.80,.92,d);float ad=abs(n3(p*.9+3.).g-.5+.12*(n3(p*4.).r-.5));A=mix(A,vec3(.33,.33,.32),smoothstep(.012,.003,ad)*.6);r=.27+.2*c;ho=c*.25;bu=.005;}
 else if(MAT==2){vec2 g=w.xz+2.5;if(all(greaterThan(g,vec2(0.)))&&all(lessThan(g,vec2(5.)))&&N.y>.7){vec2 i=floor(g),f=fract(g)-.5;bool u=mod(i.x+i.y,2.)<1.;float h=n3(vec3(i*3.7+1.5,2.5)).r;vec3 p=u?vec3(w.x,h*3.+w.y,w.z+h*9.):vec3(w.z,h*3.+w.y,w.x+h*9.);
   A=u?holz(p*1.1,vec3(.55,.355,.19),vec3(.33,.185,.085),r):holz(p*1.1,vec3(.44,.265,.13),vec3(.25,.13,.058),r);float e=.5-max(abs(f.x),abs(f.y));float l=smoothstep(.017,.012,e);
   float hl=HL[int(i.x)+5*int(4.-i.y)];if(hl>1.5)em=vec3(1.,.74,.22)*(smoothstep(.10,.075,e)*smoothstep(.02,.03,e)*2.6+.30);else if(hl>.5)em=vec3(1.,.86,.6)*.11;
   if(l>0.){A=mix(A,vec3(.95,.62,.24),l);met=l;r=mix(r,.30,l);}}
  else{A=holz(abs(w.x)>abs(w.z)?w.zyx*1.1+3.:w*1.1+3.,vec3(.24,.125,.06),vec3(.11,.052,.026),r);float e=abs(max(abs(w.x),abs(w.z))-2.5);if(e<.02&&N.y>.7){A=vec3(.95,.62,.24);met=1.;r=.3;}}
  r*=.85;bu=.0025;}
 else if(MAT==3){float k=w.z/1.35+.37;float i=floor(k),f=fract(k);vec3 p=vec3(w.x+i*7.7,i*2.3,f*1.35);A=holz(p*.8,vec3(.42,.36,.29),vec3(.25,.205,.16),r)*(.8+.4*n3(vec3(i*5.5,1.5,1.5)).r);float e=min(f,1.-f)*1.35;A*=smoothstep(.0,.035,e)*.9+.1;r=.82;bu=.012;ho*=1.6;}
 if(bu>0.){vec3 dx=dFdx(w),dy=dFdy(w);float hx=dFdx(ho)*bu,hy=dFdy(ho)*bu;vec3 r1=cross(dy,N),r2=cross(N,dx);float de=dot(dx,r1);N=normalize(abs(de)*N-sign(de)*(hx*r1+hy*r2));if(dot(N,V)<0.)N=normalize(N-dot(N,V)*V*1.02);}
 float rot=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;
 vec3 P=w+normalize(n)*.012;float nl=max(dot(N,SD),0.),s=nl>0.?sch(tS,SM,P,MITTEL>.5?0.:WEICH,rot):0.;float wl=1.;if(WK>0.){wl=smoothstep(.68,.40,weg(w.xz));float vo=s;if(s>.01)s*=laub(w,MITTEL<.5);s=mix(s,mix(s*.10,vo*(MAT==1?.50:1.12),wl),WK);wl=mix(1.,mix(.55,1.,wl),WK);}else if(s>.01)s*=laub(w,MITTEL<.5);
 vec3 sun=vec3(8.2,6.5,4.3)*s;
 float ao=MITTEL>.5?sch(tA,AM,P,0.,0.):mix(.30,1.,sch(tA,AM,P+vec3(0,.02,0),.055,rot))*(.62+.38*smoothstep(-.4,.9,N.y));
 vec3 hell=vec3(.62,.74,.80),bod=vec3(.44,.33,.22);
 vec3 amb=MITTEL>.5?umw(AD,.8)*2.*max(dot(N,AD),0.)*ao*.80:mix(vec3(.40,.44,.38),hell,.5+.5*N.y)*ao;
 amb+=bod*max(.5-.5*N.y,0.)*.62*(MITTEL>.5?1.:.8);
 float nv=max(dot(N,V),.02);vec3 F0=mix(vec3(.04),A,met),Hh=normalize(V+SD);float a=r*r,nh=max(dot(N,Hh),0.),dn=nh*nh*(a*a-1.)+1.,D=a*a/(3.1416*dn*dn),k=(r+1.)*(r+1.)/8.,G=1./((nv*(1.-k)+k)*(nl*(1.-k)+k)*4.);vec3 F=F0+(1.-F0)*pow(1.-max(dot(V,Hh),0.),5.);
 vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04),q=r*c0+c1;float a4=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;vec2 AB=vec2(-1.04,1.04)*a4+q.zw;
 amb*=wl;vec3 dif=A*(1.-met);vec3 c=dif*(sun*nl/3.1416*1.05+amb*.62)+sun*nl*min(D*G,8.)*F+mix(umw(reflect(-V,N),r),vec3(dot(umw(reflect(-V,N),r),vec3(.4,.4,.2))),.35+.65*met)*(F0*AB.x+AB.y)*mix(ao,1.,.35)*.95;
 c+=em*(.6+A*2.)+glow*vec3(1.,.66,.22)*(.35+.9*pow(1.-nv,2.))*(.4+A);
 if(MAT==3){float d=length(w.xz);c=mix(c,vec3(.15,.19,.07),smoothstep(5.5,15.,d));}
 O=vec4(min(c,vec3(30.)),1.);}`;
const HG = `in vec2 v;out vec4 O;uniform vec3 Bx,By,Bz;${RAUSCH}${SONNE}${UMWELT}
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec2 s=v*2.-1.;vec3 d=normalize(Bx*s.x+By*s.y-Bz);vec3 c=mix(vec3(.15,.19,.07),umw(d,.75)*.62,smoothstep(0.,.35,d.y));vec2 a=vec2(atan(d.x,-d.z),asin(d.y));
 for(int L=0;L<3;L++){float g=5.+float(L)*3.;vec2 p=a*g+float(L)*7.3,i=floor(p);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 k=i+vec2(x,y);float h=hs(k);if(h>.62)continue;vec2 m=k+vec2(hs(k+3.),hs(k+9.));float R=.25+.42*hs(k+5.),e=length(p-m);float b=smoothstep(R,R*.90,e)*(.65+.35*smoothstep(R*.5,R,e));c+=b*mix(vec3(.30,.36,.09),vec3(.75,.62,.28),hs(k+1.))*(.30+1.1*h*h)*smoothstep(.0,.16,d.y);}}
 O=vec4(c,1.);}`;
const ENDE = `in vec2 v;out vec4 O;uniform sampler2D tR,tM,tD;uniform float MIX,ALPHA,HELL,UD,ROH;
float h1(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
// Bewegungsbild + Korrektur D: Wo sich seit dem letzten fertigen Bild nichts geändert hat, bleibt es exakt stehen.
vec4 sofort(){vec4 a=texture(tR,v);if(UD<.01)return a;vec4 d=texture(tD,v);float l=dot(a.rgb,vec3(.3,.59,.11));return vec4(max(a.rgb+d.rgb*UD*exp(-7.*max(abs(l-d.a)/(d.a+.12)-.02,0.)),0.),a.a);}
void main(){vec4 q=mix(sofort(),texture(tM,v),MIX);if(ROH>.5){O=q;return;}vec3 c=q.rgb/max(q.a,.001)*HELL;c*=.86;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=clamp(c,0.,1.);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.07);
 c=pow(clamp(c,0.,1.),vec3(1./2.2));if(ALPHA<.5){vec2 u=v-.5;c*=1.-.42*dot(u,u);}c+=(h1(gl_FragCoord.xy)-.5)/140.;O=ALPHA>.5?vec4(clamp(c,0.,1.)*q.a,q.a):vec4(c,1.);}`;

window.Szene = async (cv, {alpha = false, melde = () => {}} = {}) => {
  const gl = cv.getContext('webgl2', {antialias: false, alpha, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance'});
  if (!gl) throw Error('webgl');
  const HF = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'), warte = () => new Promise(r => setTimeout(r, 16));
  const KP = gl.getExtension('KHR_parallel_shader_compile');
  const kopf = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n';
  const prog = async (v, f) => {
    const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, kopf + s); gl.compileShader(o); gl.attachShader(p, o); return o });
    gl.linkProgram(p); if (KP) while (!gl.getProgramParameter(p, KP.COMPLETION_STATUS_KHR)) await warte();
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(sh.map(o => gl.getShaderInfoLog(o)).join('\n') + gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name) } return {p, u};
  };
  await melde(1); const PT = await prog(`layout(location=0)in vec3 aP;uniform mat4 VP,M;void main(){gl_Position=VP*M*vec4(aP,1.);}`, `out vec4 O;void main(){O=vec4(1.);}`);
  await melde(2); const PM = await prog(VS, FS);
  await melde(3); const PH = await prog(FSQ, HG), PE = await prog(FSQ, ENDE);
  // Rauschwürfel
  const tN = gl.createTexture(); { const n = 32, d = new Uint8Array(n * n * n * 4); let s = 12345; for (let i = 0; i < d.length; i++) { s = Math.imul(s ^ s >>> 15, 2246822519) + 374761393 | 0; d[i] = (s ^ s >>> 13) >>> 8 & 255 }
    gl.bindTexture(gl.TEXTURE_3D, tN); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, n, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_3D); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of ['S', 'T', 'R']) gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_WRAP_' + w], gl.REPEAT) }
  await melde(4);
  const NETZ = {}, netz = (k, g = KOERPER[k]()) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); [g.pos, g.nor].forEach((d, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0) }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(g.id), gl.STATIC_DRAW); NETZ[k] = {a, n: g.id.length} };
  for (const k in KOERPER) netz(k);
  const leer = gl.createVertexArray();
  const SG = 1536, schatten = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SG, SG); for (const [a, b] of [['MIN_FILTER', gl.LINEAR], ['MAG_FILTER', gl.LINEAR], ['WRAP_S', gl.CLAMP_TO_EDGE], ['WRAP_T', gl.CLAMP_TO_EDGE], ['COMPARE_MODE', gl.COMPARE_REF_TO_TEXTURE], ['COMPARE_FUNC', gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + a], b); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); return {t, f} };
  const sS = schatten(), sA = schatten();
  let W = 0, Hh = 0, zR, zM, zT, zD, tief; const D_AN = !!HF && !alpha;
  const ziel = z => { if (z) { gl.deleteTexture(z.t); gl.deleteFramebuffer(z.f) } const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, HF ? gl.RGBA16F : gl.RGBA8, W, Hh); for (const a of ['MIN_FILTER', 'MAG_FILTER']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + a], gl.NEAREST); for (const a of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + a], gl.CLAMP_TO_EDGE); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return {t, f} };
  let uD = 0, frisch = true; const groesse = (w, h) => { if (w === W && h === Hh) return; W = cv.width = w; Hh = cv.height = h; zR = ziel(zR); zM = ziel(zM); zT = ziel(zT); if (D_AN) zD = ziel(zD); uD = 0; frisch = true; if (tief) gl.deleteRenderbuffer(tief); tief = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, tief); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, Hh); for (const z of D_AN ? [zR, zT, zD] : [zR, zT]) { gl.bindFramebuffer(gl.FRAMEBUFFER, z.f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, tief) } n = 0 };
  const SONNE0 = nrm([-.62, .82, .30]); let sonne = SONNE0;
  const S = {netz, lage, gl, teile: [], hl: new Float32Array(25), boden: true, laub: true, hell: 1, max: 96, blende: 0, licht: null,
    kam: {ziel: [0, 0, 0], dreh: 0, neig: .9, abst: 11, bild: .6, scharf: null}, H, R, sonne: v => sonne = v ? nrm(v) : SONNE0};
  let n = 0;
  const auge = k => [k.ziel[0] + Math.sin(k.dreh) * Math.cos(k.neig) * k.abst, k.ziel[1] + Math.sin(k.neig) * k.abst, k.ziel[2] + Math.cos(k.dreh) * Math.cos(k.neig) * k.abst];
  const FEST = [{k: 'brett', m: lage([0, -.17, 0]), mat: 2, seed: 0, glow: 0}, {k: 'tisch', m: lage([0, -.34, 0]), mat: 3, seed: 0, glow: 0}];
  const male = (P, bodenAuch) => { for (const t of S.boden ? [...FEST, ...S.teile] : S.teile) { if (!bodenAuch && t.k === 'tisch') continue; gl.uniformMatrix4fv(P.u.M, false, t.m); if (P.u.MAT) { gl.uniform1i(P.u.MAT, t.mat); gl.uniform1f(P.u.seed, t.seed); gl.uniform1f(P.u.glow, t.glow || 0) } gl.bindVertexArray(NETZ[t.k].a); gl.drawElements(gl.TRIANGLES, NETZ[t.k].n, gl.UNSIGNED_SHORT, 0) } };
  const tiefe = (z, d) => { const vp = mul(orto(4.9, 1, 24), blick(d.map(x => x * 12), [0, 0, 0], Math.abs(d[1]) > .99 ? [0, 0, 1] : [0, 1, 0])); gl.bindFramebuffer(gl.FRAMEBUFFER, z.f); gl.viewport(0, 0, SG, SG); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(PT.p); gl.uniformMatrix4fv(PT.u.VP, false, vp); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); male(PT, false); gl.disable(gl.POLYGON_OFFSET_FILL); return vp };
  const rest = x => x - Math.floor(x);
  function teilbild(zz, i) { // i<0: Sofortbild, sonst Teilbild i
    const mit = i >= 0, a = rest(.5 + i * .7548776662), b = rest(.5 + i * .5698402910), c = rest(.5 + i * .8191725134), d = rest(.5 + i * .6710436067), e = rest(.5 + i * .5497004779), f = rest(.5 + i * .6180339887);
    let sd = sonne, ad = [0, 1, 0];
    if (mit) { const x = nrm(cross(sonne, [0, 1, 0])), y = cross(sonne, x), r = Math.sqrt(a) * .035, w = b * 6.2832; sd = nrm(sonne.map((q, k) => q + (x[k] * Math.cos(w) + y[k] * Math.sin(w)) * r)); const h = .04 + .96 * c, s = Math.sqrt(1 - h * h), v = d * 6.2832; ad = [Math.cos(v) * s, h, Math.sin(v) * s] }
    const sm = tiefe(sS, sd), am = tiefe(sA, ad), k = S.kam, A0 = auge(k); let A = A0, V = blick(A0, k.ziel);
    const P = persp(k.bild, W / Hh, .5, 90), v0 = k.v || 0, h0 = k.h || 0; P[9] += v0; P[8] += h0;
    if (mit) { const R1 = [V[0], V[4], V[8]], U1 = [V[1], V[5], V[9]], F1 = [-V[2], -V[6], -V[10]], fd = k.scharf ?? k.abst, r = Math.sqrt(e) * S.blende, w = f * 6.2832, dx = Math.cos(w) * r, dy = Math.sin(w) * r;
      A = A0.map((q, j) => q + R1[j] * dx + U1[j] * dy); V = blick(A, A.map((q, j) => q + F1[j]), U1); P[8] += -dx / fd * P[0] + (rest(.5 + i * .7236067977) - .5) * 2 / W; P[9] += -dy / fd * P[5] + (rest(.5 + i * .3819660113) - .5) * 2 / Hh }
    // Linse verschoben: Bildebene so versetzen, dass die Schärfeebene stehen bleibt
    gl.bindFramebuffer(gl.FRAMEBUFFER, zz.f); gl.viewport(0, 0, W, Hh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, tN);
    if (S.boden) { gl.useProgram(PH.p); gl.disable(gl.DEPTH_TEST); gl.uniform1i(PH.u.N3, 0); gl.uniform3fv(PH.u.SD, sonne); const t = Math.tan(k.bild / 2); gl.uniform3f(PH.u.Bx, V[0] * t * W / Hh, V[4] * t * W / Hh, V[8] * t * W / Hh); gl.uniform3f(PH.u.By, V[1] * t, V[5] * t, V[9] * t); gl.uniform3f(PH.u.Bz, ...[0, 4, 8].map(i => V[i + 2] - V[i + 1] * t * v0 - V[i] * t * W / Hh * h0)); gl.bindVertexArray(leer); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST) }
    gl.useProgram(PM.p); const u = PM.u; gl.uniform1i(u.N3, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, sS.t); gl.uniform1i(u.tS, 1); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, sA.t); gl.uniform1i(u.tA, 2);
    gl.uniformMatrix4fv(u.VP, false, mul(P, V)); gl.uniformMatrix4fv(u.SM, false, sm); gl.uniformMatrix4fv(u.AM, false, am); gl.uniform3fv(u.AUG, A); gl.uniform3fv(u.SD, sd); gl.uniform3fv(u.AD, ad); gl.uniform1f(u.MITTEL, mit ? 1 : 0); gl.uniform1f(u.WEICH, .0045); gl.uniform1f(u.LAUB, S.laub ? 1 : 0); gl.uniform1fv(u.HL, S.hl); { const l = S.licht; gl.uniform1f(u.WK, l ? l.k : 0); gl.uniform1i(u.WN, l ? l.p.length : 0); if (l?.p.length) gl.uniform2fv(u.WG, new Float32Array(l.p.flat())) } male(PM, true);
  }
  const ende = (m, wohin) => { gl.bindFramebuffer(gl.FRAMEBUFFER, wohin ? wohin.f : null); gl.viewport(0, 0, W, Hh); gl.disable(gl.DEPTH_TEST); gl.useProgram(PE.p); [[zR.t, 'tR'], [zM.t, 'tM'], ...(D_AN ? [[zD.t, 'tD']] : [])].forEach(([t, q], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(PE.u[q], i) }); gl.uniform1f(PE.u.MIX, m); gl.uniform1f(PE.u.UD, D_AN ? uD : 0); gl.uniform1f(PE.u.ROH, wohin ? 1 : 0); gl.uniform1f(PE.u.HELL, S.hell); gl.uniform1f(PE.u.ALPHA, alpha ? 1 : 0); gl.bindVertexArray(leer); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST) };
  const PK = await prog(FSQ, `in vec2 v;out vec4 O;uniform sampler2D t;void main(){O=texture(t,v);}`);
  const dazu = () => { teilbild(zT, n); n++; gl.bindFramebuffer(gl.FRAMEBUFFER, zM.f); gl.viewport(0, 0, W, Hh); gl.disable(gl.DEPTH_TEST); gl.useProgram(PK.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, zT.t); gl.uniform1i(PK.u.t, 0); gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 1 / n); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.bindVertexArray(leer); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST) };
  gl.enable(gl.DEPTH_TEST);
  // ---------- Bildausgabe ohne Flackern ----------
  // zR Sofortbild, zM gemitteltes feines Bild, zD Unterschied zwischen dem zuletzt Gezeigten und dem Sofortbild (Alpha: Helligkeit des Sofortbilds).
  // Bewegt sich ein Stein, wird Sofortbild + zD gezeigt. Unveränderte Stellen bleiben so bis aufs Bit gleich.
  const PD = D_AN ? await prog(FSQ, `in vec2 v;out vec4 O;uniform sampler2D a,b;void main(){vec3 r=texture(b,v).rgb;O=vec4(texture(a,v).rgb-r,dot(r,vec3(.3,.59,.11)));}`) : null;
  let alt = null, sanft = false; const glatt = t => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t));
  const anteil = () => sanft ? glatt((n - 20) / 70) : glatt((n - 10) / 34);
  const KF = k => [...k.ziel, k.dreh, k.neig, k.abst, k.bild, k.v || 0, k.h || 0], gleichL = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const merke = () => alt = {kam: {...S.kam, ziel: [...S.kam.ziel]}, blende: S.blende, teile: S.teile, hl: S.hl.slice(), licht: S.licht, sonne};
  S.kamAnders = () => !alt || !gleichL(KF(S.kam), KF(alt.kam)) || S.blende !== alt.blende;
  const gleich = () => !S.kamAnders() && sonne === alt.sonne && S.licht === alt.licht && gleichL(S.hl, alt.hl) && S.teile.length === alt.teile.length && S.teile.every((t, i) => { const q = alt.teile[i]; return t === q || t.k === q.k && t.mat === q.mat && t.seed === q.seed && (t.glow || 0) === (q.glow || 0) && gleichL(t.m, q.m) });
  function falte(neuRechnen) { // das gerade Gezeigte festhalten
    ende(anteil(), zT);
    if (neuRechnen) { const j = {kam: S.kam, blende: S.blende, teile: S.teile, hl: S.hl, licht: S.licht}; Object.assign(S, {kam: alt.kam, blende: alt.blende, teile: alt.teile, hl: alt.hl, licht: alt.licht}); const h = zR; zR = zD; zD = h; teilbild(zR, -1); Object.assign(S, j) }
    // zD ist jetzt frei zum Beschreiben, zT enthält das Gezeigte
    gl.bindFramebuffer(gl.FRAMEBUFFER, zD.f); gl.viewport(0, 0, W, Hh); gl.disable(gl.DEPTH_TEST); gl.useProgram(PD.p); [[zT.t, 'a'], [zR.t, 'b']].forEach(([t, q], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(PD.u[q], i) }); gl.bindVertexArray(leer); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); uD = 1;
  }
  // Ein Bildschirmbild. ruhig = seit dem letzten Bild hat sich nichts geändert. Liefert false, wenn nichts mehr zu tun ist.
  S.bild = ruhig => {
    if (!ruhig && !frisch && alt && gleich()) ruhig = true;
    if (!ruhig || frisch) {
      if (!D_AN || frisch || !alt) uD = 0; else { if (n > 0 || sanft) falte(sanft); if (S.kamAnders()) uD = uD < .03 ? 0 : uD * .6 }
      n = 0; sanft = false; frisch = false; teilbild(zR, -1); merke(); ende(0); return true;
    }
    if (!HF || n >= S.max) return false;
    dazu(); ende(anteil()); return true;
  };
  // Steht das Bild fertig da? Dann darf die Sonne ein Stück weiter: Das neue Bild wird verdeckt gerechnet und langsam übergeblendet.
  S.fertig = () => D_AN && !frisch && n >= Math.min(S.max, 92);
  S.sonneSanft = v => { falte(false); sonne = nrm(v); alt.sonne = sonne; n = 0; sanft = true };
  S.groesse = groesse; S.neu = () => { n = 0; frisch = true };
  S.foto = (w, h, zahl = 128) => { groesse(w, h); n = 0; while (n < zahl) dazu(); ende(1); frisch = true; return cv.toDataURL(alpha ? 'image/png' : 'image/jpeg', .95) };
  // Sofortbild wie in Bewegung
  S.sofort = (w, h) => { groesse(w, h); uD = 0; teilbild(zR, -1); ende(0); frisch = true; return cv.toDataURL('image/jpeg', .95) };
  S.strahl = (x, y) => { const k = S.kam, V = blick(auge(k), k.ziel), t = Math.tan(k.bild / 2), a = (x * 2 - 1 + (k.h || 0)) * t * W / Hh, b = (1 - y * 2 + (k.v || 0)) * t; return {o: auge(k), d: nrm([V[0] * a + V[1] * b - V[2], V[4] * a + V[5] * b - V[6], V[8] * a + V[9] * b - V[10]])} };
  // Punkt im Raum -> Bildschirm (0..1, ohne Verschiebung v)
  S.proj = (p, k = S.kam, as = W / Hh) => { const V = blick(auge(k), k.ziel), q = [0, 1, 2].map(i => V[i] * p[0] + V[i + 4] * p[1] + V[i + 8] * p[2] + V[i + 12]), t = Math.tan(k.bild / 2); return [.5 + q[0] / -q[2] / t / as / 2, .5 - q[1] / -q[2] / t / 2] };
  S.quader = quader;
  return S;
};
})();
