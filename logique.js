/* Règles de calcul, sans affichage. Reprises de l'appli iPhone MesCourses (LogiqueCourses.swift).
   d = { version, produits, enseignes, plats, repas }. Les liens entre fiches passent par leur « id ». */
const RAYONS = [
  ['fruitsLegumes', 'Fruits et légumes', '🥕'], ['boulangerie', 'Boulangerie', '🥖'], ['viandesPoissons', 'Viandes et poissons', '🐟'],
  ['cremerie', 'Crèmerie et œufs', '🥚'], ['epicerieSalee', 'Épicerie salée', '🍝'], ['epicerieSucree', 'Épicerie sucrée', '☕'],
  ['boissons', 'Boissons', '💧'], ['surgeles', 'Surgelés', '❄️'], ['hygiene', 'Hygiène', '🧼'], ['entretien', 'Lessive et entretien', '🧺'], ['autres', 'Autres', '📦'],
].map(([id, titre, icone]) => ({ id, titre, icone, aliment: !['hygiene', 'entretien', 'autres'].includes(id) }));
const STOCKS = [['enStock', "J'en ai"], ['bientotFini', 'Bientôt fini'], ['epuise', 'Plus']];
const UNITES_MESURE = ['g', 'kg', 'ml', 'cl', 'L', 'pack'];
const MOMENTS = [['midi', 'Midi'], ['soir', 'Soir']];

const Logique = {
  MAX: 99,
  nouvelId: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
  normaliser: (t) => String(t).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/’/g, "'"),
  trier: (a, b) => a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' }),
  iso: (j) => j.getFullYear() + '-' + String(j.getMonth() + 1).padStart(2, '0') + '-' + String(j.getDate()).padStart(2, '0'),
  produit: (nom, rayon = 'autres') => ({ id: Logique.nouvelId(), nom, rayon, stock: 'inconnu', nombre: 1, quantite: '', enseigne: null, aAcheter: false, pris: false }),

  /* Pour chaque produit, les repas prévus à partir d'aujourd'hui qui l'utilisent. */
  besoins(d, maintenant = new Date()) {
    const jour = Logique.iso(maintenant), r = new Map();
    for (const repas of d.repas.filter((x) => x.jour >= jour).sort((a, b) => (a.jour < b.jour ? -1 : a.jour > b.jour ? 1 : 0))) {
      const plat = d.plats.find((x) => x.id === repas.plat);
      for (const id of plat?.ingredients || []) { if (!r.has(id)) r.set(id, []); r.get(id).push({ repas, plat }); }
    }
    return r;
  },
  /* Un produit coché reste visible jusqu'à la fin des courses, même si le menu change. */
  estDansListe: (p, besoins) => p.pris || p.aAcheter || (besoins.has(p.id) && p.stock !== 'enStock'),
  /* « 500 g, bio » ↔ { mesure: '500', unite: 'g', reste: 'bio' }. Un texte libre reste entier dans « reste ». */
  lireQuantite(t) { const m = /^(\d+(?:[.,]\d+)?) ?(kg|g|cl|ml|l|packs?)(?:, ?(.*))?$/i.exec(t.trim()); return m ? { mesure: m[1].replace('.', ','), unite: UNITES_MESURE.find((u) => u.toLowerCase() === m[2].toLowerCase().replace(/^packs$/, 'pack')), reste: m[3] || '' } : { mesure: '', unite: '', reste: t.trim() }; },
  ecrireQuantite: (mesure, unite, reste) => [mesure && `${mesure} ${unite}${unite === 'pack' && Number(mesure) > 1 ? 's' : ''}`, reste].filter(Boolean).join(', '),
  /* Zéro = rien à acheter, mais le produit reste sur la liste. */
  changerNombre(p, ecart) { p.nombre = Math.min(Math.max(p.nombre + ecart, 0), Logique.MAX); },
  /* Un produit rangé à zéro repart de 1 quand il est de nouveau demandé. */
  oublierZero(p) { if (p.nombre === 0) p.nombre = 1; },
  /* Vert : le produit s'achète dans le magasin choisi, et il en faut au moins un. */
  estChoisi: (p, enseigne) => p.enseigne === enseigne && p.nombre > 0,
  /* Faux si le produit est prévu dans un autre magasin (il reste affiché, mais signalé). */
  seVoit: (p, enseigne) => !enseigne || !p.enseigne || p.nombre === 0 || p.enseigne === enseigne,
  /* Le produit prend le magasin choisi, sauf s'il en a déjà un. */
  attribuer(p, enseigne) { if (enseigne && !p.enseigne && p.nombre > 0) p.enseigne = enseigne; },
  /* Un produit qui repart de zéro prend le magasin choisi, même s'il en avait un autre. */
  regler(p, ecart, enseigne) {
    const deZero = p.nombre === 0; Logique.changerNombre(p, ecart);
    if (deZero && enseigne && p.nombre > 0) p.enseigne = enseigne;
    Logique.attribuer(p, enseigne);
  },
  /* Enlever de la liste. Réclamé par un menu, le produit est noté « J'en ai », sinon il reviendrait aussitôt. */
  retirer(p, reclameParMenu) { if (reclameParMenu) p.stock = 'enStock'; p.aAcheter = false; p.pris = false; Logique.oublierZero(p); },
  /* Réponse donnée dans les placards : ce qui manque part sur la liste. */
  declarer(p, stock) { p.stock = stock; p.aAcheter = stock === 'bientotFini' || stock === 'epuise'; if (stock === 'enStock') p.pris = false; Logique.oublierZero(p); },
  /* Fin des courses : le « pris » va au placard, le reste demeure sur la liste. Tous les nombres repassent à zéro. */
  terminer(produits) { for (const p of produits) { if (p.pris) { p.stock = 'enStock'; p.aAcheter = false; p.pris = false; } p.nombre = 0; } },
  /* Liste partagée : tous les compteurs repassent à zéro, les produits restent. Rend de quoi annuler. */
  viderCompteurs(produits) { const avant = produits.map((p) => [p.id, p.nombre]); for (const p of produits) p.nombre = 0; return avant; },
  remettreCompteurs(d, avant) { for (const [id, n] of avant) { const p = d.produits.find((x) => x.id === id); if (p && p.nombre === 0) p.nombre = n; } },
  supprimerProduit(d, id) { d.produits = d.produits.filter((p) => p.id !== id); for (const x of d.plats) x.ingredients = x.ingredients.filter((i) => i !== id); },
  supprimerEnseigne(d, id) { d.enseignes = d.enseignes.filter((e) => e.id !== id); for (const p of d.produits) if (p.enseigne === id) p.enseigne = null; },
  supprimerPlat(d, id) { d.plats = d.plats.filter((x) => x.id !== id); d.repas = d.repas.filter((r) => r.plat !== id); },

  /* Ce qu'il reste à acheter, enseigne par enseigne, « N'importe où » à la fin. null = rien à partager. */
  texteAPartager(liste, enseignes) {
    const aPrendre = liste.filter((p) => !p.pris && p.nombre > 0); if (!aPrendre.length) return null;
    const bloc = (titre, l) => [titre.toLocaleUpperCase('fr'), ...l.sort((a, b) => Logique.trier(a.nom, b.nom)).map((p) => `• ${p.nom} × ${p.nombre}` + (p.quantite ? ` (${p.quantite})` : ''))].join('\n');
    const blocs = [...enseignes].sort((a, b) => Logique.trier(a.nom, b.nom)).map((e) => [e.nom, aPrendre.filter((p) => p.enseigne === e.id)]);
    blocs.push(["N'importe où", aPrendre.filter((p) => !p.enseigne)]);
    return ['Liste de courses', ...blocs.filter(([, l]) => l.length).map(([t, l]) => bloc(t, l))].join('\n\n');
  },
  /* Les 7 jours, du lundi au dimanche. */
  semaine(decalage, maintenant = new Date()) {
    const lundi = maintenant.getDate() - ((maintenant.getDay() + 6) % 7) + 7 * decalage;
    return Array.from({ length: 7 }, (_, i) => new Date(maintenant.getFullYear(), maintenant.getMonth(), lundi + i));
  },

  /* Données de départ. */
  exemples() {
    const d = { version: 2, produits: [], enseignes: EXEMPLES.enseignes.map((nom) => ({ id: Logique.nouvelId(), nom })), plats: [], repas: [] };
    for (const [rayon, noms] of Object.entries(EXEMPLES.produits)) for (const nom of noms) d.produits.push(Logique.produit(nom, rayon));
    for (const [nom, ing] of Object.entries(EXEMPLES.plats)) d.plats.push({ id: Logique.nouvelId(), nom, ingredients: ing.map((n) => d.produits.find((p) => p.nom === n).id) });
    return d;
  },
  /* Première version de l'appli : une simple liste [{ texte, fait }]. */
  reprendreAncienne(d, lignes) {
    for (const l of lignes) {
      const nom = typeof l?.texte === 'string' ? l.texte.trim() : ''; if (!nom) continue;
      let p = d.produits.find((x) => Logique.normaliser(x.nom) === Logique.normaliser(nom));
      if (!p) d.produits.push(p = Logique.produit(nom));
      p.aAcheter = true; p.pris = !!l.fait;
    }
    return d;
  },
  /* Relit des données enregistrées ou restaurées. null = ce n'est pas une sauvegarde de l'appli. */
  verifier(x) {
    if (Array.isArray(x)) return x.every((l) => typeof l?.texte === 'string') ? Logique.reprendreAncienne(Logique.exemples(), x) : null;
    if (!x || !['produits', 'enseignes', 'plats', 'repas'].every((k) => Array.isArray(x[k]))) return null;
    const fiche = (f) => f && typeof f.id === 'string' && typeof f.nom === 'string' && f.nom.trim();
    const enseignes = x.enseignes.filter(fiche).map(({ id, nom }) => ({ id, nom })), aE = new Set(enseignes.map((e) => e.id));
    const produits = x.produits.filter(fiche).map((p) => ({
      id: p.id, nom: p.nom, rayon: RAYONS.some((r) => r.id === p.rayon) ? p.rayon : 'autres', stock: STOCKS.some(([s]) => s === p.stock) ? p.stock : 'inconnu',
      nombre: Number.isInteger(p.nombre) ? Math.min(Math.max(p.nombre, 0), Logique.MAX) : 1, quantite: typeof p.quantite === 'string' ? p.quantite : '',
      enseigne: aE.has(p.enseigne) ? p.enseigne : null, aAcheter: !!p.aAcheter, pris: !!p.pris }));
    const aP = new Set(produits.map((p) => p.id));
    const plats = x.plats.filter(fiche).map((q) => ({ id: q.id, nom: q.nom, ingredients: Array.isArray(q.ingredients) ? q.ingredients.filter((i) => aP.has(i)) : [] })), aQ = new Set(plats.map((q) => q.id));
    const repas = x.repas.filter((r) => r && aQ.has(r.plat) && /^\d{4}-\d\d-\d\d$/.test(r.jour) && MOMENTS.some(([m]) => m === r.moment)).map((r) => ({ id: String(r.id || Logique.nouvelId()), jour: r.jour, moment: r.moment, plat: r.plat }));
    return { version: 2, produits, enseignes, plats, repas };
  },
};
