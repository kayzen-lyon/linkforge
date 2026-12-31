/**
 * Images projetées sur le mur, dessinées une fois. Les cinq résultats viennent de la même page inventée,
 * dont l'adresse est en example.com. Rangée du haut : le résultat lisible ; rangée du bas : son résumé, pour les côtés.
 */
export interface Textes {
  /** Noms courts des cinq résultats. */
  noms: readonly string[];
  /** Page inventée. */
  page: { titre: string; lignes: readonly string[]; editeur: string; langue: string };
  titre: string;
  code: string;
}

export const CASE = { l: 640, h: 480, colonnes: 6 };
const ENCRE = '#0e1c30';
/** Adresse de la page inventée, et son code QR (une ligne par nombre, en base 36). */
const ADRESSE = 'example.com/page';
const QR = 'jw873 a5hdt ejhi5 ej42l ej80t a64ap jvfy7 296o h18ap 1m11a cgxx5 ani0f id9i9 i72mq jao2n er2st cd8ty 2ady jufkh a65g1 ek8vk el41v ejtlr a6trr jvlft';

type Trace = (c: CanvasRenderingContext2D) => void;

function citron(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const rond = (rayon: number, couleur: string): void => {
    c.fillStyle = couleur;
    c.beginPath();
    c.arc(x, y, rayon, 0, 7);
    c.fill();
  };
  rond(r, '#dc9f1c');
  rond(r * 0.94, '#f7c944');
  rond(r * 0.88, '#fff8df');
  // Neuf quartiers séparés par leur peau blanche
  for (let i = 0; i < 9; i += 1) {
    c.save();
    c.translate(x, y);
    c.rotate((i * Math.PI * 2) / 9 + 0.2);
    const pulpe = c.createLinearGradient(0, r * 0.15, 0, r * 0.82);
    pulpe.addColorStop(0, '#ffdf70');
    pulpe.addColorStop(1, '#efb021');
    c.fillStyle = pulpe;
    c.strokeStyle = pulpe;
    c.lineWidth = r * 0.07;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(0, r * 0.18);
    c.lineTo(r * 0.195, r * 0.7);
    c.quadraticCurveTo(0, r * 0.84, -r * 0.195, r * 0.7);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
}

export function planche({ noms, page, titre, code }: Textes): HTMLCanvasElement {
  const toile = document.createElement('canvas');
  toile.width = CASE.l * CASE.colonnes;
  toile.height = CASE.h * 2;
  const c = toile.getContext('2d')!;
  const dans = (colonne: number, rangee: number, trace: Trace): void => {
    c.save();
    c.beginPath();
    c.rect(colonne * CASE.l, rangee * CASE.h, CASE.l, CASE.h);
    c.clip();
    c.translate(colonne * CASE.l, rangee * CASE.h);
    trace(c);
    c.restore();
  };
  const fond = (couleur: string): void => {
    c.fillStyle = couleur;
    c.fillRect(0, 0, CASE.l, CASE.h);
  };
  const ecrit = (texte: string, x: number, y: number, corps: number, police: string, gras: number, large: number): void => {
    c.font = `${gras} ${corps}px ${police}`;
    const juste = Math.min(corps, (corps * large) / c.measureText(texte).width);
    c.font = `${gras} ${juste}px ${police}`;
    c.fillText(texte, x, y);
  };
  const qr = (x: number, y: number, cote: number): void => {
    const lignes = QR.split(' ');
    const u = cote / lignes.length;
    c.fillStyle = ENCRE;
    lignes.forEach((ligne, j) => {
      const points = parseInt(ligne, 36).toString(2).padStart(lignes.length, '0');
      for (let i = 0; i < points.length; i += 1) if (points[i] === '1') c.fillRect(x + i * u, y + j * u, u + 0.4, u + 0.4);
    });
  };
  /** La page elle-même : barre du site, titre, photo du citron, deux lignes. */
  const site: Trace = () => {
    fond('#ffffff');
    c.fillStyle = '#1f3b61';
    c.fillRect(0, 0, CASE.l, 74);
    c.fillStyle = '#ffffff';
    ecrit(page.editeur, 32, 40, 38, titre, 700, 400);
    c.fillStyle = '#f7ecd0';
    c.fillRect(0, 74, CASE.l, 226);
    citron(c, 470, 196, 132);
    citron(c, 252, 262, 96);
    c.fillStyle = '#ffffff';
    c.fillRect(0, 300, CASE.l, 180);
    c.fillStyle = ENCRE;
    ecrit(page.titre, 32, 352, 66, titre, 700, 576);
    ecrit(page.lignes[0]!, 32, 420, 40, titre, 400, 576);
  };
  c.textBaseline = 'middle';

  // Résultats lisibles
  dans(0, 0, () => {
    fond('#fffdf8');
    c.fillStyle = ENCRE;
    ecrit(`# ${page.titre}`, 40, 84, 62, titre, 700, 560);
    page.lignes.forEach((ligne, i) => ecrit(ligne, 40, 190 + i * 74, 44, titre, 400, 560));
  });
  dans(1, 0, site);
  dans(2, 0, () => {
    fond('#c9d3df');
    c.shadowColor = 'rgba(14, 28, 48, 0.45)';
    c.shadowBlur = 26;
    c.shadowOffsetY = 8;
    c.fillStyle = '#ffffff';
    c.fillRect(150, 26, 456, 480);
    c.shadowColor = 'transparent';
    citron(c, 378, 164, 108);
    c.fillStyle = ENCRE;
    ecrit(page.titre, 182, 336, 60, titre, 700, 394);
    ecrit(page.lignes[0]!, 182, 406, 40, titre, 400, 394);
    c.fillStyle = '#1f3b61';
    c.beginPath();
    c.roundRect(28, 32, 104, 62, 12);
    c.fill();
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    ecrit('PDF', 80, 65, 42, titre, 700, 84);
  });
  dans(3, 0, () => {
    fond('#10233c');
    const lignes: [string, string, string][] = [
      ['title', `"${page.titre}"`, ','],
      ['lang', `"${page.langue}"`, ','],
      ['publisher', `"${page.editeur}"`, ''],
    ];
    const corps = 38;
    c.font = `600 ${corps}px ${code}`;
    const pas = c.measureText('m').width;
    c.fillStyle = '#dfe9f5';
    c.fillText('{', 34, 74);
    c.fillText('}', 34, 74 + 82 * 4);
    lignes.forEach(([cle, valeur, virgule], i) => {
      const y = 74 + 82 * (i + 1);
      c.fillStyle = '#9fd2f7';
      c.fillText(`"${cle}"`, 34 + pas, y);
      const x = 34 + pas * (cle.length + 3);
      c.fillStyle = '#dfe9f5';
      c.fillText(':', x, y);
      c.fillStyle = '#ffd071';
      c.fillText(valeur, x + pas * 1.6, y);
      c.fillStyle = '#dfe9f5';
      c.fillText(virgule, x + pas * (1.6 + valeur.length), y);
    });
  });
  dans(4, 0, () => {
    fond('#ffffff');
    qr(150, 24, 340);
    c.fillStyle = ENCRE;
    c.textAlign = 'center';
    ecrit(ADRESSE, 320, 424, 44, titre, 600, 580);
  });

  // Résumés, pour les côtés : un signe et un nom, en grand
  const resume = (colonne: number, sombre: boolean, signe: Trace): void =>
    dans(colonne, 1, () => {
      fond(sombre ? '#10233c' : '#ffffff');
      c.save();
      signe(c);
      c.restore();
      c.fillStyle = sombre ? '#ffffff' : ENCRE;
      c.textAlign = 'center';
      ecrit(noms[colonne]!, 320, 398, 104, titre, 700, 570);
    });
  resume(0, false, () => {
    c.fillStyle = ENCRE;
    [400, 460, 330].forEach((l, i) => c.fillRect(90, 74 + i * 84, l, 40));
  });
  resume(1, false, () => {
    c.fillStyle = '#f7ecd0';
    c.fillRect(0, 0, CASE.l, 306);
    citron(c, 320, 170, 146);
  });
  resume(2, false, () => {
    c.strokeStyle = ENCRE;
    c.lineWidth = 20;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(222, 38);
    c.lineTo(362, 38);
    c.lineTo(424, 104);
    c.lineTo(424, 304);
    c.lineTo(222, 304);
    c.closePath();
    c.moveTo(356, 44);
    c.lineTo(356, 112);
    c.lineTo(418, 112);
    c.stroke();
  });
  resume(3, true, () => {
    c.fillStyle = '#ffd071';
    c.textAlign = 'center';
    ecrit('{ }', 320, 176, 270, code, 700, 460);
  });
  resume(4, false, () => qr(184, 34, 272));

  // Sixième colonne : la page sur sa plaque de verre, réduite à l'essentiel
  dans(5, 0, () => {
    fond('#ffffff');
    c.fillStyle = '#1f3b61';
    c.fillRect(0, 0, CASE.l, 64);
    c.fillStyle = '#ffffff';
    [44, 78, 112].forEach((x) => {
      c.beginPath();
      c.arc(x, 32, 9, 0, 7);
      c.fill();
    });
    c.fillStyle = '#f7ecd0';
    c.fillRect(0, 64, CASE.l, 276);
    citron(c, 440, 196, 122);
    citron(c, 196, 226, 92);
    c.fillStyle = ENCRE;
    ecrit(page.titre, 32, 410, 88, titre, 700, 576);
  });
  return toile;
}
