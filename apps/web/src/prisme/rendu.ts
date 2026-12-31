/** Dessin du prisme en WebGL 2, sans bibliothèque. */
import { HAUTEUR, MUR, PRISME, SORTIES, demiMur, ecartDe, passe, plaque, projection, type Instant, type V3 } from './scene';
import { NUANCEURS } from './nuanceurs';
import { planche, type Textes } from './planche';

export interface Rendu {
  /** Accorde la toile à sa taille à l'écran. */
  taille(densite: number): void;
  /** Avance le calcul de la pièce ; vrai quand il est terminé. */
  prepare(nuit: boolean): boolean;
  /** Redessine les images projetées, dans une autre langue. */
  textes(textes: Textes): void;
  dessine(instant: Instant, nuit: boolean): void;
}
interface Programme {
  p: WebGLProgram;
  u(nom: string): WebGLUniformLocation | null;
}
interface Tampon {
  f: WebGLFramebuffer;
  t: WebGLTexture[];
}

/** Passes de calcul de la pièce, réparties sur plusieurs images. */
const PASSES = 100;
/** Couleurs des cinq rayons, prises à la marque : ivoire, bleus clairs, or. */
const TEINTES = new Float32Array([1, 0.95, 0.84, 0.66, 0.83, 1, 1, 0.8, 0.47, 0.48, 0.74, 1, 0.9, 0.95, 1]);
const OEIL: V3 = [0, 4.35, 13];
const CIBLE: V3 = [0, 3.95, 0];

const norme = ([x, y, z]: V3): V3 => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Taille du cristal : cinq faces, cinq arêtes rabattues, deux couronnes biseautées, dessus et dessous. */
function plans(angle: number): Float32Array {
  const liste: number[] = [];
  const h = HAUTEUR / 2;
  for (let i = 0; i < SORTIES; i += 1) {
    const a = angle + (i * Math.PI * 2) / SORTIES;
    const b = a + Math.PI / SORTIES;
    liste.push(Math.sin(a), 0, Math.cos(a), 0.8, Math.sin(b), 0, Math.cos(b), 0.945);
    for (const [s, haut, recul] of [[1, 0.62, 0.32], [-1, 0.75, 0.12]] as const) {
      const n = norme([Math.sin(a) * haut, s, Math.cos(a) * haut]);
      liste.push(...n, n[1] * s * h + Math.hypot(n[0], n[2]) * (0.8 - recul));
    }
  }
  liste.push(0, 1, 0, h, 0, -1, 0, h);
  return new Float32Array(liste);
}

/** Accorde les points de la toile à sa taille à l'écran. */
function ajuste(toile: HTMLCanvasElement, densite: number): void {
  const d = Math.min(devicePixelRatio, densite);
  const l = Math.max(2, Math.round(toile.clientWidth * d));
  const h = Math.max(2, Math.round(toile.clientHeight * d));
  if (l !== toile.width) toile.width = l;
  if (h !== toile.height) toile.height = h;
}

/** Prépare la scène. Renvoie `null` si la carte graphique ne convient pas : l'image fixe reste en place. */
export async function creeRendu(toile: HTMLCanvasElement, textes: Textes, densite: number): Promise<Rendu | null> {
  // La toile prend sa taille avant l'ouverture du contexte : la changer ensuite bloquerait la page.
  ajuste(toile, densite);
  const contexte = toile.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  if (contexte === null || contexte.getExtension('EXT_color_buffer_float') === null) return null;
  const gl = contexte;

  // Programmes : lancés ensemble, puis attendus sans bloquer la page
  const parallele = gl.getExtension('KHR_parallel_shader_compile');
  const fin = gl.getExtension('EXT_texture_filter_anisotropic');
  const noms = Object.keys(NUANCEURS) as (keyof typeof NUANCEURS)[];
  const P = {} as Record<keyof typeof NUANCEURS, Programme>;
  for (const nom of noms) {
    const p = gl.createProgram();
    NUANCEURS[nom].forEach((source, i) => {
      const s = gl.createShader(i === 0 ? gl.VERTEX_SHADER : gl.FRAGMENT_SHADER)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    const lieux = new Map<string, WebGLUniformLocation | null>();
    P[nom] = {
      p,
      u(champ) {
        if (!lieux.has(champ)) lieux.set(champ, gl.getUniformLocation(p, champ));
        return lieux.get(champ)!;
      },
    };
  }
  const souffle = (): Promise<void> => new Promise((suite) => setTimeout(suite, 16));
  for (const nom of noms) {
    while (parallele !== null && !gl.isContextLost() && gl.getProgramParameter(P[nom].p, parallele.COMPLETION_STATUS_KHR) === false) await souffle();
    if (gl.getProgramParameter(P[nom].p, gl.LINK_STATUS) !== true) {
      if (!gl.isContextLost()) console.warn(gl.getProgramInfoLog(P[nom].p), ...(gl.getAttachedShaders(P[nom].p) ?? []).map((s) => gl.getShaderInfoLog(s)));
      return null;
    }
    await souffle();
  }

  const image = gl.createTexture();
  const imprime = (nouveaux: Textes): void => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, image);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, planche(nouveaux));
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  imprime(textes);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (fin !== null) gl.texParameteri(gl.TEXTURE_2D, fin.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  await souffle();

  gl.bindVertexArray(gl.createVertexArray());
  let L = 0;
  let H = 0;
  let petit = false;
  let bord = 0;
  /** Demi-angle de vue, en hauteur : plus ouvert quand la toile est étroite. */
  let v = 0;
  let passes = 0;
  let nuitVue = false;
  let piece: Tampon | undefined;
  let vues: Tampon[] = [];

  const jette = (x: Tampon): void => {
    gl.deleteFramebuffer(x.f);
    x.t.forEach((t) => gl.deleteTexture(t));
  };
  const tampon = (nombre: number, etages: boolean): Tampon => {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    const t = Array.from({ length: nombre }, (_vide, i) => {
      const x = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texStorage2D(gl.TEXTURE_2D, etages ? Math.floor(Math.log2(Math.max(L, H))) + 1 : 1, gl.RGBA16F, L, H);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, etages ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0);
      return x;
    });
    gl.drawBuffers(t.map((_x, i) => gl.COLOR_ATTACHMENT0 + i));
    return { f, t };
  };

  const avant = norme([CIBLE[0] - OEIL[0], CIBLE[1] - OEIL[1], CIBLE[2] - OEIL[2]]);
  const droite = norme(croix(avant, [0, 1, 0]));
  const axes = new Float32Array([...droite, ...croix(droite, avant), ...avant]);

  const prend = (nom: keyof typeof NUANCEURS, cible: WebGLFramebuffer | null, textures: Record<string, WebGLTexture>): Programme => {
    const q = P[nom];
    gl.bindFramebuffer(gl.FRAMEBUFFER, cible);
    gl.useProgram(q.p);
    Object.entries(textures).forEach(([champ, t], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(q.u(champ), i);
    });
    gl.uniform3fv(q.u('uOeil'), OEIL);
    gl.uniform3fv(q.u('uPlaque'), plaque(petit));
    gl.uniformMatrix3fv(q.u('uAxes'), false, axes);
    gl.uniform2f(q.u('uDemi'), (v * L) / H, v);
    gl.uniform1f(q.u('uNuit'), nuitVue ? 1 : 0);
    gl.uniform1f(q.u('uJambage'), petit ? -99 : -(((v * L) / H) * (13 - MUR) - 0.62));
    gl.uniform2f(q.u('uTaille'), L, H);
    return q;
  };
  const trace = (): void => gl.drawArrays(gl.TRIANGLES, 0, 3);

  /** Ajoute des passes au calcul de la pièce, chacune avec d'autres tirages : les ombres s'adoucissent. */
  const calcule = (nombre: number): void => {
    if (piece === undefined) return;
    const q = prend('piece', piece.f, {});
    const centre = projection(0, petit);
    gl.uniform4f(q.u('uFoyer'), centre.x, centre.y, centre.large, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = 0; i < nombre && passes < PASSES; i += 1) {
      gl.uniform1f(q.u('uPasse'), passes);
      trace();
      passes += 1;
    }
    gl.disable(gl.BLEND);
  };
  const recommence = (): void => {
    if (piece === undefined) return;
    passes = 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, piece.f);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };

  const prepare = (nuit: boolean): boolean => {
    if (nuit !== nuitVue) {
      nuitVue = nuit;
      recommence();
    }
    calcule(2);
    return passes >= PASSES;
  };

  return {
    taille(densite) {
      ajuste(toile, densite);
      if (toile.width === L && toile.height === H) return;
      L = toile.width;
      H = toile.height;
      petit = toile.clientWidth < 560;
      bord = petit ? 0 : 0.022;
      v = Math.max(4.25 / 13, ((demiMur(petit) / (13 - MUR)) * H) / L);
      if (piece !== undefined) jette(piece);
      vues.forEach(jette);
      piece = tampon(2, false);
      vues = [tampon(1, false), tampon(1, true)];
      gl.viewport(0, 0, L, H);
      recommence();
    },
    prepare,
    textes: imprime,
    dessine({ lampe, tete, eclat, rayons, choix }, nuit) {
      if (piece === undefined || gl.isContextLost()) return;
      if (nuit !== nuitVue || passes < PASSES) prepare(nuit);

      const cibles = new Float32Array(SORTIES * 4);
      const nettete = new Float32Array(SORTIES * 2);
      for (let i = 0; i < SORTIES; i += 1) {
        const e = ecartDe(i, choix);
        const p = projection(e, petit);
        // Les rayons s'ouvrent du centre vers les côtés.
        const ouvert = passe(Math.abs(e) * 0.22, Math.abs(e) * 0.22 + 0.5, rayons);
        cibles.set([p.x, p.y, p.large / 2, p.force * ouvert], i * 4);
        nettete.set([1 - passe(0.25, 0.75, Math.abs(e)), 1 - ouvert], i * 2);
      }

      const [fond, devant] = vues as [Tampon, Tampon];
      let q = prend('image', fond.f, { uPiece: piece.t[0]!, uEcho: piece.t[1]!, uPlanche: image });
      gl.uniform1f(q.u('uPasses'), passes);
      gl.uniform1f(q.u('uEclat'), eclat);
      gl.uniform1f(q.u('uRayons'), rayons);
      gl.uniform4fv(q.u('uCible'), cibles);
      gl.uniform2fv(q.u('uNettete'), nettete);
      gl.uniform3fv(q.u('uTeinte'), TEINTES);
      trace();

      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fond.f);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, devant.f);
      gl.blitFramebuffer(0, 0, L, H, 0, 0, L, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);

      // Le cristal, dans le seul rectangle qu'il occupe
      const versX = (x: number): number => Math.round((0.5 + (x / 12 / ((v * L) / H)) * 0.5) * L);
      const versY = (y: number): number => Math.round((0.5 + ((y - CIBLE[1]) / 12 / v) * 0.5) * H);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.SCISSOR_TEST);
      const x0 = versX(-1.1);
      const y0 = versY(PRISME[1] - HAUTEUR / 2 - 0.35);
      gl.scissor(x0, y0, versX(1.1) - x0, versY(PRISME[1] + HAUTEUR / 2 + 0.35) - y0);
      q = prend('cristal', devant.f, { uImage: fond.t[0]! });
      gl.uniform4fv(q.u('uPlans'), plans(-(choix * Math.PI * 2) / SORTIES + 0.22));
      gl.uniform1f(q.u('uEclat'), eclat);
      gl.uniform4fv(q.u('uCible'), cibles);
      gl.uniform3fv(q.u('uTeinte'), TEINTES);
      trace();
      gl.disable(gl.SCISSOR_TEST);

      q = prend('devant', devant.f, { uPlanche: image });
      gl.uniform1f(q.u('uLampe'), lampe);
      gl.uniform1f(q.u('uTete'), tete);
      trace();
      gl.disable(gl.BLEND);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, devant.t[0]!);
      gl.generateMipmap(gl.TEXTURE_2D);
      q = prend('tirage', null, { uImage: devant.t[0]! });
      gl.uniform1f(q.u('uBord'), bord);
      trace();
    },
  };
}
