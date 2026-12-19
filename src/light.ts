import * as T from 'three'
import { contact, noiseMap, v } from './land'

export const sun = v(1.14, 1, -0.55).normalize()
const shared = {
  lampLight: { value: 0 },
  time: { value: 0 },
  night: { value: 0 },
  sun: { value: sun },
  noiseTex: { value: noiseMap() },
  contact: { value: contact },
  gorgeDepth: { value: null as T.Texture | null },
  gorgeVP: { value: new T.Matrix4() },
  shadowMap1: { value: null as T.Texture | null },
  lightVP1: { value: new T.Matrix4() },
  shadowMap0: { value: null as T.Texture | null },
  lightVP: { value: new T.Matrix4() },
}
export const noiseTex = shared.noiseTex
export const lampLight = shared.lampLight,
  time = shared.time,
  night = shared.night
const maps: Record<string, T.Texture> = {}
export async function loadMaps() {
  const loader = new T.TextureLoader()
  await Promise.all(
    ['soil', 'floor', 'bark', 'stone', 'granite', 'fern']
      .flatMap((key) => [key, key + '-n'])
      .map(async (name) => {
        const t = await loader.loadAsync('./assets/' + name + '.webp')
        t.wrapS = t.wrapT = T.RepeatWrapping
        t.anisotropy = 2
        if (name.startsWith('fern')) t.flipY = false
        maps[name] = t
      }),
  )
}
export function surface(kind: string, map = 'soil', leaf?: T.Texture) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    defines: { [kind]: 1 },
    uniforms: {
      ...shared,
      albedo: { value: leaf || maps[map] },
      nmap: { value: maps[map + '-n'] },
      soil: { value: maps.soil },
      soilN: { value: maps['soil-n'] },
      moss: { value: maps.granite },
    },
    vertexShader: `
   uniform float time;
   #include <skinning_pars_vertex>
   attribute vec3 color;
   varying vec3 bindP;
   varying vec3 P,N,C;
   varying vec2 U;
   void main(){
    vec4 p=vec4(position,1.);
    vec3 n=normal;
    bindP=position;
    #ifdef USE_SKINNING
     #include <skinbase_vertex>
     vec3 transformed=position,objectNormal=normal;
     #include <skinning_vertex>
     #include <skinnormal_vertex>
     p=vec4(transformed,1.);
     n=objectNormal;
    #endif
    #ifdef USE_INSTANCING
     p=instanceMatrix*p;
     n=mat3(instanceMatrix)*n;
    #endif
    P=(modelMatrix*p).xyz;
    N=normalize(mat3(modelMatrix)*n);
    C=color;U=uv;
    #ifdef USE_INSTANCING_COLOR
     C*=instanceColor;
    #endif
    #if defined(FERN) || defined(LEAF) || defined(GRASS)
     float wind=sin(time*1.15+P.x*.87+P.z)*.6+sin(time*2.37+P.z*3.3)*.22;
     #ifdef FERN
      P.x+=wind*max(position.y,0.)*.11;
     #else
      P.x+=wind*(.016+.007*min(6.,max(0.,P.y)))*U.y;
      P.y+=wind*.009*U.y;
     #endif
    #endif
    #ifdef BANNER
     P.z+=U.x*(.23*sin(time*3.+U.y*2.+U.x*5.)+.087*sin(time*5.+U.x*9.));
    #endif
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
   }`,
    fragmentShader: `
   varying vec3 bindP;
   uniform sampler2D albedo,nmap,noiseTex,soil,soilN,moss,contact,shadowMap0,shadowMap1;
   uniform float time,night,lampLight;
   uniform sampler2D gorgeDepth;
   uniform mat4 lightVP,lightVP1,gorgeVP;
   uniform vec3 sun;
   varying vec3 P,N,C;
   varying vec2 U;
   float sat(float x){return clamp(x,0.,1.);}
   float sq(vec2 p){return dot(p,p);}
   vec2 projectSun(vec3 p){return p.xz-p.y*vec2(1.14,-.55);}
   // Two openings in the canopy, broken up by moving leaf shadows.
   float opening(vec2 p){
    return exp(-sq((p-vec2(2.15,-6.1))*vec2(.52,.51)))+
     .8*exp(-sq((p-vec2(-3.,-12.))*vec2(.64,.56)));
   }
   float visible(vec3 p){
    if(p.z< -60.){
     vec3 q=(gorgeVP*vec4(p,1.)).xyz*.5+.5;
     if(max(abs(q.x-.5),abs(q.y-.5))>.499)return .5;
     float value=0.;
     for(int i=0;i<4;i++){
       vec2 off=vec2(float(i%2),float(i/2))-.5;
       value+=smoothstep(q.z-.0013,q.z-.0001,texture2D(gorgeDepth,q.xy+off*.00063).x);
     }
     return .19+.2025*value;
    }
    if(p.z< -18.0){
     vec3 q=(lightVP1*vec4(p,1.)).xyz*.5+.5;
     if(max(abs(q.x-.5),abs(q.y-.5))>.499)return 1.;
     float value=0.;
     for(int i=0;i<4;i++){
       vec2 off=vec2(float(i%2),float(i/2))-.5;
       value+=smoothstep(q.z-.0016,q.z-.00037,texture2D(shadowMap1,q.xy+off*.00062).r);
     }
     return .25*value;
    }
    vec3 L=(lightVP*vec4(p,1.)).xyz*.5+.5;
    if(max(abs(L.x-.5),abs(L.y-.5))>.498)return 1.;
    vec2 d=vec2(.00039,.00016);
    float z=L.z-.00032;
    return .25*(step(z,texture2D(shadowMap0,L.xy+d).r)+step(z,texture2D(shadowMap0,L.xy-d).r)+
      step(z,texture2D(shadowMap0,L.xy+vec2(d.y,-d.x)).r)+step(z,texture2D(shadowMap0,L.xy+vec2(-d.y,d.x)).r));
   }
   vec3 bumped(vec3 n,vec2 uv0,vec3 detail,float amount){
    vec3 a=dFdx(P),b=dFdy(P);
    vec2 s=dFdx(uv0),t=dFdy(uv0);
    vec3 r=cross(b,n),l=cross(n,a);
    vec3 x=r*s.x+l*t.x,y=r*s.y+l*t.y;
    float f=inversesqrt(max(1e-16,max(dot(x,x),dot(y,y))));
    return normalize(n+(x*(detail.r*2.-1.)+y*(detail.g*2.-1.))*amount*f);
   }
   void main(){
    if(cameraPosition.y<0.&&P.y<-.006&&cameraPosition.z< -60.)discard;
    vec3 V=cameraPosition-P;
    float dist=length(V); V/=dist;
    vec3 n=normalize(N);
    if(dot(n,V)<0.)n=-n;
    vec2 proj=projectSun(P);
    vec3 noise=texture2D(noiseTex,P.xz*.23+P.y*.137).rgb;
    float ao=1.,wet=.0,glow=0.,shine=.0;
    vec3 col=C;
    #ifdef SUBMERGED
     if(P.y>.001)discard;
     col*=(texture2D(albedo,U).rgb*.97+.126)*vec3(.76,.87,.84);
     ao=.81+.13*sat(n.y);
    #elif defined(CEDAR)
     // Warp bark along the axis of growth. Long fissures and discontinuous plate
     // edges follow the same coordinates on the roots, trunk and smallest limbs.
     vec2 bend=texture2D(noiseTex,U*vec2(.46,.108)).rg-.5;
     vec2 uv=U+vec2(.077,.089)*bend;
     vec3 grain=texture2D(albedo,uv).rgb;
     vec3 detail=texture2D(nmap,uv).rgb;
     vec3 fibers=texture2D(noiseTex,uv*vec2(1.43,.12)).rgb;
     float valleyGrain=texture2D(noiseTex,uv*vec2(.39,.068)).r;
     float split=1.-smoothstep(.29,.506,.47*fibers.r+.39*valleyGrain+.14*detail.g);
     vec2 cell=uv*vec2(17.,4.4);
     cell.y+=.27*sin(floor(cell.x)*47.14);
     float crack=1.-smoothstep(.012,.15,abs(fract(cell.y)-.5));
     float lip=smoothstep(.2,.55,fibers.b)*crack*(1.-smoothstep(.24,.75,fwidth(cell.y)));
     float ridge=clamp(.93+.59*(fibers.g-.46)+.36*detail.r-.69*split-.31*lip,.22,1.52);
     float scale=texture2D(noiseTex,uv*vec2(.78,.24)).b;
     ridge*=.66+.55*smoothstep(.31,.67,scale);
     float damp=smoothstep(.49,.7,noise.b*.61+noise.r*.39+.23*n.y+.087*split);
     vec3 plate=(grain*vec3(1.026,.917,.806)+vec3(.053,.027,.017))*ridge;
     vec3 mossy=texture2D(moss,uv*1.14).rgb*vec3(.46,.62,.192);
     col*=mix(plate,mossy,damp*.77);
     n=bumped(n,uv,detail,1.19);
     ao=.98-.27*split;
     wet=.063;shine=.064;
    #elif defined(RIVERSTONE) || defined(GRAVEL)
     // World-space projection keeps the same mineral scale across every face.
     vec3 axis=pow(abs(n),vec3(4.));
     axis/=max(.001,dot(axis,vec3(1.)));
     vec3 q=P*1.29;
     vec3 rock=texture2D(albedo,q.zy).rgb*axis.x+texture2D(albedo,q.xz).rgb*axis.y+texture2D(albedo,q.xy).rgb*axis.z;
     vec3 detail=texture2D(nmap,U*1.8).rgb;
     vec3 lichen=texture2D(moss,q.xz*.81+q.y*.52).rgb;
     float upFace=n.y;
     #ifdef GRAVEL
      vec3 mineral=mix(rock,lichen.bgr,.2);
      col*=mineral*.55+vec3(.184,.167,.131);
      n=bumped(n,U,detail,.46);
      shine=.067;
      ao=.43+.55*sat(upFace);
     #else
      float mossLine=noise.g*.82+.24*detail.r+.35*upFace+.11*noise.r;
      float green=smoothstep(.718,.89,mossLine)*smoothstep(.043,.54,P.y);
      vec3 shale=rock*vec3(.79,.804,.836)+vec3(.055,.062,.068);
      shale*=.74+.57*smoothstep(.34,.67,noise.r);
      col*=mix(shale,lichen*vec3(.61,.82,.289),green);
      n=bumped(n,U,detail,.87);
      wet=(.37+.15*noise.g)*(1.-green);
      shine=.123*(1.-green);
      ao=.81+.17*sat(upFace);
     #endif
    #elif defined(MAPLE)
     col*=.91+.25*noise.g;
     glow=.5;
    #elif defined(BRIDGE)
     vec3 grain=texture2D(albedo,U).rgb;
     vec3 grainN=texture2D(nmap,U).rgb;
     vec3 stain=texture2D(noiseTex,U*vec2(.21,1.12)).rgb;
     float patina=.54*stain.r+.24*noise.g+.22*grainN.r;
     float peeling=smoothstep(.456,.604,patina);
     vec3 dry=grain*vec3(.96,.85,.766)+vec3(.058,.041,.017);
     vec3 wood=mix(col*(.52+grain*1.25),dry,peeling);
     float mossLine=.48*noise.b+.48*stain.g+.22*max(0.,n.y)+.1*grainN.r;
     float cover=smoothstep(.61,.783,mossLine)*smoothstep(.0,.27,P.y);
     col=mix(wood,texture2D(moss,U*.93).rgb*vec3(.61,.77,.217),cover);
     col*=.73+.43*smoothstep(.31,.71,grainN.g);
     wet=.26;shine=.19;
     n=bumped(n,U,grainN,.68);
    #elif defined(FORT)
     vec3 grain=texture2D(albedo,U).rgb;
     col*=.42+grain*1.31;
     col*=.74+.49*noise.r;
     float damage=smoothstep(.535,.63,noise.r*.73+noise.g*.27);
     col=mix(col,col*vec3(.34,.35,.22),damage);
     n=bumped(n,U,texture2D(nmap,U).rgb,.19);
     shine=.09;
    #elif defined(BANNER)
     col*=texture2D(albedo,U).rgb*(.47+noise.r*.34);
     glow=.09;
    #elif defined(RAMPART)
     vec3 stones=mix(texture2D(albedo,U).rgb,texture2D(albedo,U.yx*.51).rgb,.32);
     vec3 patina=texture2D(moss,U*.93).rgb;
     col*=mix(stones*.78+.086,patina*vec3(.49,.65,.31),smoothstep(.55,.72,noise.b+.065*n.y));
     n=bumped(n,U,texture2D(nmap,U).rgb,.52);
     wet=.19+.29*noise.b;shine=.11;
    #elif defined(TERRAIN)
     float path=smoothstep(.05,.7,C.r+(noise.b-.5)*1.4);
     vec2 q=U*1.27;
     col=mix(texture2D(albedo,U).rgb*vec3(.69,1.11,.69),texture2D(soil,q).rgb*vec3(.96,.81,.73),path);
     n=bumped(n,U,mix(texture2D(nmap,U).rgb,texture2D(soilN,q).rgb,path),.91);
     vec2 coord=(P.xz+vec2(0.,8.))/32.;
     if(max(abs(coord.x),abs(coord.y))<.5)ao=.28+.72*texture2D(contact,vec2(.5+coord.x,.5-coord.y)).r;
     wet=(.27+path)*smoothstep(.4,.65,noise.g);shine=.22;
    #elif defined(BARK) || defined(ROCK) || defined(STEP) || defined(LANTERN)
     vec3 tex=texture2D(albedo,U).rgb;
     vec3 det=texture2D(nmap,U).rgb;
     float rough=noise.r*1.2+noise.g*.45+det.r*.18;
     float cover=smoothstep(1.06,1.33,rough+.24*n.y);
     #ifdef BARK
      cover=smoothstep(1.01,1.26,rough+.32*n.y-.136*clamp(P.y+.09*P.z,0.,3.));
      float split=texture2D(noiseTex,U*vec2(.73,.092)).r;
      tex*=vec3(1.69,1.48,1.33)*(.54+smoothstep(.26,.68,split)*.98);
      cover=max(cover,smoothstep(.52,.68,noise.b+.31*n.y-.061*max(0.,P.y+.1*P.z)));
      wet=.26;
      tex*=1.-.49*smoothstep(16.,25.,-P.z);
      shine=.071;
     #else
      tex=tex*vec3(.91,.97,.98)+.055;
      wet=.4;shine=.36;
      #ifdef STEP
       cover*=.48;wet=.34+.63*noise.g;shine=.18;
       tex=tex*vec3(.86,.77,.76);
       if(P.z < -23.){
        float margin=smoothstep(1.04,2.16,abs(P.x)+.5*noise.g);
        cover=max(cover,smoothstep(.54,.79,noise.g*.56+.48*noise.b+.3*margin));
        ao*=1.-.39*margin;
        wet*=.54;
        shine=.105;
       }
      #endif
     #endif
     #ifdef LANTERN
      tex=mix(tex,vec3(.68,.16,.045),smoothstep(.95,1.14,rough*.54+noise.g*.75)*.94);
      cover*=.75;tex*=1.45;
     #endif
     vec3 fuzz=texture2D(moss,P.xz*.74+P.y*.51).rgb*vec3(.56,.72,.25);
     col*=mix(tex,fuzz,cover);
     n=bumped(n,U,det,.8);
     wet*=1.-cover;
    #elif defined(FERN) || defined(LEAF)
     vec4 t=texture2D(albedo,U);
     if(t.a<.38)discard;
     col*=t.rgb;
     #ifdef FERN
      n=bumped(n,U,texture2D(nmap,U).rgb,.75);
      wet=.44;shine=.43;
     #endif
     glow=.58;
    #elif defined(GRASS)
     glow=.48;
    #elif defined(FUR)
     vec4 skin=texture2D(albedo,U);
     if(skin.a<.48)discard;
     col=skin.rgb*vec3(1.03,.83,.81);
     n=bumped(n,U,texture2D(nmap,U).rgb,.36);
     vec2 flank=bindP.xy*vec2(.071,.114);
     vec2 cell=floor(flank);
     vec2 offset=texture2D(noiseTex,cell*.037).xy-.5;
     float spot=1.-smoothstep(.127,.225,length(fract(flank)-.5-offset*1.31));
     float band=smoothstep(118.,141.,bindP.y)*(1.-smoothstep(159.,173.,bindP.y));
     col=mix(col,vec3(.88,.775,.606),spot*band*smoothstep(12.,29.,abs(bindP.z))*.88);
     shine=.035;
    #endif
    vec2 breeze=vec2(.023*sin(time*.48),.014*cos(time*.63));
    float hole=min(1.,opening(proj));
    float fleck=texture2D(noiseTex,(proj+breeze)*.18).r*.72+texture2D(noiseTex,(proj+breeze)*.52).g*.28;
    float key=smoothstep(.518,.61,fleck+hole*.25);
    float light=visible(P+n*.015);
    #if defined(LEAF) || defined(GRASS) || defined(FERN)
     light=.34+.66*light;
    #endif
    float sunbeam=light*(.085+.85*key+hole*.57);
    #ifdef BARK
     sunbeam+=key*.19;
    #endif
    float valley=smoothstep(16.5,23.,-P.z);
    vec3 late=normalize(vec3(.96,.81,.44));
    vec3 keyDir=mix(sun,late,valley);
    sunbeam=mix(sunbeam,light*(.49+.16*noise.b),valley);
    float court=smoothstep(13.,20.,-P.z)*(1.-smoothstep(47.,59.,-P.z));
    vec2 west=P.xz-P.y*late.xz/late.y;
    float gap=exp(-sq((west-vec2(-10.,-41.))*vec2(.14,.22)))+
              exp(-sq((west-vec2(-4.,-24.))*vec2(.32,.24)));
    float dapples=smoothstep(.38,.64,texture2D(noiseTex,west*.076+breeze*.3).r);
    sunbeam+=court*(1.-night)*gap*(.17+.58*dapples)*(.13+.87*light);
    if(cameraPosition.z< -60.)keyDir=normalize(vec3(.52,1.,.21));
    float up=sat(n.y*.5+.5);
    float lam=max(.0,dot(n,keyDir));
    float rim=pow(1.-max(0.,dot(n,V)),3.);
    float spec=max(0.,dot(n,normalize(keyDir+V)));
    vec3 sky=mix(vec3(.205,.221,.265),vec3(.71,.79,.85),up);
    vec3 day=vec3(1.,.81,.48);
    vec3 direct=mix(day,vec3(.30,.50,.78),night);
    vec3 ambient=sky*mix(vec3(1.),vec3(.26,.41,.57),night);
    vec3 fill=col*ambient*(1.+.41*hole);
    vec3 lit=col*(lam*1.28+glow*(.4+.85*max(.0,-dot(n,keyDir))))*1.15;
    lit+=shine*(.36*pow(spec,8.)+2.8*pow(spec,65.));
    #ifdef FUR
     fill+=col*vec3(.09,.09,.088)*(1.-night)*(.5+.5*n.z);
     fill+=col*vec3(.16,.19,.12)*(1.-night);
     lit*=.56;
     lit+=vec3(1.,.85,.68)*rim*(.32+lam)*smoothstep(.06,.29,col.r);
    #endif
    if(cameraPosition.z< -60.){
      sunbeam*=.49+1.22*smoothstep(.316,.671,fleck);
      #ifdef RAMPART
        fill*=1.23;
        sunbeam*=1.13;
      #endif
      #ifdef FERN
        sunbeam*=.52;
        fill*=.81;
      #endif
      #ifdef RIVERSTONE
        sunbeam*=.73;
      #endif
      lit*=vec3(.93,1.,1.19);
    }
    vec3 rgb=fill+lit*direct*sunbeam;
    rgb+=wet*vec3(.61,.74,.92)*(.073+1.15*rim)*smoothstep(.47,1.,reflect(-V,n).y+.39)*(1.-.71*night);
    #ifdef CEDAR
     // Overhead skylight catches ridges even in the shadow of the canopy.
     rgb+=col*(.065+.38*max(0.,dot(n,normalize(vec3(.73,.61,.28)))))*(1.-night);
    #endif
    rgb*=ao;
    rgb+=valley*col*vec3(.116,.12,.11)*(1.-night);
    
    #ifdef EYE
     rgb=C*mix(1.,.63,night);
    #endif
    #ifdef LANTERN
     rgb+=vec3(1.,.38,.065)*lampLight*.39*exp(-sq(P.xz-vec2(.766,-5.28))*9.-pow(abs(P.y-1.58)*2.6,2.));
    #endif
    #ifdef EMBER
     rgb=vec3(1.,.73,.31);
     if(P.z < -23. && P.z > -50.){
       float fire=.5+.23*sin(time*3.6+P.x)+.16*sin(time*7.1+P.z);
       rgb=vec3(1.,.55,.183)*(.86+.2*fire+.21*noise.r);
     }
    #endif
    float fog=1.-exp(-.006*dist-.00169*dist*dist-.00045*max(.0,dist-10.)*dist);
    vec3 haze=mix(vec3(.252,.354,.379),vec3(.06,.141,.247),night);
    float air=smoothstep(11.,22.,-cameraPosition.z);
    fog=mix(fog,1.-exp(-.006*dist-.000074*dist*dist),air);
    haze=mix(haze,vec3(.54,.58,.583),air*(1.-night));
    if(cameraPosition.z< -11.){
      float mist=smoothstep(11.,21.,-cameraPosition.z)*(1.-smoothstep(45.,60.,-cameraPosition.z));
      haze=mix(haze,vec3(.47,.59,.68),mist*(1.-night));
      fog+=.17*mist*smoothstep(9.,29.,dist)*(1.-smoothstep(4.,14.,P.y))*(.67+.57*noise.g);
    }
    if(cameraPosition.z< -60.){
      float veil=smoothstep(8.,36.,dist);
      rgb*=.68+.32*smoothstep(-.08,.48,P.y);
      fog=mix(fog,.856,veil);
      haze=mix(vec3(.544,.666,.748),vec3(.062,.16,.27),night);
      float mist=exp(-.021*sq((P.xz-vec2(9.43,-95.62))*vec2(1.,.86))-.29*P.y*P.y);
      fog+=.31*mist*(1.-fog);
      #ifdef SUBMERGED
        rgb+=vec3(.055,.103,.092)*(.43+1.18*noise.b)*(1.-.81*night);
      #endif
      #ifdef GRAVEL
        float nearBank=exp(-sq((P.xz-vec2(-1.15,-82.27))*vec2(.68,1.91)));
        rgb*=1.-.79*nearBank;
        vec2 uv=P.xz*vec2(.129,.136);
        vec2 rays=texture2D(noiseTex,uv+time*.016).rg+texture2D(noiseTex,uv.yx-time*.019).gb;
        float focus=1.-smoothstep(.0,.058,abs(rays.r-.967));
        rgb*=.69;
        rgb+=col*(.28+.25*smoothstep(.72,1.24,rays.g))*(1.-night)*(1.-.84*nearBank);
        rgb+=vec3(.106,.127,.062)*focus*(1.-.82*night);
        fog*=.14;
      #endif
      #ifdef RIVERSTONE
        vec3 R=reflect(-V,n);
        float sheen=pow(sat(dot(R,normalize(vec3(.34,.78,-.62)))),8.)+.21*max(.0,R.y);
        rgb+=wet*sheen*vec3(.48,.614,.782)*(1.-.7*night);
        float wetEdge=exp(-abs(P.y)*26.);
        rgb=mix(rgb,vec3(.29,.481,.465)*(1.-night*.77),.31*wetEdge);
      #endif
    }
    rgb=mix(rgb,haze,fog);
    gl_FragColor=vec4(rgb,1.);
   }`,
  })
}
// Static shadow atlas for the clearing, independent of the moving viewpoint.
export function bake(renderer: T.WebGLRenderer, scene: T.Scene) {
  const light = new T.OrthographicCamera(-13, 13, 13, -13, 0.1, 56)
  const target = v(0, 1, -8)
  light.position.copy(target).addScaledVector(sun, 27)
  light.lookAt(target)
  light.updateMatrixWorld()
  shared.lightVP.value.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse)
  const size = 2048
  const rt = new T.WebGLRenderTarget(size, size, { depthTexture: new T.DepthTexture(size, size) })
  const depth = new T.MeshBasicMaterial({ side: T.DoubleSide })
  const hidden: T.Object3D[] = []
  scene.traverse((o) => {
    if (o.visible && !o.castShadow && o instanceof T.Mesh) {
      o.visible = false
      hidden.push(o)
    }
  })
  scene.overrideMaterial = depth
  renderer.setRenderTarget(rt)
  renderer.render(scene, light)
  const late = new T.OrthographicCamera(-23, 23, 23, -23, 0.1, 99)
  const center = v(0, 8, -34)
  late.position.copy(center).addScaledVector(v(0.96, 0.81, 0.44), 35)
  late.lookAt(center)
  late.updateMatrixWorld()
  shared.lightVP1.value.multiplyMatrices(late.projectionMatrix, late.matrixWorldInverse)
  const west = new T.WebGLRenderTarget(size, size, { depthTexture: new T.DepthTexture(size, size) })
  renderer.setRenderTarget(west)
  renderer.render(scene, late)
  shared.shadowMap1.value = west.depthTexture
  renderer.setRenderTarget(null)
  scene.overrideMaterial = null
  hidden.forEach((o) => (o.visible = true))
  shared.shadowMap0.value = rt.depthTexture
  depth.dispose()
}

// The gorge has its own static sun projection. Only solid scenery casts here.
export function bakeGorge(renderer: T.WebGLRenderer, scene: T.Scene) {
  const light = new T.OrthographicCamera(-17, 17, 17, -17, 0.1, 82)
  const center = v(0, 2, -90)
  light.position.copy(center).addScaledVector(v(0.52, 1, 0.21), 31)
  light.lookAt(center)
  light.updateMatrixWorld()
  light.layers.set(2)
  scene.traverse((o) => {
    if (o.castShadow) o.layers.enable(2)
  })
  shared.gorgeVP.value.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse)
  const rt = new T.WebGLRenderTarget(2048, 2048, { depthTexture: new T.DepthTexture(2048, 2048) })
  const depth = new T.MeshBasicMaterial({ side: T.DoubleSide })
  scene.overrideMaterial = depth
  renderer.setRenderTarget(rt)
  renderer.render(scene, light)
  scene.overrideMaterial = null
  renderer.setRenderTarget(null)
  shared.gorgeDepth.value = rt.depthTexture
  depth.dispose()
}

// Depth-aware aerial perspective. Integrate only once per visible pixel.
export function finish(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, software: boolean) {
  const rt = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples: software ? 0 : 4,
  })
  const pass = new T.Scene(),
    lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    ...shared,
    frame: { value: rt.texture },
    depth: { value: rt.depthTexture },
    eye: { value: camera.position },
    toWorld: { value: new T.Matrix4() },
    px: { value: new T.Vector2() },
  }
  const grade = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
  varying vec2 U;
  void main(){U=uv;gl_Position=vec4(position.xy,0.,1.);}
 `,
    fragmentShader: `
  uniform sampler2D frame,depth,noiseTex;
  uniform mat4 toWorld;
  uniform vec3 eye,sun;
  uniform vec2 px;
  uniform float time,night,lampLight;
  varying vec2 U;
  float sq(vec2 p){return dot(p,p);}
  void main(){
    float z=texture2D(depth,U).r;
    vec4 p=toWorld*vec4(U*2.-1.,z*2.-1.,1.);
    vec3 ray=p.xyz/p.w-eye;
    vec3 D=normalize(ray);
    float stop=min(22.,length(ray)),rays=0.;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    float court=smoothstep(10.,15.,-eye.z)*(1.-smoothstep(40.,57.,-eye.z));
    for(int i=0;i<40;i++){
     float d=(float(i)+jitter*.28+.36)/40.*stop;
     vec3 q=eye+D*d;
     vec2 uv=q.xz-q.y*vec2(1.14,-.55);
     vec2 west=q.xz-q.y*vec2(.96,.44)/.81;
     float mask=exp(-sq((uv-vec2(2.15,-6.1))*vec2(.62,.51)))+
      .65*exp(-sq((uv-vec2(-3.,-12.))*vec2(.64,.56)));
     float arch=exp(-sq((west-vec2(-4.,-24.))*vec2(.47,.31)));
     float crown=exp(-sq((west-vec2(-10.,-41.))*vec2(.23,.22)));
     mask=mix(mask,.32*arch+.255*crown,court);
     uv=mix(uv,west,court);
     vec3 m=textureLod(noiseTex,uv*.125+.002*sin(time*.48),1.).rgb;
     float filaments=smoothstep(.36,.71,textureLod(noiseTex,vec2(uv.x*.42,uv.y*.06),1.7).g);
     rays+=mask*(.11+1.54*smoothstep(.39,.64,m.b)*(.19+1.41*filaments));
    }
    vec3 beam=mix(vec3(1.,.808,.486),vec3(.23,.49,.89),night);
    vec3 color=texture2D(frame,U).rgb;
    vec3 bloom=vec3(0.);
    for(int i=0;i<12;i++){
     float a=float(i)*2.4;
     vec2 o=vec2(cos(a),sin(a))*(1.+float(i)*.95);
     vec3 c=texture2D(frame,U+o*px).rgb;
     bloom+=max(c-.63,vec3(0.));
    }
    if(eye.z< -60.){
      color+=bloom*.018;
      float opening=pow(max(.0,dot(D,normalize(vec3(-.1,.48,-1.)))),16.);
      color+=vec3(.169,.191,.21)*opening*(1.-night)*smoothstep(6.,22.,length(ray));
      color=(color-.38)*1.113+.38;
      color-=max(vec3(0.),color-.72)*.22;
    }else color+=bloom*.089;
    color+=beam*(rays*stop*.00485+mix(.43,.085,smoothstep(13.,20.,-eye.z))*pow(max(.0,dot(D,sun)),5.));
    color+=smoothstep(17.,23.,-eye.z)*(1.-night)*vec3(.042,.031,.024)*pow(max(0.,dot(D,normalize(vec3(.64,.43,-1.)))),12.);
    float fort=smoothstep(14.,23.,-eye.z)*(1.-smoothstep(40.,57.,-eye.z))*(1.-night);
    color*=vec3(.99,1.,1.)*(1.+.036*fort);
    color-=max(vec3(0.),color-.65)*.23*fort;
    color+=vec3(.047,.034,.019)*smoothstep(.51,.89,color.r);
    color*=1.-.067*(1.-smoothstep(.14,.51,color.g));
    color=mix(color,vec3(dot(color,vec3(.24,.67,.09))),.102);
    color=pow(max(vec3(.0),color),vec3(1.085,1.065,1.07));
    color*=1.09-.66*sq(U-.5);
    color+=vec3(.011,.014,.02)+(jitter-.5)*.014;
    gl_FragColor=vec4(color,1.);
  }`,
  })
  pass.add(new T.Mesh(new T.PlaneGeometry(2, 2), grade))
  return (scene: T.Scene) => {
    const { width, height } = renderer.domElement
    rt.setSize(width, height)
    uniforms.px.value.set(1 / width, 1 / height)
    renderer.setRenderTarget(rt)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    uniforms.toWorld.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
    renderer.render(pass, lens)
    renderer.setRenderTarget(null)
  }
}
