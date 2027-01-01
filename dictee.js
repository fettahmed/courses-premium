/* Comprendre une phrase dictée, sans affichage. « Carrefour pain boulangerie » → Pain, rayon Boulangerie, chez Carrefour. */
const Dictee = {
  /* Mots sans accents ni pluriel. « maïs » et « pâté » sont protégés : sans accents, ce seraient « mais » et « pâtes ». */
  mots(t) {
    const s = String(t).normalize('NFC').toLowerCase().replace(/maïs/g, 'maiis').replace(/pâtée?s?(?![a-zà-ÿ])/g, (m) => (m.startsWith('pâtée') ? 'patteee' : 'pattee'));
    return Logique.normaliser(s).replace(/(\d)[.,](\d)/g, '$1_$2').replace(/(\d)([a-z])/g, '$1 $2').split(/[^a-z0-9_]+/).filter(Boolean).map(Dictee.racine);
  },
  racine(m) {
    if (['de', 'du', 'des', 'd'].includes(m)) return 'de';
    if (['a', 'au', 'aux'].includes(m)) return 'a';
    return m.length > 3 ? m.replace(/[sx]$/, '') : m;
  },
  cle: (t) => Dictee.mots(t).join(' '),

  /* Tout ce qui peut être reconnu : clé → { type, … }. Les fiches de l'utilisateur passent avant le vocabulaire. */
  index(d) {
    const x = new Map(), mettre = (t, v) => { const c = Dictee.cle(t); if (c && !x.has(c)) x.set(c, v); };
    const relier = (fiches, noms) => { const cles = noms.map(Dictee.cle); for (const c of cles) { const f = fiches.find((p) => Dictee.cle(p.nom) === c); if (f) return f; } return null; };
    for (const e of d.enseignes) mettre(e.nom, { type: 'enseigne', id: e.id, nom: e.nom });
    for (const l of LEXIQUE_ENSEIGNES) { const noms = l.split('|'), e = relier(d.enseignes, noms); for (const n of noms) mettre(n, { type: 'enseigne', id: e?.id || null, nom: e?.nom || noms[0] }); }
    for (const p of d.produits) mettre(p.nom, { type: 'produit', id: p.id, nom: p.nom, rayon: p.rayon });
    for (const [rayon, lignes] of Object.entries(LEXIQUE)) for (const l of lignes) {
      const noms = l.split('|'), p = relier(d.produits, noms);
      for (const n of noms) mettre(n, { type: 'produit', id: p?.id || null, nom: p?.nom || noms[0], rayon: p?.rayon || rayon });
    }
    for (const [rayon, l] of Object.entries(LEXIQUE_RAYONS)) for (const n of l.split('|')) mettre(n, { type: 'rayon', rayon });
    return x;
  },

  /* → { articles: [{ cle, id, nom, rayon, enseigne: { id, nom } | null, nombre, quantite }], ignores: [mots] } */
  analyser(texte, d) {
    const index = Dictee.index(d), mots = Dictee.mots(texte), long = Math.max(...[...index.keys()].map((c) => c.split(' ').length));
    const trouves = [], ignores = [];
    let magasin = null, apres = false, bloc = [], nombre = null, unite = '', rayon = null, dernier = null;
    for (let i = 0; i < mots.length;) {
      let v = null, n = Math.min(long, mots.length - i);
      for (; n > 0; n--) if ((v = index.get(mots.slice(i, i + n).join(' ')))) break;
      if (v?.type === 'enseigne') {
        /* « pain chez Carrefour » : le magasin vient après ses produits. « Carrefour pain » : avant. */
        const suivi = ['chez', 'a'].includes(mots[i - 1]) || i + n === mots.length;
        const vise = suivi && bloc.length > 0 && (!magasin || apres);
        magasin = { id: v.id, nom: v.nom }; apres = vise;
        if (vise) for (const a of bloc) a.enseigne = magasin;
        bloc = []; nombre = null; unite = ''; rayon = null; dernier = null; i += n;
      } else if (v?.type === 'produit') {
        const a = { cle: v.id || Dictee.cle(v.nom), id: v.id, nom: v.nom, rayon: v.rayon === 'autres' && rayon ? rayon : v.rayon, enseigne: magasin, nombre: null, quantite: '' };
        if (nombre !== null) { if (unite) { a.nombre = 1; a.quantite = Logique.ecrireQuantite(String(nombre).replace('.', ','), unite, ''); } else if (Number.isInteger(nombre) && nombre > 0) a.nombre = Math.min(nombre, Logique.MAX); }
        trouves.push(a); bloc.push(a); dernier = a; nombre = null; unite = ''; i += n;
      } else if (v) {
        /* Le rayon dit ne sert qu'aux produits sans rayon connu : « pommes boulangerie pain » ne doit pas déplacer les pommes. */
        if (dernier?.rayon === 'autres') dernier.rayon = v.rayon; else rayon = v.rayon;
        nombre = null; unite = ''; i += n;
      } else {
        const m = mots[i++];
        /* « deux packs de six bouteilles d'eau » : ce sont 2 packs, le 6 ne compte pas. */
        if (unite === 'pack' && (/^\d+(_\d+)?$/.test(m) || Object.hasOwn(NOMBRES, m) || ['cent', 'douzaine', 'demi'].includes(m))) continue;
        if (m === 'pack' && nombre === null) { nombre = 1; unite = 'pack'; }
        else if (/^\d+(_\d+)?$/.test(m)) { nombre = Number(m.replace('_', '.')); unite = ''; }
        else if (Object.hasOwn(NOMBRES, m)) { nombre = NOMBRES[m]; unite = ''; }
        else if (m === 'cent') nombre = (nombre || 1) * 100;
        else if (m === 'douzaine') nombre = (nombre || 1) * 12;
        else if (m === 'demi') nombre = nombre !== null && unite ? nombre + 0.5 : 0.5;
        else if (nombre !== null && !unite && Object.hasOwn(UNITES, m)) unite = UNITES[m];
        else if (!MUETS.has(m)) {
          /* Un mot de conversation coupe la quantité : « il est cinq heures, du lait » ne veut pas dire 5 laits. */
          ignores.push(m); if (!ADJECTIFS.has(m)) { nombre = null; unite = ''; }
        }
      }
    }
    /* Cité deux fois : une seule ligne, la dernière précision l'emporte. */
    const uniques = new Map();
    for (const a of trouves) {
      const b = uniques.get(a.cle); if (!b) { uniques.set(a.cle, a); continue; }
      if (a.enseigne) b.enseigne = a.enseigne; if (a.nombre !== null) { b.nombre = a.nombre; b.quantite = a.quantite; }
    }
    return { articles: [...uniques.values()], magasin, ignores: [...new Set(ignores)] };
  },

  /* Début de mot tapé au clavier → { debut, noms } : où commence ce qui est à compléter, et les noms possibles, ceux de l'utilisateur d'abord. */
  suggerer(texte, d, max = 6) {
    const decouper = (t) => Logique.normaliser(t).split(/[^a-z0-9]+/).filter(Boolean);
    const zone = texte.slice(Math.max(...[',', ';', '\n'].map((c) => texte.lastIndexOf(c))) + 1), base = texte.length - zone.length;
    const departs = [...zone.matchAll(/[\p{L}\p{M}\p{N}]+/gu)].map((m) => base + m.index).slice(-5);
    if (!departs.length) return { debut: texte.length, noms: [] };
    const index = Dictee.index(d), connus = [];
    const noter = (nom, rang) => { const mots = decouper(nom), v = index.get(Dictee.cle(nom)); if (mots.length && v && v.type !== 'rayon') connus.push({ nom: v.nom, mots, rang }); };
    for (const x of [...d.produits, ...d.enseignes]) noter(x.nom, 0);
    for (const l of [...Object.values(LEXIQUE).flat(), ...LEXIQUE_ENSEIGNES]) for (const n of l.split('|')) noter(n, 1);
    const egal = (a, b) => Dictee.racine(a) === Dictee.racine(b);
    const commence = (nom, tape) => nom.startsWith(tape) || (tape.length > 3 && Dictee.racine(nom).startsWith(Dictee.racine(tape)));
    const suit = (mots, tapes, i) => i + tapes.length <= mots.length && tapes.every((t, j) => (j === tapes.length - 1 ? commence(mots[i + j], t) : egal(mots[i + j], t)));
    /* Le plus long d'abord : « pain com » → Pain complet, mais « pain tom » → Tomates. */
    for (const debut of departs) {
      const bout = texte.slice(debut), tapes = decouper(bout), deja = index.get(Dictee.cle(bout))?.nom, notes = new Map();
      if (!tapes.length) continue;
      for (const c of connus) {
        const note = suit(c.mots, tapes, 0) ? c.rang : tapes.join('').length > 2 && c.mots.some((_, i) => i && suit(c.mots, tapes, i)) ? 2 + c.rang : -1;
        if (note >= 0 && c.nom !== deja) notes.set(c.nom, Math.min(note, notes.get(c.nom) ?? 9));
      }
      if (notes.size) return { debut, noms: [...notes].sort((a, b) => a[1] - b[1] || a[0].length - b[0].length || Logique.trier(a[0], b[0])).slice(0, max).map((x) => x[0]) };
      if (deja) break;
    }
    return { debut: texte.length, noms: [] };
  },

  /* Met les articles sur la liste. Crée les produits et enseignes qui manquent. */
  ajouter(d, articles, magasin) {
    for (const a of articles) {
      let p = d.produits.find((x) => x.id === a.id);
      if (!p) d.produits.push(p = Logique.produit(a.nom, a.rayon));
      if (p.rayon === 'autres') p.rayon = a.rayon;
      p.aAcheter = true; p.pris = false; Logique.oublierZero(p);
      if (a.nombre !== null) { p.nombre = a.nombre; p.quantite = a.quantite; }
      if (a.enseigne) {
        let e = d.enseignes.find((x) => x.id === a.enseigne.id) || d.enseignes.find((x) => Dictee.cle(x.nom) === Dictee.cle(a.enseigne.nom));
        if (!e) d.enseignes.push(e = { id: Logique.nouvelId(), nom: a.enseigne.nom });
        p.enseigne = e.id;
      } else Logique.attribuer(p, magasin);
    }
  },
};
const parMot = (o) => Object.fromEntries(Object.entries(o).map(([m, v]) => [Dictee.racine(m), v]));
const NOMBRES = parMot({ un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, vingt: 20 });
const UNITES = parMot({ kg: 'kg', kilo: 'kg', kilos: 'kg', g: 'g', gramme: 'g', grammes: 'g', l: 'L', litre: 'L', litres: 'L', cl: 'cl', ml: 'ml', pack: 'pack', packs: 'pack' });
const ADJECTIFS = new Set('gros grosse grosses grand grande grands grandes petit petite petits petites beau beaux belle belles bon bonne bons bonnes frais fraiche fraiches bio nouveau nouvelle autre autres'.split(' ').map(Dictee.racine));
const MUETS = new Set('piece pieces de a le la les l et en chez pour avec puis ensuite aussi il me faut faudrait je j ai besoin veux voudrais prendre prends acheter achete ajoute ajouter mets mettre euh alors donc mais paquet paquets boite boites bouteille bouteilles pack packs sachet sachets pot pots brique briques barquette plaquette tranche tranches morceau rayon magasin liste course courses kg kilo g l litre'.split(' ').map(Dictee.racine));
