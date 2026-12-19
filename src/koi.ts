import * as T from 'three'
import { Batch, grid } from './forest'
import { night, time, noiseTex } from './light'
import { cos, sin, pi, tau } from './land'

// Cross sections from the lips to the caudal peduncle, in metres.
// Distance, half depth, half width and height of the lateral line.
const profile = [
  [0, 0.009, 0.012, -0.021],
  [0.025, 0.022, 0.027, -0.016],
  [0.092, 0.042, 0.046, -0.006],
  [0.179, 0.057, 0.059, 0.001],
  [0.248, 0.067, 0.065, 0.003],
  [0.35, 0.075, 0.066, 0.004],
  [0.48, 0.069, 0.058, 0.002],
  [0.65, 0.053, 0.043, -0.001],
  [0.79, 0.033, 0.026, -0.002],
  [0.925, 0.018, 0.013, 0],
  [0.98, 0.021, 0.012, 0],
  [1, 0.003, 0.004, 0],
]
function section(t: number) {
  const i = Math.max(
    1,
    profile.findIndex(([u]) => u >= t),
  )
  const a = profile[i - 1],
    b = profile[i],
    f = (t - a[0]) / (b[0] - a[0])
  return [1, 2, 3].map((k) => a[k] + (b[k] - a[k]) * f)
}
const xAt = (u: number) => 0.306 - 0.602 * u
const vertexShader = `
 attribute vec3 color;
 uniform float time,phase,frequency;
 varying vec3 N,P,C,local;
 varying vec2 U;
 void main(){
   U=uv; C=color; local=position;
   float u=clamp((.306-position.x)/.602,0.,1.35);
   float beat=phase+frequency*time+.38*sin(2.1*time+phase)-u*5.2;
   float sweep=.054*u*u;
   vec3 p=position;
   p.z+=sweep*sin(beat);
   float slope=(.108*u*sin(beat)-sweep*5.2*cos(beat))/.602;
   p.x+=position.z*slope+.018*u*u*u;
   if(C.g>.5)p.y+=.018*U.x*sin(beat+position.z*6.);
   vec3 n=normal;
   n.x+=slope*n.z;
   N=normalize(mat3(modelMatrix)*n);
   P=(modelMatrix*vec4(p,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 }
`
const fragmentShader = `
 uniform sampler2D noiseTex;
 uniform float night,time,phase;
 varying vec3 N,P,C,local;
 varying vec2 U;
 void main(){
   vec3 V=normalize(cameraPosition-P);
   vec3 n=normalize(N);
   if(dot(V,n)<0.) n=-n;
   float u=U.x;
   float a=U.y*6.2831853;
   float alpha=1.;
   vec3 col;
   if(C.r<.5){
     vec2 p=vec2(u,.103*sin(a))+.011*vec2(sin(11.*a+8.*u),sin(33.*u+phase));
     vec3 pigment=textureLod(noiseTex,p*.224+phase,3.7).rgb;
     float marking=pigment.x+.107*cos(18.*u+phase+1.1*sin(a))+.045*sin(34.*u-2.*sin(a));
     float red=smoothstep(.463,.516,marking+C.b)*(1.-smoothstep(.52,.9,-cos(a)));
     float sumi=smoothstep(.573,.61,pigment.g+.055*sin(u*30.))*step(.47,fract(phase));
     vec3 white=vec3(.937,.891,.731);
     col=mix(white,vec3(1.,.264,.025)+vec3(.04,.106,.044)*pigment.b,red);
     col=mix(col,vec3(.107,.114,.098),sumi);
     // Staggered overlapping scales end at the gill plate.
     vec2 rows=vec2(u*38.,U.y*24.);
     rows.x+=.5*mod(floor(rows.y),2.);
     vec2 sc=fract(rows)-.5;
     float under=smoothstep(.235,.31,u)*(1.-smoothstep(.82,.98,u));
     float edge=sc.x+.78*sc.y*sc.y;
     float band=smoothstep(.24,.44,edge)-smoothstep(.39,.59,edge);
     float detail=1.-smoothstep(.4,1.,fwidth(u)*38.);
     col*=1.+under*detail*(.094*sc.x-.164*band);
     col+=under*detail*.138*exp(-16.*dot(sc+vec2(.14,.13),sc+vec2(.14,.13)));
     float gill=u-.215-.035*sin(a)*sin(a);
     col*=1.-.34*(1.-smoothstep(.0,.01,abs(gill)))*smoothstep(.22,.81,abs(sin(a)));
     col*=.86+.14*smoothstep(.0,.048,u);
     if(u<.036 && local.y<-.016) col=vec3(.705,.31,.194);
   }else if(C.r<1.5){
     float spine=pow(abs(cos(U.y*32.+2.3*sin(U.y*3.))),8.);
     col=mix(vec3(.927,.508,.23),vec3(.995,.954,.806),.35+.65*u);
     col+=.125*spine;
     alpha=(.961-.31*u+.27*spine)*(1.-.5*smoothstep(.89,1.,u));
   }else{
     float radius=length(U-.5);
     col=mix(vec3(.052,.053,.042),vec3(.88,.627,.192),smoothstep(.215,.27,radius));
     col*=1.-.82*smoothstep(.32,.45,radius);
     col+=vec3(.92,.99,.99)*(1.-smoothstep(.01,.105,length(U-vec2(.39,.39))));
   }
   float key=max(0.,dot(n,normalize(vec3(.53,.82,-.26))));
   float spec=pow(max(0.,dot(n,normalize(V+vec3(.53,.82,-.26)))),23.);
   vec2 st=P.xz*vec2(.125,.163);
   vec2 rays=texture2D(noiseTex,st+time*.016).rg+texture2D(noiseTex,st.yx-time*.019).gb;
   float caustic=1.-smoothstep(.0,.062,abs(rays.r-.967));
   col*=.53+.21*n.y+.29*key+.066*rays.g+.142*caustic;
   col+=.14*spec;
   gl_FragColor=vec4(col*mix(vec3(1.),vec3(.27,.42,.64),night),alpha);
 }
`
export function koi(group: T.Group) {
  const fish: ((t: number) => void)[] = []
  // Routes follow elongated arcs at different depths. Heading comes from the
  // derivative of each route so the tail always trails the nose during turns.
  for (const [x, z, size, rate, phase, y, coat] of [
    [0.01, -1.26, 0.94, 0.125, 1.17, 0.252, 0.043],
    [0.84, -0.91, 0.79, 0.119, 3.48, 0.297, -0.012],
    [1.61, -2.26, 0.71, -0.137, 8.22, 0.314, 0.02],
    [0.46, -3.82, 0.86, -0.125, 5.73, 0.3, -0.028],
    [1.42, -3.49, 0.72, 0.106, 7.18, 0.228, 0.064],
    [0.29, -4.421, 0.81, 0.084, 6.61, 0.253, 0.035],
    [2.61, -5.38, 0.76, -0.073, 3.09, 0.279, 0.031],
  ]) {
    const f = new T.Group()
    const uniforms = {
      noiseTex,
      time,
      night,
      phase: { value: phase },
      frequency: { value: 5.13 + 0.41 * phase },
    }
    const mat = { side: T.DoubleSide, uniforms, vertexShader, fragmentShader }
    const body = new Batch(new T.ShaderMaterial(mat), false)
    const fin = new Batch(
      new T.ShaderMaterial({ ...mat, transparent: true, depthWrite: false, forceSinglePass: true }),
      false,
    )
    body.add(
      grid(62, 32, (u, w) => {
        const [h, r, y] = section(u),
          a = tau * w
        return [xAt(u), y + h * cos(a), r * sin(a), u, w, 0, 0, coat]
      }),
    )
    for (const side of [-1, 1]) {
      // Raised eye sockets follow the sides of the forehead.
      body.add(
        grid(12, 9, (u, w) => {
          const x = (u - 0.5) * 2,
            b = (w - 0.5) * 2,
            r = Math.hypot(x, b)
          const t = 0.136 + x * 0.021
          const [h, d, y] = section(t),
            a = 1.025 + 0.244 * b
          const lift = 0.0048 * Math.max(0.0, 1 - r * r)
          return [xAt(t), y + (h + lift) * cos(a), side * (d + lift) * sin(a), u, w, 2, 0, 0]
        }),
      )
      // Pectoral and pelvic fins with radiating translucent rays.
      for (const [at, width, l] of [
        [0.231, 0.091, 0.118],
        [0.585, 0.053, 0.067],
      ]) {
        fin.add(
          grid(12, 21, (u, w) => {
            const k = u * (0.75 + 0.3 * sin(w * pi))
            return [
              xAt(at) - k * l * (0.22 + 0.89 * w),
              -0.021 - 0.019 * k + 0.017 * sin(pi * k),
              side * ((at > 0.5 ? 0.024 : 0.041) + k * width * (1 - 0.53 * w)),
              u,
              w,
              1,
              1,
              0,
            ]
          }),
        )
      }
      // Fine barbels at the corners of the mouth.
      body.add(
        grid(6, 4, (u, w) => [
          0.294 - u * 0.022,
          -0.025 - 0.019 * u + 0.0013 * cos(w * tau),
          side * (0.015 + 0.013 * u + 0.0013 * sin(w * tau)),
          u,
          w,
          1,
          0,
          0,
        ]),
      )
    }
    fin.add(
      grid(18, 32, (u, w) => {
        const s = w * 2 - 1,
          tip = 0.117 + 0.077 * Math.pow(Math.abs(s), 1.31)
        return [
          xAt(0.924) - u * tip,
          0.018 * s + u * s * (0.088 + 0.006 * sin(w * 38)),
          0.054 * u * s + 0.022 * u * sin(w * 3),
          u,
          w,
          1,
          0,
          0,
        ]
      }),
    )
    fin.add(
      grid(14, 22, (u, w) => {
        const t = 0.29 + 0.493 * w,
          [h, , y] = section(t)
        return [
          xAt(t) - u * 0.04,
          y + h - 0.011 + u * (0.017 + 0.062 * Math.pow(1 - w, 0.66) * sin(pi * w) ** 0.43),
          0.004 * u * sin(w * 11),
          u,
          w,
          1,
          0,
          0,
        ]
      }),
    )
    body.flush(f)
    fin.flush(f)
    f.scale.setScalar(size)
    group.add(f)
    const shadow = new T.Mesh(
      new T.PlaneGeometry(1.03, 0.42).rotateX(-pi * 0.5),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 U;void main(){U=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 U;void main(){gl_FragColor=vec4(.012,.078,.057,.39*exp(-15.*dot(U-.5,U-.5)));}`,
      }),
    )
    shadow.scale.setScalar(size)
    group.add(shadow)
    fish.push((t) => {
      const a = (t - 22.8) * rate + 0.14 * sin(phase)
      const dz = 0.47 * cos(phase),
        dx = 1.77 + 0.23 * sin(phase)
      f.position.set(
        x + dx * sin(a),
        -y - 0.026 * sin(t * 0.92 + phase),
        z + dz * sin(a) + 0.36 * (cos(a) - 1),
      )
      f.rotation.y =
        Math.atan2(-rate * (dz * cos(a) - 0.36 * sin(a)), rate * dx * cos(a)) +
        0.043 * sin(5.13 * t + phase)
      f.rotation.x = 0.094 + 0.17 * sin(1.7 * t + phase)
      f.rotation.z = 0.041 * cos(t * 0.92 + phase)
      shadow.position.copy(f.position)
      shadow.position.x -= 0.112
      shadow.position.y = -0.394 - 0.037 * Math.max(0, -f.position.z - 1)
      shadow.rotation.y = f.rotation.y
    })
  }
  return (t: number) => fish.forEach((update) => update(t))
}
