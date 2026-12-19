import { koi } from './koi'
import * as T from 'three'
import { Batch, grid } from './forest'
import { night, time, noiseTex } from './light'
import { sin, cos, rand, pi } from './land'

const vertexShader = `
 varying vec2 U;
 varying vec3 P,C;
 attribute vec3 color;
 void main(){
   U=uv;
   P=(modelMatrix*vec4(position,1.)).xyz;
   C=color;
   gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }
`
const common = `
 varying vec2 U;
 varying vec3 P,C;
 uniform float time,night;
 uniform sampler2D noiseTex;
 float saturate1(float x){return clamp(x,0.,1.);}
 vec3 light(vec3 c){return c*mix(vec3(1.),vec3(.23,.44,.66),night);}
`

// The ribbons share a lip, but follow slightly different ballistic paths.
// Their longitudinal texture coordinate is elapsed fall time, not height.
function cascade(root: T.Group) {
  const film = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    uniforms: { night, time, noiseTex },
    vertexShader,
    fragmentShader:
      common +
      `
    void main(){
      float t=U.y;
      float descent=smoothstep(.0,.89,t);
      vec2 p=vec2(U.x*C.b+C.r,t-time*C.g);
      float drift=texture2D(noiseTex,vec2(C.r,p.y*.57)).g-.5;
      p.x+=.022*sin(8.*t+13.*C.r)+descent*(.11*drift+.009*sin(13.*t+5.*time+C.r));
      float column=texture2D(noiseTex,vec2(p.x,.08*t)).b;
      float sheet=texture2D(noiseTex,p*vec2(2.4,.88)).r;
      float thread=texture2D(noiseTex,p*vec2(9.,2.2)).g;
      float spray=texture2D(noiseTex,p*vec2(7.,13.)).b;
      float body=.34*column+.39*sheet+.27*thread;
      body+=.058*sin(p.x*129.+sin(t*13.7+time)*t)+.082*(spray-.55)*descent;
      float edge=smoothstep(0.,.21,min(U.x,1.-U.x)+(.14+.29*descent)*(sheet-.48));
      float a=edge*smoothstep(.36,.655,body+.018*t+.13*(spray-.49)+.1*drift);
      vec3 tint=mix(vec3(.226,.356,.472),vec3(.994,.994,1.),smoothstep(.32,.702,body+.037*t+.155*(spray-.5)));
      tint=mix(tint,vec3(.79,.89,.96),.43*smoothstep(.78,1.,t));
      gl_FragColor=vec4(light(tint),a*.73);
    }`,
  })
  const falls = new Batch(film, false)
  for (let j = 0; j < 26; j++) {
    const main = j < 5
    const x = main ? rand(11.33, 11.91) : rand(9.31, 12.66)
    const w = main ? rand(0.32, 0.77) : rand(0.042, 0.25)
    const z = -18.82 + rand(-0.31, 0.22) + 0.17 * (x - 11),
      reach = rand(2.15, 3.61)
    const h = 11.51 + rand(-0.33, 0.15) + 0.6 * (x - 11.64),
      seed = rand(1, 23),
      speed = rand(0.48, 0.684)
    const deflect = main ? rand(1.49, 2.39) : rand(0.93, 2.14)
    falls.add(
      grid(11, 48, (u, t) => {
        const a = seed + u * 6.1
        return [
          x +
            (u - 0.5) * w * (0.95 + 0.52 * t * t) -
            deflect * t +
            0.102 * t * sin(a) +
            0.13 * t * sin(t * 9 + seed),
          h * (1 - t * t) - 0.13 + 0.054 * sin(a * 2.4),
          z + reach * t + 0.19 * sin(a) * t + 0.048 * sin(a * 4 + t * 7),
          u,
          t,
          seed,
          w > 0.45 ? speed : speed * 0.91,
          w * 0.34,
        ]
      }),
    )
  }
  falls.flush(root)
  // Soft particles break up the point of impact and drift into the ravine.
  const mist = new T.BufferGeometry(),
    p = [],
    data = []
  for (let i = 0; i < 548; i++) {
    const wave = i < 350
    p.push(rand(7.4, 11.01), rand(0.05, 0.32), rand(-16.7, -14.74))
    data.push(
      rand(),
      wave ? rand(0.04, 0.47) : rand(0.55, 2.27),
      wave ? rand(1.1, 2.08) : rand(0.11, 0.34),
    )
  }
  mist.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  mist.setAttribute('seed', new T.Float32BufferAttribute(data, 3))
  const scale = { value: 1 }
  const haze = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time, night, scale, noiseTex },
    vertexShader: `
    uniform float time,scale;
    attribute vec3 seed;
    varying vec2 life;
    void main(){
      float t=fract(time*seed.z+seed.x);
      bool droplet=seed.z>1.;
      vec3 p=position;
      float drift=sin(seed.x*342.);
      p.x+=t*drift*(droplet?1.48:8.4);
      p.z+=t*(droplet?1.15:3.7);
      p.y+=droplet?2.53*t*(1.-t)*seed.x:t*seed.y;
      life=vec2(sin(3.14159*t)*(droplet?.76:.116),seed.x);
      vec4 q=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*q;
      gl_PointSize=clamp(scale*seed.y*(droplet?1.:1.+t*1.9)/(-q.z),1.,420.);
    }`,
    fragmentShader: `
    uniform float night,time;
    uniform sampler2D noiseTex;
    varying vec2 life;
    void main(){
      vec2 d=gl_PointCoord-.5;
      float mist=texture2D(noiseTex,d*.66+life.y+time*.012).g;
      float a=max(0.,1.-4.*dot(d,d));
      gl_FragColor=vec4(mix(vec3(.73,.84,.89),vec3(.22,.43,.61),night),life.x*a*a*mist*2.);
    }`,
  })
  const plume = new T.Points(mist, haze)
  plume.renderOrder = 2
  root.add(plume)
  return scale
}

export function pool(scene: T.Scene, root: T.Group, submerged: T.Group) {
  const scale = cascade(root)
  const swim = koi(submerged)
  // The bed and the swimmers share a depth buffer. Refraction samples this
  // layer only, so bright sky and bridge rails cannot bleed into the shallows.
  const riverbed = new T.Scene()
  riverbed.background = new T.Color(0.01, 0.22, 0.216)
  riverbed.add(submerged)
  submerged.position.z = root.position.z
  const below = new T.WebGLRenderTarget(1, 1, { depthTexture: new T.DepthTexture(1, 1) })
  const reflection = new T.WebGLRenderTarget(1, 1)
  const mirror = new T.PerspectiveCamera()
  const px = { value: new T.Vector2() },
    clip = { value: new T.Vector2() }
  const water = new T.ShaderMaterial({
    uniforms: {
      night,
      time,
      noiseTex,
      px,
      clip,
      reflection: { value: reflection.texture },
      below: { value: below.texture },
      bottomDepth: { value: below.depthTexture },
    },
    vertexShader,
    fragmentShader:
      common +
      `
    uniform vec2 px,clip;
    uniform sampler2D reflection,below,bottomDepth;
    float zview(float d){return clip.x*clip.y/(clip.y-d*(clip.y-clip.x));}
    void main(){
      vec3 V=normalize(cameraPosition-P);
      vec2 p=P.xz+vec2(0.,80.);
      vec2 uv=gl_FragCoord.xy*px;
      float dist=length(cameraPosition-P);
      vec2 delta=p-vec2(9.46,-15.76);
      float r=length(delta);
      vec2 chop=texture2D(noiseTex,p*.106+vec2(.007,.021)*time).gb-.5;
      vec3 waves=texture2D(noiseTex,p*vec2(.122,.34)+chop*.09-time*vec2(.012,.032)).rgb-.5;
      float rings=r*19.2-5.1*time+chop.y*3.7;
      // Capillary ripples ride on longer wave trains spreading from the plunge.
      float wide=sin(8.1*p.y+2.14*p.x+2.52*time+chop.y*3.2);
      float fine=sin(-5.3*p.x+31.*p.y+5.91*time+waves.y*4.);
      vec2 slope=waves.rg*.094+chop*.061;
      slope+=normalize(delta+.0001)*cos(rings)*(.009+.034*exp(-r*.27));
      slope+=vec2(-.002,.013)*wide+vec2(.003,.011)*fine;
      slope*=.61+.55*smoothstep(1.,8.,dist);
      vec3 N=normalize(vec3(slope.x,1.,slope.y));
      float viewCos=saturate1(dot(V,N));
      float fresnel=.028+.92*pow(1.-viewCos,4.5);
      float eye=zview(gl_FragCoord.z);
      float thickness=clamp(zview(texture2D(bottomDepth,uv).r)-eye,.0,6.);
      vec2 offset=slope*vec2(.096,.082)*clamp(thickness,.14,.84);
      vec2 refraction=clamp(uv+offset,.001,.999);
      float path=clamp(zview(texture2D(bottomDepth,refraction).r)-eye,.01,6.);
      vec3 gravel=texture2D(below,refraction).rgb;
      float edge=1.-smoothstep(.0,.125,thickness);
      gravel*=1.-edge*.113;
      float distanceFog=smoothstep(2.,8.2,dist);
      vec3 transmit=exp(-vec3(.41,.201,.251)*path)*(1.-distanceFog*.69);
      vec3 deep=light(mix(vec3(.028,.463,.406),vec3(.012,.168,.209),smoothstep(3.,14.,dist)));
      vec3 bed=gravel*transmit+deep*(1.-transmit);
      // Reflect the opposite camera in the wave normal. Flatten the distortion
      // toward the horizon and retain broken vertical highlights.
      vec2 warp=slope*vec2(.57,1.63)*(.38+.62*smoothstep(0.,.55,V.y));
      vec2 q=clamp(vec2(uv.x,1.-uv.y)+warp,.001,.999);
      vec3 refl=texture2D(reflection,q).rgb;
      float mirror=.056+fresnel*.91+.16*smoothstep(3.3,8.,dist);
      vec3 color=mix(bed,refl,clamp(mirror,.0,.965));
      // Light from the whitewater spreads along the specular direction. The
      // size of the source controls the width and a wave's tilt breaks the line.
      vec3 ray=reflect(-V,N);
      float k=max(0.,(-95.64-P.z)/min(-.001,ray.z));
      vec2 atFall=P.xy+k*ray.xy;
      float shine=exp(-.56*pow(abs(atFall.x-9.6-.154*atFall.y),2.))*
          smoothstep(.2,1.15,atFall.y)*(1.-smoothstep(9.,12.,atFall.y));
      color+=light(vec3(.56,.644,.693))*shine*smoothstep(2.1,7.41,dist)*(.25+waves.b+.51*smoothstep(.012,.037,slope.y));
      color+=light(vec3(.052,.099,.066))*smoothstep(.17,.6,viewCos)*smoothstep(1.,4.,dist);
      float glare=pow(max(0.,dot(reflect(-V,N),normalize(vec3(.52,.162,-.84)))),150.);
      float sparkle=smoothstep(.031,.067,slope.y+waves.b*.054);
      color+=light(vec3(.946,.986,1.))*(glare*(.049+.75*sparkle)+.092*sparkle);
      vec2 n=texture2D(noiseTex,p*.51+chop*.39+vec2(-time*.09,time*.04)).rg;
      float distanceToFoam=length(delta*vec2(.56,1.));
      float froth=1.-smoothstep(.44,2.44,distanceToFoam+.74*wide*.29+.73*chop.y+.89*n.g);
      float bubbles=smoothstep(.54,.68,n.r+.23*cos(rings)*n.g)*exp(-.29*distanceToFoam);
      color=mix(color,light(vec3(.87,.937,.984)),saturate1(froth*(.54+.83*n.g)+bubbles));
      // Thin rings where surviving pilings meet the water.
      for(int i=0;i<3;i++){
        vec2 post=i==0?vec2(-1.97,-6.1):i==1?vec2(-.86,-8.02):vec2(.041,-8.51);
        float d=length(p-post);
        color+=light(vec3(.18,.23,.21))*smoothstep(.69,.99,cos(49.*d-4.1*time+2.*chop.x))*exp(-3.9*d);
      }
      gl_FragColor=vec4(color,1.);
    }`,
  })
  const surface = new T.Mesh(new T.PlaneGeometry(60, 64).rotateX(-pi / 2), water)
  surface.position.z = -10
  root.add(surface)
  return (renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) => {
    const { width, height } = renderer.domElement
    px.value.set(1 / width, 1 / height)
    clip.value.set(camera.near, camera.far)
    scale.value = height
    swim(time.value + 27.5)
    below.setSize(width, height)
    renderer.setRenderTarget(below)
    renderer.render(riverbed, camera)
    mirror.copy(camera)
    mirror.position.y = -camera.position.y
    mirror.rotation.x = -camera.rotation.x
    reflection.setSize(Math.ceil(width * 0.66), Math.ceil(height * 0.66))
    surface.visible = false
    renderer.setRenderTarget(reflection)
    renderer.render(scene, mirror)
    renderer.setRenderTarget(null)
    surface.visible = true
  }
}
