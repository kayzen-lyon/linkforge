/**
 * Nuanceurs WebGL 2 du prisme. La pièce est calculée une fois, par petites passes qui s'ajoutent (ombres et rebonds doux) ;
 * à chaque image, on ajoute les rayons et les projections, puis on suit la lumière à l'intérieur du cristal.
 */
const TETE = `#version 300 es
precision highp float;
precision highp int;
const float MUR = -3.2, SOL = 0., HAUT_SOCLE = 2.;
const vec3 COEUR = vec3(0., 3.3, 0.);
const vec2 PAGE = vec2(.86, .645);
uniform vec3 uOeil, uPlaque;
uniform mat3 uAxes;
uniform vec2 uDemi;
uniform float uNuit, uJambage;
vec3 regard(vec2 u) { return normalize(uAxes * vec3((u * 2. - 1.) * uDemi, 1.)); }
vec2 ecran(vec3 p) {
  vec3 q = (p - uOeil) * uAxes;
  return q.xy / q.z / uDemi * .5 + .5;
}
/** Repère de la plaque : elle fait face au prisme. */
mat3 repere() {
  vec3 n = normalize(COEUR + vec3(0., .1, 0.) - uPlaque), x = normalize(cross(n, vec3(0., 1., 0.)));
  return mat3(x, cross(x, n), n);
}
float boite(vec3 r, vec3 c, vec3 u, vec2 t, float flou) {
  float d = dot(r, c);
  if (d < .02) return 0.;
  vec2 p = abs(vec2(dot(r, u), dot(r, cross(c, u))) / d) - t;
  vec2 k = smoothstep(flou, -flou, p);
  return k.x * k.y;
}
/** Ce qui se trouve derrière le visiteur : une grande fenêtre à gauche, une fente de lumière à droite, un plafond. */
vec3 studio(vec3 r, float flou) {
  vec3 c = mix(vec3(.20, .25, .33), vec3(.030, .045, .075), uNuit) * (.65 + .6 * smoothstep(-.6, .9, r.y));
  float f = .02 + flou;
  c += vec3(1., .97, .91) * mix(4.6, 2.4, uNuit) * boite(r, normalize(vec3(-.70, .42, .58)), normalize(vec3(.64, 0., .77)), vec2(.30, .52), f);
  c += vec3(.80, .90, 1.) * mix(2.2, 1.5, uNuit) * boite(r, normalize(vec3(.90, .16, .42)), normalize(vec3(-.42, 0., .9)), vec2(.08, .9), f);
  c += vec3(1., .98, .95) * mix(1.6, .7, uNuit) * boite(r, normalize(vec3(.1, .97, .22)), vec3(1., 0., 0.), vec2(.9, .22), f);
  return c;
}
`;

const PLEIN = `#version 300 es
out vec2 vU;
void main() {
  vU = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
  gl_Position = vec4(vU * 2. - 1., 0., 1.);
}`;

/** La pièce : mur peint, sol de pierre, socle cannelé, bague et porte-plaque en laiton. */
const PIECE = `${TETE}
in vec2 vU;
uniform vec2 uTaille;
uniform float uPasse;
uniform vec4 uFoyer;
layout(location = 0) out vec4 sortie;
layout(location = 1) out vec4 echo;
/** Tirages répartis : chaque grandeur avance de son propre pas d'une passe à l'autre, à partir d'un départ propre au point. */
const float PAS[8] = float[8](.7548777, .5698403, .4142136, .7320508, .2360680, .6457513, .3166248, .6055513);
int rang = 0;
float hasard() {
  vec2 q = gl_FragCoord.xy + float(rang) * vec2(47.31, 17.83);
  float depart = fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453);
  return fract(depart + uPasse * PAS[rang++ & 7]);
}
float rond(vec2 p, vec2 t, float r) { vec2 d = abs(p) - t + r; return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - r; }
mat3 REP;
/** Distance au socle et aux laitons ; y : matière (1 pierre, 2 laiton). */
vec2 forme(vec3 p) {
  float r = length(p.xz), a = atan(p.z, p.x);
  float socle = rond(vec2(r, p.y - .13), vec2(1.42, .13), .04);
  socle = min(socle, rond(vec2(r, p.y - .33), vec2(1.27, .09), .07));
  float creux = (fract(a * 22. / 6.2831853) * 2. - 1.) / .86;
  float cannelure = .075 * sqrt(max(1. - creux * creux, 0.)) * smoothstep(.46, .62, p.y) * smoothstep(1.62, 1.46, p.y);
  socle = min(socle, (abs(p.y - 1.) < .72 ? r - 1.13 + cannelure : max(r - 1.13, abs(p.y - 1.) - .72)) * .6);
  socle = min(socle, rond(vec2(r, p.y - 1.80), vec2(1.27, .13), .05));
  float laiton = rond(vec2(r, p.y - 1.955), vec2(1.09, .035), .015);
  laiton = min(laiton, length(vec2(r - 1.0, p.y - 2.0)) - .045);
  vec3 q = (p - uPlaque) * REP;
  vec3 b = abs(q) - vec3(PAGE + .075, .055);
  float cadre = length(max(b, 0.)) + min(max(b.x, max(b.y, b.z)), 0.) - .015;
  vec2 t = abs(q.xy) - PAGE;
  cadre = max(cadre, -(length(max(t, 0.)) + min(max(t.x, t.y), 0.)));
  laiton = min(laiton, cadre);
  vec3 g = p - uPlaque - REP[1] * -(PAGE.y + .09);
  laiton = min(laiton, max(length(g.xz) - .05, g.y));
  laiton = min(laiton, rond(vec2(length(g.xz), g.y + .16), vec2(.105, .06), .03));
  return socle < laiton ? vec2(socle, 1.) : vec2(laiton, 2.);
}
/** Le même décor en volumes simples, pour les ombres et les rebonds. Renvoie la part de lumière qui passe. */
float passage(vec3 o, vec3 d, float fin) {
  // Cylindres droits : socle, chapiteau, prisme (il laisse passer une part de la lumière), tige
  float clair = 1.;
  for (int i = 0; i < 5; i++) {
    vec4 c = i == 0 ? vec4(0., 0., 1.13, 0.) : i == 1 ? vec4(0., 0., 1.27, 1.67) : i == 2 ? vec4(0., 0., .86, 2.) : i == 3 ? vec4(0., 0., 1.42, 0.) : vec4(uPlaque.x, uPlaque.z, .05, -9.);
    float haut = i == 0 ? 1.8 : i == 1 ? 1.99 : i == 2 ? 4.6 : i == 3 ? .3 : uPlaque.y - .7;
    vec2 e = o.xz - c.xy;
    float A = dot(d.xz, d.xz), B = dot(e, d.xz), C = dot(e, e) - c.z * c.z, D = B * B - A * C;
    if (D < 0.) continue;
    D = sqrt(D);
    float t0 = (-B - D) / A, t1 = (-B + D) / A;
    float y0 = (c.w - o.y) / d.y, y1 = (haut - o.y) / d.y;
    t0 = max(t0, min(y0, y1));
    t1 = min(t1, max(y0, y1));
    if (t1 > max(t0, .004) && t0 < fin) { if (i != 2) return 0.; clair *= .5; }
  }
  vec3 a = (o - uPlaque) * REP, b = d * REP;
  float t = -a.z / b.z;
  if (t > .01 && t < fin) {
    vec2 q = abs(a.xy + b.xy * t);
    if (all(lessThan(q, PAGE + .075))) clair *= all(lessThan(q, PAGE)) ? .8 : 0.;
  }
  return clair;
}
vec3 mur(vec3 p) {
  float grain = fract(sin(dot(floor(p.xy * 90.), vec2(12.9898, 78.233))) * 43758.5453);
  return mix(vec3(.0115, .030, .074), vec3(.0065, .0155, .036), uNuit) * (.97 + .06 * grain);
}
vec3 pierre(vec3 p) { return vec3(.80, .765, .70) * (.95 + .05 * sin(p.y * 17. + sin(p.x * 3.) * 1.5 + sin(p.y * 61.) * .6)); }
vec3 dalle(vec3 p) { return mix(vec3(.50, .49, .47), vec3(.26, .28, .32), uNuit); }
vec3 blanc() { return mix(vec3(.88), vec3(.045, .075, .125), uNuit); }
/** Lumière reçue en moyenne, pour les rebonds et les reflets. */
vec3 loin(vec3 o, vec3 d, float flou) {
  float t = 1e9;
  vec3 c = studio(d, flou);
  if (d.z < 0.) { t = (MUR - o.z) / d.z; vec3 p = o + d * t; c = mur(p) * mix(1.5, .8, uNuit) * (.7 + .5 * smoothstep(9., 0., length(p.xy - vec2(-2., 6.)))); }
  if (d.y < 0. && (SOL - o.y) / d.y < t) { t = (SOL - o.y) / d.y; c = dalle(o + d * t) * mix(1.1, .35, uNuit); }
  if (d.x < 0. && (uJambage - o.x) / d.x < t) { t = (uJambage - o.x) / d.x; c = blanc() * mix(1., .5, uNuit); }
  if (passage(o, d, t) < .1) c = vec3(.55, .50, .43) * mix(.7, .2, uNuit);
  return c;
}
vec3 cosinus(vec3 n) {
  float a = hasard() * 6.2832, z = hasard() * 2. - 1.;
  return normalize(n + vec3(sqrt(1. - z * z) * vec2(cos(a), sin(a)), z) * .999);
}
void main() {
  REP = repere();
  vec3 o = uOeil, d = regard((gl_FragCoord.xy + vec2(hasard(), hasard()) - .5) / uTaille);
  // Premier objet rencontré : plans d'abord, puis marche vers le socle et les laitons
  float t = (MUR - o.z) / d.z, sorte = 0.;
  vec3 n = vec3(0., 0., 1.);
  if (d.y < 0. && (SOL - o.y) / d.y < t) { t = (SOL - o.y) / d.y; n = vec3(0., 1., 0.); sorte = 3.; }
  if (d.x < 0. && (uJambage - o.x) / d.x < t) { t = (uJambage - o.x) / d.x; n = vec3(1., 0., 0.); sorte = 4.; }
  // Inutile de marcher là où le regard passe loin du socle et de la plaque
  vec2 k = normalize(d.xz), a = o.xz, b = o.xz - uPlaque.xz;
  bool pres = abs(a.x * k.y - a.y * k.x) < 1.5 || abs(b.x * k.y - b.y * k.x) < 1.1;
  float s = 6.;
  for (int i = 0; i < 90 && s < t && pres; i++) {
    vec2 f = forme(o + d * s);
    if (f.x < .0012) {
      vec3 p = o + d * s;
      const vec2 e = vec2(.0025, 0.);
      n = normalize(vec3(forme(p + e.xyy).x, forme(p + e.yxy).x, forme(p + e.yyx).x) - f.x);
      t = s;
      sorte = f.y;
      break;
    }
    s += f.x;
  }
  vec3 p = o + d * t + n * .004;
  // Fond des cannelures : les ombres sont cherchées depuis le bord du fût
  float r0 = length(p.xz), creux = 1.;
  if (sorte == 1. && p.y > .4 && p.y < 1.68 && r0 < 1.14) { creux = 1. - (1.13 - r0) * 5.; p.xz *= 1.14 / r0; }
  vec3 base = sorte == 0. ? mur(p) : sorte == 1. ? pierre(p) : sorte == 2. ? vec3(.84, .53, .20) : sorte == 3. ? dalle(p) : blanc();
  // Jour de la fenêtre, à gauche derrière le visiteur
  vec3 soleil = vec3(-9., 11.5, 10.) + vec3(hasard() - .5, hasard() - .5, 0.) * 4.2, l = soleil - p;
  float dl = length(l);
  l /= dl;
  float jour = max(dot(n, l), 0.);
  if (jour > 0.) jour *= passage(p, l, dl);
  jour *= mix(1., .45 + .75 * smoothstep(8.5, 0., length(p.xy - vec2(-1.6, 6.4))), sorte == 0. ? 1. : 0.);
  vec3 cle = mix(vec3(2.5, 2.38, 2.18), vec3(.78, .84, .98), uNuit);
  vec3 h = cosinus(n);
  vec3 recu = cle * jour + loin(p, h, .7) * mix(1.15, 1., uNuit);
  // Le prisme allumé et le mur éclairé renvoient un peu de leur lumière sur la pièce
  vec3 f = vec3(uFoyer.x + (hasard() - .5) * uFoyer.z, uFoyer.y + (hasard() - .5) * uFoyer.z * .75, MUR + .02) - p;
  float df = length(f), e = max(dot(n, f / df), 0.) * max(-f.z / df, 0.) * uFoyer.z * uFoyer.z * .24 / (df * df);
  if (e > 0.) e *= passage(p, f / df, df - .05);
  vec3 g = COEUR + (vec3(hasard(), hasard(), hasard()) - .5) * vec3(.7, 2., .7) - p;
  float dg = length(g);
  e += max(dot(n, g / dg), 0.) * .16 / (dg * dg + .2) * (sorte == 0. ? .5 : 1.);
  vec3 r = reflect(d, n), couleur;
  float nv = max(-dot(n, d), 0.), f5 = pow(1. - nv, 5.);
  if (sorte == 2.) {
    vec3 rr = normalize(r + (vec3(hasard(), hasard(), hasard()) - .5) * .09);
    couleur = base * loin(p, rr, .06) * mix(.82, 1.1, uNuit) + base * cle * jour * .10;
    echo = vec4(base * e * 1.4, 0.);
  } else {
    float poli = sorte == 3. ? .06 + .5 * f5 : sorte == 1. ? .035 + .3 * f5 : sorte == 0. ? .02 + .10 * f5 : 0.;
    float grain = sorte == 3. ? .10 : .35;
    couleur = base * recu * .5 * creux;
    if (poli > 0.) couleur += poli * loin(p, normalize(r + (vec3(hasard(), hasard(), hasard()) - .5) * grain), .25);
    echo = vec4(base * e, 0.);
  }
  // Alpha : 1 là où un objet passe devant les rayons et les projections
  sortie = vec4(min(couleur, 12.), sorte == 1. || sorte == 2. ? 1. : 0.);
}`;

/** À chaque image : la pièce, plus les projections sur le mur et les cinq rayons. */
const IMAGE = `${TETE}
in vec2 vU;
uniform sampler2D uPiece, uEcho, uPlanche;
uniform float uPasses, uEclat, uRayons;
uniform vec4 uCible[5];   // x, y, demi-largeur, force
uniform vec2 uNettete[5]; // part du résultat lisible, flou
uniform vec3 uTeinte[5];
out vec4 sortie;
/** Part du mur couverte par une image. */
float dans = 0.;
vec3 projete(int i, vec2 p, float flou) {
  // L'image vient du prisme : elle s'évase légèrement en montant sur le mur.
  vec4 c = uCible[i];
  vec3 o = vec3(COEUR.xy, 9.), f = normalize(vec3(c.xy, MUR) - o), x = normalize(cross(f, vec3(0., 1., 0.)));
  vec3 v = vec3(p, MUR) - o;
  float k = length(vec3(c.xy, MUR) - o) / dot(v, f) / c.z;
  vec2 u = vec2(dot(v, x), dot(v, cross(x, f)) / .75) * k;
  float m = max(abs(u.x), abs(u.y));
  if (m > 2.2) return vec3(0.);
  float doux = .012 + flou * .12;
  // Bord : chaque couleur s'écarte un peu, comme à la sortie d'un vrai prisme.
  vec3 bord = smoothstep(vec3(doux), vec3(-doux), vec3(m) - vec3(.996, 1., 1.004));
  vec3 lueur = uTeinte[i] * .02 * exp(-2.4 * max(m - .9, 0.));
  vec3 image = vec3(0.);
  if (bord.b > 0.) {
    // Le badge laisse place au contenu en passant par la feuille vierge : jamais deux images superposées
    vec3 vierge = textureLod(uPlanche, (vec2(float(i), 1.) + .04) / vec2(6., 2.), 3.).rgb;
    float plein = smoothstep(.55, 1., uNettete[i].x), badge = 1. - smoothstep(0., .45, uNettete[i].x);
    for (int k = 0; k < 3; k++) {
      vec2 w = clamp(u * (1. + float(k - 1) * -.003), -.992, .992) * vec2(.5, -.5) + .5;
      vec2 a = (vec2(float(i), 0.) + w) / vec2(6., 2.), b = (vec2(float(i), 1.) + w) / vec2(6., 2.);
      image[k] = vierge[k] * (1. - plein - badge) + textureLod(uPlanche, a, flou * 5.)[k] * plein + textureLod(uPlanche, b, flou * 5.)[k] * badge;
    }
    image = image * image * (image * .305 + .695) * (1.06 - .16 * dot(u, u) * .5);
    image *= mix(vec3(1.), uTeinte[i], .45);
  }
  dans = max(dans, bord.g);
  return image * bord + lueur;
}
/** Lumière d'un faisceau traversé par le regard : il s'évase de « a » vers « b ». */
float faisceau(vec3 d, vec3 a, vec3 b, vec2 ra, vec2 rb, out float s) {
  vec3 ab = b - a, w = uOeil - a;
  float B = dot(d, ab), C = dot(ab, ab), D = dot(d, w), E = dot(ab, w);
  s = clamp((E - B * D) / (C - B * B), 0., 1.);
  float t = max(dot(a + ab * s - uOeil, d), 0.);
  vec3 e = uOeil + d * t - a - ab * s;
  vec2 r = mix(ra, rb, s);
  float q = length(e.xy / r) + abs(e.z) / r.x * .4;
  return max(1. - q * q, 0.) / (.35 + r.y * 2.2);
}
void main() {
  vec4 f = texture(uPiece, vU) / uPasses;
  vec3 g = texture(uEcho, vU).rgb / uPasses;
  vec3 d = regard(vU), c = f.rgb + g * (uEclat * vec3(1.0, .95, .86) * 1.5);
  float libre = 1. - f.a;
  if (libre > .003 && uRayons > .001) {
    vec3 plus = vec3(0.);
    float t = (MUR - uOeil.z) / d.z;
    vec3 p = uOeil + d * t;
    dans *= step(0., p.y);
    if (p.x < uJambage) plus *= 0.;
    else if (p.y > 0.) {
      for (int i = 0; i < 5; i++) if (uCible[i].w > .002) plus += projete(i, p.xy, uNettete[i].y) * uCible[i].w;
    } else {
      // Sol poli : le mur s'y reflète, très adouci
      p = uOeil - d * uOeil.y / d.y;
      vec3 r = reflect(d, vec3(0., 1., 0.));
      vec3 q = p + r * (MUR - p.z) / r.z;
      for (int i = 0; i < 5; i++) if (uCible[i].w > .002) plus += projete(i, q.xy, .8) * uCible[i].w * .10;
    }
    for (int i = 0; i < 5; i++) {
      vec4 k = uCible[i];
      if (k.w < .002) continue;
      float s;
      float v = faisceau(d, COEUR + vec3(k.x * .06, .25 + k.y * .02, -.3), vec3(k.xy, MUR), vec2(.13, .30), vec2(k.z, k.z * .75), s);
      plus += uTeinte[i] * v * k.w * .12 * smoothstep(1., .72, s) * smoothstep(0., .06, s) * smoothstep(s - .05, s + .05, uRayons * 1.6) * (1. - .9 * dans);
    }
    // L'œil s'habitue à la lumière : derrière une image, le mur paraît plus sombre et l'encre reste nette.
    c = c * (1. - .7 * dans * libre * min(uRayons * 1.5, 1.)) + plus * libre;
  }
  sortie = vec4(c, 1.);
}`;

/** Le cristal : polyèdre taillé, la lumière y est suivie de face en face, séparément pour le rouge, le vert et le bleu. */
const CRISTAL = `${TETE}
in vec2 vU;
uniform sampler2D uImage;
uniform vec4 uPlans[22];
uniform vec4 uCible[5];
uniform vec3 uTeinte[5];
uniform vec2 uTaille;
uniform float uEclat;
out vec4 sortie;
vec3 decor(vec3 p, vec3 d) {
  float t = 1e9;
  vec3 q = vec3(0.);
  bool vu = false;
  if (d.y < 0.) {
    t = (HAUT_SOCLE - p.y) / d.y;
    q = p + d * t;
    vu = t > 0. && dot(q.xz, q.xz) < 1.05;
    if (!vu) { t = (SOL - p.y) / d.y; q = p + d * t; vu = q.z < 3.; }
  }
  if (d.z < 0.) {
    float m = (MUR - p.z) / d.z;
    if (m < t) { t = m; q = p + d * m; vu = true; }
  }
  if (!vu) return studio(d, 0.);
  vec2 u = ecran(q);
  vec2 hors = max(abs(u - .5) - .5, 0.);
  return textureLod(uImage, clamp(u, .004, .996), 0.).rgb * mix(1., .6, min(length(hors) * 2., 1.));
}
float fresnel(float c, float n1, float n2) {
  float k = n1 / n2, s = k * k * (1. - c * c);
  if (s >= 1.) return 1.;
  float e = sqrt(1. - s), a = (n1 * c - n2 * e) / (n1 * c + n2 * e), b = (n1 * e - n2 * c) / (n1 * e + n2 * c);
  return (a * a + b * b) * .5;
}
/** Éclat d'un trait de lumière « a → b » vu le long du regard « p + d t ». */
float trait(vec3 p, vec3 d, float l, vec3 a, vec3 b, float fin) {
  vec3 ab = b - a, w = p - a;
  float B = dot(d, ab), C = dot(ab, ab), D = dot(d, w), E = dot(ab, w), s = clamp((E - B * D) / max(C - B * B, 1e-3), 0., 1.);
  float t = clamp(dot(a + ab * s - p, d), 0., l);
  vec3 e = p + d * t - a - ab * s;
  return exp(-dot(e, e) * fin);
}
/** Le faisceau entre par l'avant, se partage au cœur du prisme et repart vers le mur. */
vec3 dedans(vec3 p, vec3 d, float l) {
  const vec3 N = vec3(0., .12, 0.);
  vec3 c = vec3(1., .97, .9) * trait(p, d, l, (uPlaque - COEUR) * .19, N, 34.) * 1.1;
  c += vec3(1., .98, .94) * trait(p, d, l, N, N + vec3(0., .01, 0.), 30.) * .5;
  for (int i = 0; i < 5; i++) c += uTeinte[i] * uCible[i].w * trait(p, d, l, N, N + normalize(vec3(uCible[i].xy, MUR) - COEUR) * 1.25, 60.) * .7;
  return c;
}
vec4 trace(vec3 o, vec3 d, float ecart) {
  vec3 a = o - COEUR;
  float t0 = -1e9, t1 = 1e9;
  vec3 n = vec3(0.);
  for (int i = 0; i < 22; i++) {
    float k = dot(uPlans[i].xyz, d), t = (uPlans[i].w - dot(uPlans[i].xyz, a)) / k;
    if (k < 0.) { if (t > t0) { t0 = t; n = uPlans[i].xyz; } } else t1 = min(t1, t);
  }
  if (t0 > t1) return vec4(0.);
  a += d * t0;
  float r0 = fresnel(-dot(d, n), 1., 1.52);
  vec3 c = decor(a + COEUR, reflect(d, n)) * r0;
  for (int k = 0; k < 3; k++) {
    float ior = 1.51 + .008 * (float(k) + ecart), w = 1. - r0;
    vec3 p = a, e = refract(d, n, 1. / ior);
    for (int b = 0; b < 6; b++) {
      float t = 1e9;
      vec3 m = vec3(0.);
      for (int i = 0; i < 22; i++) {
        float q = dot(uPlans[i].xyz, e);
        if (q > 1e-4) { float s = (uPlans[i].w - dot(uPlans[i].xyz, p)) / q; if (s < t) { t = s; m = uPlans[i].xyz; } }
      }
      t = max(t, 0.);
      if (uEclat > .01 && k == 1 && b < 3) c += w * uEclat * dedans(p, e, t);
      w *= exp(-t * (.045 - .012 * float(k)));
      p += e * t;
      float f = fresnel(dot(e, m), ior, 1.);
      if (f < .999) c[k] += w * (1. - f) * decor(p + COEUR, refract(e, -m, ior))[k];
      w *= f;
      if (w < .03) break;
      e = reflect(e, -m);
    }
    c[k] += w * mix(.22, .06, uNuit);
  }
  return vec4(min(c, 9.), 1.);
}
void main() {
  vec4 s = vec4(0.);
  vec2 u = gl_FragCoord.xy;
  // Quatre points par pixel, en grille tournée
  for (int i = 0; i < 4; i++) {
    float n = float(i);
    s += trace(uOeil, regard((u + vec2(n, mod(n * 3. + 2., 5.)) / 4. - .375) / uTaille), mod(n + 3., 4.) / 4. - .375);
  }
  sortie = s / 4.;
}`;

/** Devant : la page sur sa plaque de verre, le faisceau blanc et la page de lumière qui le parcourt. */
const DEVANT = `${TETE}
in vec2 vU;
uniform sampler2D uPlanche;
uniform float uLampe, uTete, uEclat;
out vec4 sortie;
vec3 page(vec2 u, float flou) {
  vec2 w = clamp(u, -.995, .995) * vec2(.5, -.5) + .5;
  vec3 c = textureLod(uPlanche, (vec2(5., 0.) + w) / vec2(6., 2.), flou).rgb;
  return c * c * (c * .305 + .695);
}
void main() {
  vec3 d = regard(vU), ab = COEUR + vec3(0., .1, .55) - uPlaque, c = vec3(0.);
  mat3 R = repere();
  float a = 0., L = length(ab);
  vec3 o = (uOeil - uPlaque) * R, e = d * R;
  // Faisceau, de la plaque jusqu'à sa tête
  float B = dot(d, ab), w0 = dot(d, uOeil - uPlaque), w1 = dot(ab, uOeil - uPlaque);
  float s = (w1 - B * w0) / (L * L - B * B);
  if (uLampe > .001 && s > -.35 && s < 1.) {
    float k = clamp(s, -.35, 1.);
    float t = dot(uPlaque + ab * k - uOeil, d);
    vec2 q = (o + e * t).xy / mix(PAGE, vec2(.16, .30), max(k, 0.));
    float v = max(1. - dot(q, q) * .72, 0.);
    float part = k < 0. ? 0. : smoothstep(k - .02, k + .06, uTete * 1.06);
    c += vec3(1., .97, .90) * v * v * part * uLampe * mix(.16, .62, k * k) * smoothstep(0., .1, k);
  }
  // La page de lumière qui avance
  if (uTete > .001 && uTete < 1.) {
    float t = (uTete * L - o.z) / e.z;
    vec2 q = (o + e * t).xy / mix(PAGE, vec2(.16, .22), uTete);
    float m = max(abs(q.x), abs(q.y));
    float k = smoothstep(1.02, .98, m) * smoothstep(0., .06, uTete) * smoothstep(1., .9, uTete);
    c += page(q, uTete * 2.) * k * uLampe * mix(.9, 2.2, uTete);
    a = max(a, k * .55);
  }
  // Plaque de verre : la page y est imprimée, la lampe la traverse
  float t = -o.z / e.z;
  vec2 q = (o + e * t).xy / PAGE;
  float m = max(abs(q.x), abs(q.y)), px = fwidth(m) * .75, dedans = smoothstep(1. + px, 1. - px, m);
  if (dedans > 0.) {
    vec3 v = page(q, 0.) * mix(mix(.42, .20, uNuit), 1.02, uLampe);
    vec3 r = reflect(d, -R[2]);
    v += studio(r, .02) * .035;
    c = mix(c, v, dedans * .97);
    a = max(a, dedans * .97);
  }
  sortie = vec4(c, a);
}`;

/** Développement : éclat autour des lumières fortes, courbe douce, bord du mur blanc, grain contre les paliers. */
const TIRAGE = `${TETE}
in vec2 vU;
uniform sampler2D uImage;
uniform float uBord;
out vec4 sortie;
void main() {
  vec3 c = textureLod(uImage, vU, 0.).rgb;
  vec3 halo = textureLod(uImage, vU, 3.).rgb * .30 + textureLod(uImage, vU, 4.5).rgb * .35 + textureLod(uImage, vU, 6.).rgb * .35;
  c = mix(c, halo, .04);
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
  float a = uBord > 0. ? smoothstep(uBord - fwidth(vU.x), uBord + fwidth(vU.x), vU.x) : 1.;
  sortie = vec4(c * a, a);
}`;

export const NUANCEURS = {
  piece: [PLEIN, PIECE],
  image: [PLEIN, IMAGE],
  cristal: [PLEIN, CRISTAL],
  devant: [PLEIN, DEVANT],
  tirage: [PLEIN, TIRAGE],
} as const;
