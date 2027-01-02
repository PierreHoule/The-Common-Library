// The blind windows of the observatory: in each a nebula painted in enamel. By day one sees the colours; at night they are as dark as the
// sky behind them.

/** Clouds (second) and the dark lanes before them (third), as a tile that repeats. */
export const NEBULA = { nebula: /* glsl */ `vec3 recipe(vec2 p){ vec2 a = vec2(fbm(p*3., vec2(3.)), fbm(p*3.+5., vec2(3.))), b = vec2(fbm(p*5.+a*2.4, vec2(5.)), fbm(p*5.+a*2.4+2., vec2(5.)));
  float gas = fbm(p*4.+b*2.6, vec2(4.)), lane = 1.-abs(2.*fbm(p*4.+b*1.7+1., vec2(4.))-.96)*3.2; return vec3(0., clamp((gas-.22)*1.75,0.,1.), clamp(lane,0.,1.)); }` };

/** What is painted in a window, as `c`. Every window has its own piece of the tile, its own middle, and one of four sets of colours. Needs `specks` from starshade.ts. */
export const PAINTED = /* glsl */ ` vec2 size = max(vD.zw,vec2(.2)), e = (vU-.5)*2., q = (vU-.5)*size/sqrt(size.x*size.y); float id = vD.x, turn = hash(vec2(id,9.))*6.2832; vec2 away_ = vec2(hash(vec2(id,1.)),hash(vec2(id,5.)))*7.; mat2 M = mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
  vec2 mid = (vec2(hash(vec2(id,2.)),hash(vec2(id,3.)))-.5)*.5; vec4 wide = texture(uTex, M*q*.34+away_), fine = texture(uTex, M*q*.85+away_.yx+.37); vec2 d = e-mid; float lump = exp(-dot(d,d)*.9), gas = clamp(((wide.z*.66+fine.z*.44)-.30)*1.25*(.25+1.0*lump), 0., 1.), lane = smoothstep(.45,.95,wide.w*.7+fine.w*.35)*smoothstep(.05,.3,gas);
  int set_ = int(mod(id,4.)); vec3 core = set_ == 0 ? vec3(1.,.80,.66) : set_ == 1 ? vec3(1.,.84,.52) : set_ == 2 ? vec3(.92,.82,1.) : vec3(.80,.92,1.), body = set_ == 0 ? vec3(.66,.15,.19) : set_ == 1 ? vec3(.58,.27,.075) : set_ == 2 ? vec3(.38,.15,.50) : vec3(.13,.31,.60), rim = set_ == 0 ? vec3(.10,.11,.33) : set_ == 1 ? vec3(.035,.22,.27) : set_ == 2 ? vec3(.05,.13,.36) : vec3(.10,.07,.26);
  vec3 c = mix(vec3(.006,.009,.024), rim, smoothstep(.02,.30,gas)); c = mix(c, body, smoothstep(.20,.50,gas)); c = mix(c, core, smoothstep(.46,.86,gas)*.8); c *= 1.-.72*lane; vec2 m_ = (vU-.5)*size+id*3.7; c = mix(c, vec3(1.,.95,.86), max(specks(m_*17.,.30), specks(m_*6.+9.,.16)));`;
