/** One triangle that covers the whole canvas. */
export const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

/**
 * Liquid chocolate seen as a floor: slow folds, faint rings around the spot where the piece stands, and in light mode a
 * ribbon (uRib) that runs through it a little higher than the rest. Taken from the approved preview character by
 * character, a test compares them. Do not improve it.
 */
export const FRAGMENT = `precision highp float;uniform vec2 uRes,uShift,uLight,uFilm;uniform float uT,uPitch,uZoom,uRing,uCalm,uRib;uniform vec3 uDeep,uBody,uShine,uAir,uEdge,uRibbon;
vec2 W(vec2 p){return p+.55*vec2(sin(p.y*.9+uT*.10),cos(p.x*.8-uT*.085))+.20*vec2(sin(p.y*2.1-uT*.07+p.x*.7),cos(p.x*1.8+uT*.06));}
float R(vec2 p0){vec2 q=W(p0*uCalm*.82-vec2(0.,uT*.03));return sin(q.x*1.05+q.y*1.55+1.15*sin(q.x*.75-q.y*.45+uT*.045)+.5*sin(q.y*1.9+uT*.03))-.40;}
float H(vec2 p0){vec2 q=W(p0*uCalm);
 float f=.60*sin(q.x*1.35+q.y*.65+.8*sin(q.y*1.1+uT*.05))+.24*sin(q.x*2.7-q.y*1.3+1.4*sin(q.x*.7-uT*.055))+.03*sin(q.x*4.2+q.y*2.6+uT*.04);
 float r=length(p0);f*=.16+.84*smoothstep(.4,3.2,r);f+=.040*sin(r*6.2-uT*.6)*exp(-r*.55)*smoothstep(.3,1.2,r);
 float k=r-uRing*4.2;f+=.34*exp(-k*k*7.)*exp(-uRing*2.)*step(.0001,uRing);
 if(uRib>.5)f=f*.8+.5*smoothstep(-.10,.42,R(p0));return f;}
float bx(vec2 q,vec2 b,float s){vec2 a=abs(q)-b;return 1.-smoothstep(-s,s,max(a.x,a.y));}
vec3 studio(vec3 d){float up=max(d.y,0.);vec3 c=vec3(.10)*smoothstep(0.,1.,up);vec2 q=d.xz/max(d.y,.05);
 c+=2.6*bx(q-vec2(-.35,-1.05)-uLight*.5,vec2(.92,.27),.20);c+=.85*bx(q-vec2(1.75,-.2)-uLight*.3,vec2(.24,1.1),.22);c+=.55*bx(q-vec2(-1.9,.5),vec2(.20,1.2),.25);return c;}
void main(){vec2 uv=(gl_FragCoord.xy*2.-uRes)/uRes.y-uShift;float cp=cos(uPitch),sp=sin(uPitch);vec3 f=vec3(0.,-sp,-cp),u=vec3(0.,cp,-sp);
 vec3 rd=normalize(f*1.9+vec3(1.,0.,0.)*uv.x+u*uv.y),cam=-f*uZoom;float t=-cam.y/min(rd.y,-.02);
 vec2 p=(cam+rd*t).xz;float e=.006+.002*t,z=H(p);vec2 g=vec2(H(p+vec2(e,0.))-z,H(p+vec2(0.,e))-z)/e;float far=exp(-max(t-uZoom,0.)*.8/uZoom);
 vec3 n=normalize(vec3(-g.x*.42*far,1.,-g.y*.42*far)),r=reflect(rd,n);r.y=abs(r.y);float fr=.05+.95*pow(1.-max(dot(-rd,n),0.),5.);
 float dif=max(dot(n,normalize(vec3(-.45+uLight.x*.4,.75,-.55))),0.);
 vec3 c=mix(uDeep,uBody,smoothstep(.15,1.,dif)*(.62+.38*smoothstep(-.8,.8,z)));
 if(uRib>.5){float s=R(p),m=smoothstep(-.02,.05,s);c=mix(c,c*mix(uRibbon,vec3(1.),.45),.34*smoothstep(-.26,0.,s)*(1.-m));c=mix(c,mix(uEdge,uRibbon,smoothstep(.2,1.,dif)),m);}
 c+=uShine*studio(r)*min(fr*3.6,.40);c=mix(uAir,c,smoothstep(.02,.55,far));if(rd.y>-.02)c=uAir;
 vec2 v=(gl_FragCoord.xy/uRes-.5)*vec2(.8,1.);c*=1.-uFilm.x*dot(v,v);c=c/(1.+uFilm.y*max(max(c.r,c.g),c.b));
 c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;gl_FragColor=vec4(c,1.);}`;
