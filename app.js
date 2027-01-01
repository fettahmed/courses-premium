/* Affichage. Toutes les applis du même compte GitHub partagent la mémoire du navigateur : chaque clé commence par « courses-premium ». */
const CLE = 'courses-premium.v2', PRECEDENTE = 'courses.v2';
const $ = (id) => document.getElementById(id);
const L = Logique;
let onglet = 'courses', magasin = null, semaine = 0, filtre = 'tout', recherche = '';
let d = charger();

/* ---------- Enregistrement ---------- */
function charger() {
  let brut = null; try { brut = localStorage.getItem(CLE); } catch { /* mémoire interdite */ }
  if (brut) {
    try { const x = L.verifier(JSON.parse(brut)); if (x) return x; } catch { /* illisible */ }
    try { localStorage.setItem(CLE + '.illisible', brut); } catch { /* tant pis */ }
  }
  const neuf = L.exemples();
  /* Premier lancement : partir d'une copie de « Mes courses », sans y toucher. */
  try { const x = L.verifier(JSON.parse(localStorage.getItem(PRECEDENTE))); if (x) return x; } catch { /* pas d'ancienne liste */ }
  return neuf;
}
function garder() { try { localStorage.setItem(CLE, JSON.stringify(d)); } catch { bulle('Enregistrement impossible sur ce téléphone'); } }
function changer() { garder(); afficher(); }

/* ---------- Petites briques. Tout texte saisi passe par textContent. ---------- */
const TRACES = {
  plus: 'M12 5v14M5 12h14', moins: 'M5 12h14', points: 'M5 12h.01M12 12h.01M19 12h.01',
  corbeille: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', partager: 'M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1',
  magasin: 'M4 10v10h16V10M3 10l2-6h14l2 6M3 10c0 3 4.500 3 4.500 0 0 3 4.500 3 4.500 0 0 3 4.500 3 4.500 0 0 3 4.500 3 4.500 0M10 20v-5h4v5',
  coche: 'M5 12.500l4.500 4.500L19 7.500', courses: 'M3 4h2.500l2.500 11h10l2-8H6.500M9.500 20h.01M16.500 20h.01', placards: 'M5 3h14v18H5zM12 3v18M9.500 11v2M14.500 11v2',
  micro: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3M9 21h6', stop: 'M7 7h10v10H7z',
  menus: 'M4 6h16v15H4zM4 10.500h16M8 3v5M16 3v5', plats: 'M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-8M17 13c-3 0-3-10 0-10z',
};
function icone(nom) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', TRACES[nom]); if (nom === 'points') s.classList.add('gros'); s.append(p); return s;
}
function el(balise, props = {}, ...enfants) {
  const e = document.createElement(balise);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'k') e.dataset.k = v; else if (k.startsWith('aria') || k === 'role') e.setAttribute(k, v); else e[k] = v;
  }
  e.append(...enfants.flat().filter((x) => x !== null && x !== undefined && x !== false)); return e;
}
/* « k » sert à remettre le curseur au même endroit après un réaffichage. */
const bouton = (texte, onclick, props = {}) => el('button', { type: 'button', onclick, k: texte, ...props }, texte);
const boutonIcone = (nom, titre, onclick, classe = '') => el('button', { type: 'button', className: 'ic ' + classe, onclick, k: titre, 'aria-label': titre }, icone(nom));
const choix = (options, valeur, onchange, props = {}) => {
  const s = el('select', props, options.map(([v, t]) => el('option', { value: v }, t))); s.value = valeur; s.onchange = () => onchange(s.value); return s;
};
const champ = (titre, controle) => el('label', { className: 'champ' }, el('span', {}, titre), controle);
const segments = (options, valeur, choisir) => el('div', { className: 'segments', role: 'group' }, options.map(([v, t]) => bouton(t, () => choisir(v), { 'aria-pressed': String(v === valeur) })));
const bloc = (titre, lignes, classe = '') => el('section', { className: classe }, titre && el('h2', {}, titre), el('ul', {}, lignes.map((l) => el('li', {}, l))));
/* Un rayon = une couleur (teinte de 0 à 360). */
const TEINTES = { fruitsLegumes: 125, boulangerie: 32, viandesPoissons: 355, cremerie: 48, epicerieSalee: 16, epicerieSucree: 325, boissons: 205, surgeles: 188, hygiene: 268, entretien: 228, autres: 160 };
const pastille = (r) => el('span', { className: 'pastille', style: '--h:' + TEINTES[r.id], 'aria-hidden': 'true' }, r.icone);
const blocRayon = (r, lignes) => el('section', { className: 'rayon', style: '--h:' + TEINTES[r.id] }, el('h2', {}, pastille(r), el('span', {}, r.titre), el('span', { className: 'compte' }, String(lignes.length))), el('ul', {}, lignes.map((l) => el('li', {}, l))));
const parNom = (l) => [...l].sort((a, b) => L.trier(a.nom, b.nom));
const optionsRayon = RAYONS.map((r) => [r.id, r.titre]);
const optionsEnseigne = (premier) => [['', premier], ...parNom(d.enseignes).map((e) => [e.id, e.nom])];
const nomEnseigne = (id) => d.enseignes.find((e) => e.id === id)?.nom || "N'importe où";
const existe = (nom, saufId) => d.produits.some((p) => p.id !== saufId && L.normaliser(p.nom) === L.normaliser(nom));
function remplir(zone, ...contenu) {
  const k = zone.contains(document.activeElement) ? document.activeElement.dataset.k : null;
  zone.replaceChildren(...contenu.flat().filter(Boolean));
  const suite = k && zone.querySelector(`[data-k="${CSS.escape(k)}"]`);
  /* Sur un téléphone, remettre le curseur sur un menu déroulant le rouvre : il fallait choisir deux fois. */
  if (suite && !(suite.tagName === 'SELECT' && matchMedia('(pointer:coarse)').matches)) suite.focus({ preventScroll: true });
}

function bulle(texte, action) {
  const b = $('bulle'); b.textContent = texte; (feuilles.at(-1) || document.body).append(b);
  if (action) b.append(el('button', { type: 'button', onclick: action.f }, action.t));
  b.className = 'vu'; clearTimeout(bulle.m); if (!action || action.duree) bulle.m = setTimeout(() => { b.className = ''; }, action?.duree || 3000);
}

/* ---------- Feuilles et questions ---------- */
const feuilles = [];
function feuille(titre, { fermer = 'Terminé', valider, classe = '', apres } = {}) {
  const f = el('dialog', { className: classe, 'aria-label': titre }), corps = el('div', { className: 'corps' });
  const fin = () => f.close();
  const ok = valider && bouton('Enregistrer', () => valider(), { className: 'lien fort-texte' });
  f.append(el('header', {}, bouton(fermer, fin, { className: 'lien' }), el('strong', {}, titre), ok || el('span')), corps);
  f.onclose = () => { feuilles.splice(feuilles.indexOf(f), 1); if (f.contains($('bulle'))) { $('bulle').className = ''; document.body.append($('bulle')); } f.remove(); apres?.(); afficher(); };
  document.body.append(f); feuilles.push(f); f.showModal(); return { corps, fin, ok };
}
function demander(titre, message, oui, danger = true) {
  return new Promise((reponse) => {
    let r = false; const f = el('dialog', { className: 'question', role: 'alertdialog', 'aria-label': titre });
    f.append(el('strong', {}, titre), el('p', {}, message), bouton(oui, () => { r = true; f.close(); }, { className: danger ? 'danger' : 'fort' }), bouton('Annuler', () => f.close()));
    f.onclose = () => { feuilles.splice(feuilles.indexOf(f), 1); f.remove(); reponse(r); };
    document.body.append(f); feuilles.push(f); f.showModal(); f.lastChild.focus();
  });
}
const supprimerProduit = async (p) => {
  if (!await demander('Supprimer ce produit ?', `« ${p.nom} » disparaîtra pour de bon : liste, placards et plats qui l'utilisent.`, 'Supprimer')) return false;
  L.supprimerProduit(d, p.id); changer(); return true;
};

/* ---------- Courses ---------- */
function ecranCourses() {
  if (!d.enseignes.some((e) => e.id === magasin)) magasin = null;
  const besoins = L.besoins(d), liste = parNom(d.produits.filter((p) => L.estDansListe(p, besoins)));
  const autres = liste.filter((p) => !L.seVoit(p, magasin)).length, pris = liste.filter((p) => p.pris), restants = liste.filter((p) => !p.pris);
  const attendus = liste.filter((p) => p.pris || p.nombre > 0), texte = L.texteAPartager(liste, d.enseignes), ligne = (p) => ligneCourse(p, besoins.get(p.id) || []);
  const partager = boutonIcone('partager', 'Partager la liste', async () => {
    if (!await envoyer({ title: 'Liste de courses', text: texte }, 'Liste copiée')) return;
    const avant = L.viderCompteurs(liste); changer();
    bulle(navigator.share ? 'Liste partagée, compteurs à 0' : 'Liste copiée, compteurs à 0', { t: 'Annuler', duree: 10000, f: () => { L.remettreCompteurs(d, avant); changer(); bulle('Compteurs rétablis'); } });
  }); partager.disabled = !texte;
  return [
    entete('Courses', partager, boutonIcone('plus', 'Ajouter un produit', feuilleAjout)),
    attendus.length > 0 && el('div', { className: 'avance' }, el('strong', {}, `${pris.length} sur ${attendus.length} dans le chariot`), el('progress', { max: attendus.length, value: pris.length, 'aria-label': 'Produits dans le chariot' })),
    el('div', { className: 'magasin' }, champ('Magasin', choix(optionsEnseigne('Toutes les enseignes'), magasin || '', (v) => { magasin = v || null; try { sessionStorage.setItem('courses-premium.magasin', v); } catch { /* idem */ } afficher(); }, { k: 'Magasin' })),
      boutonIcone('magasin', 'Gérer les enseignes', feuilleEnseignes)),
    restants.length > 0 && el('p', { className: 'note' }, 'Touchez « + g, kg, L, pack, pièce » pour noter une quantité. Glisser le produit vers la droite marche aussi.'),
    autres > 0 && el('p', { className: 'note' }, autres === 1 ? '1 produit est prévu dans une autre enseigne, indiquée en rouge.' : `${autres} produits sont prévus dans d'autres enseignes, indiquées en rouge.`),
    !liste.length && el('p', { className: 'vide' }, el('strong', {}, 'Rien à acheter'), 'Indiquez ce qui manque dans Placards, prévoyez vos repas dans Menus, ou touchez le micro et dites par exemple « Carrefour, pain, lait ».'),
    ...RAYONS.map((r) => { const l = restants.filter((p) => p.rayon === r.id); return l.length > 0 && blocRayon(r, l.map(ligne)); }),
    pris.length > 0 && bloc('Déjà pris', pris.map(ligne), 'pris'),
    pris.length > 0 && el('div', { className: 'fin' }, bouton("J'ai fini mes courses", async () => {
      const m = "Ils seront notés « J'en ai »." + (restants.length ? ` Les produits non pris restent sur la liste (${restants.length}), avec une quantité remise à 0.` : '');
      if (await demander('Ranger les produits pris ?', m, 'Ranger dans mes placards', false)) { L.terminer(liste); changer(); }
    }, { className: 'fort' })),
  ];
}
function ligneCourse(p, besoins) {
  const jour = (r) => dateDe(r.jour).toLocaleDateString('fr-FR', { weekday: 'short' });
  const c = el('button', { type: 'button', className: 'cocher', role: 'checkbox', 'aria-checked': String(p.pris), k: 'course ' + p.id, onclick: () => { p.pris = !p.pris; navigator.vibrate?.(10); changer(); } },
    el('span', { className: 'rond' }, p.pris && icone('coche')),
    el('span', {}, el('span', { className: 'nom' }, p.pris && p.nombre > 1 ? `${p.nom} × ${p.nombre}` : p.nom), p.pris && p.quantite && el('b', {}, p.quantite),
      besoins.length > 0 && el('small', {}, 'Pour : ' + besoins.map((b) => `${b.plat.nom} (${jour(b.repas)})`).join(', '))));
  const retirer = async () => {
    const menu = besoins.length > 0;
    if (await demander('Enlever de la liste ?', menu ? `« ${p.nom} » est prévu dans un menu : il sera noté « J'en ai ».` : `« ${p.nom} » reste dans vos placards.`, 'Enlever')) { L.retirer(p, menu); changer(); }
  };
  const haut = el('div', { className: 'rang' }, c, boutonIcone('points', 'Plus de choix pour ' + p.nom, () => feuilleActions(p)), boutonIcone('corbeille', 'Enlever ' + p.nom, retirer, 'rouge'));
  if (p.pris) return glissiere(p, haut);
  const vert = !magasin || L.estChoisi(p, magasin);
  const s = choix(optionsEnseigne("N'importe où"), p.enseigne || '', (v) => { p.enseigne = v || null; changer(); }, { className: 'enseigne ' + (vert ? 'vert' : 'rouge'), 'aria-label': 'Enseigne de ' + p.nom, k: 'enseigne ' + p.id });
  const regler = (n) => () => { L.regler(p, n, magasin); changer(); };
  const moins = boutonIcone('moins', 'Moins de ' + p.nom, regler(-1)), plus = boutonIcone('plus', 'Plus de ' + p.nom, regler(1)); moins.disabled = p.nombre <= 0; plus.disabled = p.nombre >= L.MAX;
  const mesureDite = p.quantite || (p.nombre > 1 ? `${p.nombre} pièces` : '');
  const poids = el('button', { type: 'button', className: 'poids' + (mesureDite ? ' mis' : ''), k: 'poids ' + p.id, 'aria-label': `Poids, volume, packs ou pièces de ${p.nom}` + (mesureDite ? ` : ${mesureDite}` : ''), onclick: () => feuilleProduit(p, true) }, mesureDite || '+ g, kg, L, pack, pièce');
  return glissiere(p, haut, poids, el('div', { className: 'rang bas' }, s, el('div', { className: 'nombre' }, moins, el('output', { 'aria-label': `Quantité de ${p.nom} : ${p.nombre}` }, String(p.nombre)), plus)));
}
/* Glisser une ligne vers la droite ouvre sa fiche. Le bouton « ⋯ » mène au même endroit. */
function glissiere(p, ...contenu) {
  const dessus = el('div', { className: 'dessus' }, contenu), boite = el('div', { className: 'glissiere' }, el('div', { className: 'dessous', 'aria-hidden': 'true' }, 'Modifier'), dessus), SEUIL = 80;
  let x0 = null, y0 = 0, dx = 0, glisse = false;
  const poser = (x) => { dessus.style.transform = x ? `translateX(${x}px)` : ''; boite.classList.toggle('pret', x >= SEUIL); };
  const lacher = () => { x0 = null; dessus.classList.remove('suit'); poser(0); };
  dessus.addEventListener('pointerdown', (e) => { glisse = false; if (!e.isPrimary || e.button || e.clientX < 20) return; x0 = e.clientX; y0 = e.clientY; dx = 0; });
  dessus.addEventListener('pointermove', (e) => {
    if (x0 === null) return; dx = e.clientX - x0;
    if (!glisse) {
      if (Math.abs(e.clientY - y0) > 10 || dx < -10) { x0 = null; return; }
      if (dx < 10) return;
      glisse = true; dessus.classList.add('suit'); try { dessus.setPointerCapture(e.pointerId); } catch { /* doigt déjà levé */ }
    }
    poser(Math.min(Math.max(dx, 0), 130));
  });
  dessus.addEventListener('pointerup', () => { const oui = x0 !== null && glisse && dx >= SEUIL; lacher(); if (oui) feuilleProduit(p); });
  dessus.addEventListener('pointercancel', lacher);
  /* iPhone : une fois le glissement commencé, la page ne doit plus bouger. */
  dessus.addEventListener('touchmove', (e) => { if (glisse && x0 !== null && e.cancelable) e.preventDefault(); }, { passive: false });
  /* La fin d'un glissement ne doit ni cocher ni enlever le produit. */
  dessus.addEventListener('click', (e) => { if (glisse) { e.preventDefault(); e.stopPropagation(); glisse = false; } }, true);
  return boite;
}
function feuilleActions(p) {
  const f = feuille(p.nom, { fermer: 'Fermer' });
  f.corps.append(el('div', { className: 'pile' }, bouton("J'en ai déjà", () => { L.declarer(p, 'enStock'); changer(); f.fin(); }), bouton('Modifier le produit', () => { f.fin(); feuilleProduit(p); })));
}
function feuilleAjout() {
  selecteur('Ajouter à la liste', (p) => p.aAcheter, (p) => { p.aAcheter = !p.aAcheter; L.oublierZero(p); if (p.aAcheter) L.attribuer(p, magasin); garder(); }, { suppression: true });
}
function feuilleEnseignes() {
  const f = feuille('Enseignes'), nom = el('input', { placeholder: 'Nom du magasin', 'aria-label': 'Nom du magasin', maxLength: 40, autocomplete: 'off' }), err = el('p', { className: 'erreur', role: 'alert' }), liste = el('div');
  const montrer = () => remplir(liste, d.enseignes.length > 0 && bloc('Mes enseignes', parNom(d.enseignes).map((e) => el('div', { className: 'rang' }, el('span', { className: 'texte' }, e.nom), boutonIcone('corbeille', 'Supprimer ' + e.nom, async () => {
    if (await demander('Supprimer cette enseigne ?', `Les produits de « ${e.nom} » sont gardés et passent à « N'importe où ».`, 'Supprimer')) { L.supprimerEnseigne(d, e.id); changer(); montrer(); }
  }, 'rouge')))));
  const form = el('form', { className: 'ajout', onsubmit: (ev) => {
    ev.preventDefault(); const n = nom.value.trim(); err.textContent = ''; if (!n) return;
    if (d.enseignes.some((e) => L.normaliser(e.nom) === L.normaliser(n))) { err.textContent = 'Cette enseigne existe déjà.'; return; }
    d.enseignes.push({ id: L.nouvelId(), nom: n }); nom.value = ''; changer(); montrer();
  } }, nom, el('button', { className: 'fort' }, 'Ajouter'));
  f.corps.append(form, err, liste); montrer();
}

/* ---------- Dictée ---------- */
/* Sur iPhone et iPad, la dictée du navigateur peut démarrer sans jamais répondre, surtout hors de Safari : on passe par le micro du clavier. */
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const Ecoute = !IOS && (window.SpeechRecognition || window.webkitSpeechRecognition);
const ATTENTE = 8000;
const PANNES = {
  'not-allowed': "Le micro n'est pas autorisé.", 'service-not-allowed': "La dictée n'est pas disponible ici.", 'audio-capture': 'Aucun micro trouvé.',
  network: 'La dictée a besoin du réseau.', 'no-speech': "Je n'ai rien entendu.", 'language-not-supported': "Le français n'est pas disponible pour la dictée.",
};
const SECOURS = ' Touchez la zone de texte et utilisez le micro du clavier, ou écrivez.';
function feuilleDictee() {
  let session = null, vus = [], garde = 0;
  const exclus = new Set(), arreter = (message) => { const s = session; session = null; clearTimeout(garde); try { s?.abort(); } catch { /* déjà arrêtée */ } montrerEtat(message); };
  const f = feuille('Dicter mes courses', { fermer: 'Annuler', classe: 'dictee', apres: () => { arreter(); visualViewport?.removeEventListener('resize', caler); visualViewport?.removeEventListener('scroll', caler); } });
  const etat = el('p', { className: 'etat', role: 'status' }), micro = el('button', { type: 'button', className: 'micro', onclick: () => (session ? arreter() : ecouter()) });
  const texte = el('textarea', { rows: 2, placeholder: 'Carrefour, pain, deux laits, Lidl, tomates…', 'aria-label': 'Ce que vous avez dit', maxLength: 20000, autocomplete: 'off', oninput: () => { if (session) arreter(); lire(); } });
  /* Les conversations autour du téléphone ne s'affichent pas : le texte entendu est masqué, seuls les produits reconnus se voient. */
  let masque = IOS || !!Ecoute, clavier = false;
  const voile = el('p', { className: 'voile', 'aria-hidden': 'true' }, ''), saisie = el('div', { className: 'saisie' }, texte, voile);
  const montrerTexte = bouton('', () => { masque = !masque; lire(); if (!masque) texte.focus(); });
  /* Écrire au lieu de parler : on coupe l'écoute, le texte tapé reste visible. Le curseur est posé pendant l'appui, sinon l'iPhone n'ouvre pas le clavier. */
  const ecrire = bouton('⌨️ Écrire au clavier', () => { clavier = true; masque = false; scene.classList.add('petite'); arreter(); lire(); texte.blur(); texte.focus(); });
  /* Au clavier, les produits sont proposés dès la première lettre. Un appui complète le mot, sans fermer le clavier. */
  const propositions = el('div', { className: 'propositions', role: 'group', 'aria-label': 'Propositions', onmousedown: (e) => e.preventDefault() });
  function proposer() {
    const fin = texte.selectionStart ?? texte.value.length, { debut, noms } = masque || session ? { noms: [] } : Dictee.suggerer(texte.value.slice(0, fin), d);
    propositions.replaceChildren(...noms.map((nom) => bouton(nom, () => {
      const avant = texte.value.slice(0, debut) + nom + ', ', v = Dictee.index(d).get(Dictee.cle(nom));
      texte.value = avant + texte.value.slice(fin).replace(/^[\s,]+/, ''); exclus.delete(v?.id || Dictee.cle(nom));
      texte.focus(); texte.setSelectionRange(avant.length, avant.length); lire();
    })));
    propositions.hidden = !noms.length; return noms.length > 0;
  }
  const vu = el('div'), valider = bouton('Ajouter', () => { Dictee.ajouter(d, vus, magasin); const n = vus.length; onglet = 'courses'; garder(); f.fin(); bulle(n > 1 ? `${n} produits ajoutés` : '1 produit ajouté'); }, { className: 'fort' });
  /* Le clavier recouvre le bas de l'écran : la feuille s'arrête juste au-dessus. */
  function caler() { const v = visualViewport; f.corps.parentNode.style.setProperty('--clavier', Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)) + 'px'); }
  function montrerEtat(message) {
    micro.replaceChildren(icone(session ? 'stop' : 'micro')); micro.classList.toggle('ecoute', !!session); micro.setAttribute('aria-label', session ? "Arrêter l'écoute" : 'Parler');
    if (clavier && !session && !message) { etat.textContent = 'Écrivez les premières lettres.'; return; }
    if (IOS) { etat.textContent = 'Touchez le micro 🎤 du clavier, puis parlez.'; return; }
    etat.textContent = message || (session ? 'Je vous écoute…' : texte.value ? 'Touchez le micro pour continuer.' : 'Touchez le micro et parlez.');
  }
  /* Ce que montre la case : les courses comprises, magasin par magasin, jamais la phrase entendue. */
  function resume(dernier) {
    const groupes = new Map();
    for (const a of vus) { const m = a.enseigne?.nom || ''; groupes.set(m, [...(groupes.get(m) || []), a.nom + (a.quantite ? ` ${a.quantite}` : a.nombre > 1 ? ` × ${a.nombre}` : '')]); }
    if (dernier && !groupes.has(dernier.nom)) groupes.set(dernier.nom, []);
    return [...groupes].map(([m, l]) => (m ? m + ' : ' : '') + (l.join(', ') || '…')).join(' · ') || 'Dites un magasin ou un produit…';
  }
  function lire() {
    const r = Dictee.analyser(texte.value, d), enCours = proposer(); vus = r.articles.filter((a) => !exclus.has(a.cle));
    remplir(vu, vus.length > 0 && el('ul', {}, vus.map((a) => { const x = RAYONS.find((y) => y.id === a.rayon), lieu = a.enseigne?.nom || (magasin && !d.produits.find((p) => p.id === a.id)?.enseigne ? nomEnseigne(magasin) : '');
      return el('li', { className: 'rang' }, el('div', { className: 'reconnu' }, pastille(x), el('span', {}, el('span', { className: 'nom' }, a.nom + (a.quantite ? `, ${a.quantite}` : a.nombre > 1 ? ` × ${a.nombre}` : '')), el('small', {}, x.titre + (lieu ? ' · ' + lieu : '')))),
        boutonIcone('corbeille', 'Ne pas ajouter ' + a.nom, () => { exclus.add(a.cle); lire(); }, 'rouge')); })),
      texte.value.trim() && !vus.length && !enCours && el('p', { className: 'note' }, 'Aucun produit reconnu pour le moment.'),
      !masque && !enCours && r.ignores.length > 0 && el('p', { className: 'note' }, 'Mots ignorés : ' + r.ignores.join(', ')));
    voile.textContent = resume(r.magasin); saisie.classList.toggle('masque', masque && texte.value !== ''); voile.scrollTop = voile.scrollHeight; montrerTexte.textContent = masque ? 'Voir ou corriger le texte' : 'Masquer le texte'; montrerTexte.hidden = !texte.value.trim();
    valider.disabled = !vus.length; valider.textContent = vus.length > 1 ? `Ajouter ${vus.length} produits` : vus.length ? 'Ajouter 1 produit' : 'Ajouter';
  }
  function ecouter() {
    if (clavier) { clavier = false; masque = IOS || !!Ecoute; scene.classList.toggle('petite', IOS); lire(); }
    if (IOS) { texte.focus(); montrerEtat(); return; }
    if (!Ecoute) { montrerEtat("Ce navigateur ne propose pas la dictée." + SECOURS); return; }
    const s = new Ecoute(), debut = texte.value.trim(); let panne = '';
    s.lang = 'fr-FR'; s.continuous = true; s.interimResults = true; exclus.clear();
    s.onresult = (e) => { if (session !== s) return; clearTimeout(garde); texte.value = [debut, ...Array.from(e.results, (r) => r[0].transcript.trim())].filter(Boolean).join(', '); lire(); };
    s.onerror = (e) => { panne = e.error === 'aborted' ? '' : (PANNES[e.error] || "La dictée s'est arrêtée.") + SECOURS; };
    s.onend = () => { if (session !== s) return; session = null; clearTimeout(garde); montrerEtat(panne); };
    session = s; garde = setTimeout(() => { if (session === s) arreter("Je n'entends rien." + SECOURS); }, ATTENTE);
    try { s.start(); montrerEtat(); } catch { session = null; clearTimeout(garde); montrerEtat("La dictée n'a pas démarré." + SECOURS); }
  }
  const scene = el('div', { className: IOS ? 'scene petite' : 'scene' }, micro, etat, ecrire);
  f.corps.append(scene, saisie, propositions, vu, montrerTexte, el('p', { className: 'note' }, "Dites le magasin, puis les produits." + (IOS ? '' : ' La voix est transcrite par le service de dictée du navigateur (Apple ou Google).')));
  f.corps.after(el('footer', {}, valider)); lire(); visualViewport?.addEventListener('resize', caler); visualViewport?.addEventListener('scroll', caler); ecouter(); if (!session && !etat.textContent) montrerEtat();
}

/* ---------- Choisir ou modifier un produit ---------- */
function selecteur(titre, estChoisi, basculer, { suppression = false, apres } = {}) {
  const f = feuille(titre, { apres }), q = el('input', { type: 'search', placeholder: 'Chercher ou créer un produit', 'aria-label': 'Chercher ou créer un produit', autocomplete: 'off', maxLength: 80 }), liste = el('div');
  let rayon = 'autres';
  const montrer = () => {
    const r = L.normaliser(q.value), tous = parNom(d.produits).filter((p) => !r || L.normaliser(p.nom).includes(r)), nom = q.value.trim();
    remplir(liste,
      r && !existe(nom) && el('section', {}, el('h2', {}, 'Nouveau produit'), el('div', { className: 'carte' }, champ('Rayon', choix(optionsRayon, rayon, (v) => { rayon = v; })),
        bouton(`Créer et ajouter « ${nom} »`, () => { const p = L.produit(nom, rayon); d.produits.push(p); garder(); basculer(p); q.value = ''; montrer(); }, { className: 'fort' }))),
      RAYONS.map((x) => { const l = tous.filter((p) => p.rayon === x.id); return l.length > 0 && blocRayon(x, l.map((p) => {
        const oui = estChoisi(p);
        return el('div', { className: 'rang' }, el('button', { type: 'button', className: 'prendre', 'aria-pressed': String(oui), k: 'choix ' + p.id, onclick: () => { basculer(p); montrer(); } }, el('span', {}, p.nom), el('span', { className: 'rond' + (oui ? ' oui' : '') }, icone(oui ? 'coche' : 'plus'))),
          suppression && boutonIcone('corbeille', 'Supprimer ' + p.nom, async () => { if (await supprimerProduit(p)) montrer(); }, 'rouge'));
      })); }));
  };
  q.oninput = montrer; f.corps.append(el('div', { className: 'cherche' }, q), liste); montrer();
}
/* p = null : nouveau produit. */
function feuilleProduit(p, versPoids = false) {
  const v = p || L.produit(''), err = el('p', { className: 'erreur', role: 'alert' });
  let rayon = v.rayon, enseigne = v.enseigne || '', n = v.nombre;
  /* « pièce » = le nombre à acheter, le même que celui des boutons − et + de la liste. */
  const PIECE = 'pièce', lue = L.lireQuantite(v.quantite), enPieces = !lue.mesure && n > 1; let unite = enPieces ? PIECE : lue.unite || (rayon === 'boissons' ? 'L' : rayon === 'fruitsLegumes' ? 'kg' : 'g');
  const mesure = el('input', { value: enPieces ? String(n) : lue.mesure, placeholder: '0', inputMode: 'decimal', autocomplete: 'off', maxLength: 7 }), unites = el('div');
  const montrerUnites = () => { ligneNombre.hidden = unite === PIECE; remplir(unites, segments([...UNITES_MESURE, PIECE].map((u) => [u, u]), unite, (u) => { if (unite === PIECE && u !== PIECE) { n = 1; compte.textContent = n; } unite = u; montrerUnites(); })); };
  const nom = el('input', { value: v.nom, placeholder: 'Nom du produit', autocomplete: 'off', maxLength: 80 }), quantite = el('input', { value: lue.reste, placeholder: 'bio, en promo…', autocomplete: 'off', maxLength: 40 });
  const f = feuille(p ? 'Produit' : 'Nouveau produit', { fermer: 'Annuler', valider: () => {
    if (!nom.value.trim()) { err.textContent = 'Écrivez un nom.'; return; }
    if (existe(nom.value, v.id)) { err.textContent = 'Un produit porte déjà ce nom.'; return; }
    const m = mesure.value.trim().replace('.', ',') || (p && unite === 'pack' ? '1' : '');
    if (m && !/^\d+(,\d+)?$/.test(m)) { err.textContent = 'Quantité : écrivez un nombre, par exemple 500 ou 1,5.'; f.corps.scrollTop = 0; return; }
    const pieces = p && unite === PIECE; if (pieces && m && !(/^\d+$/.test(m) && +m >= 1 && +m <= L.MAX)) { err.textContent = `Pièces : écrivez un nombre entier, de 1 à ${L.MAX}.`; f.corps.scrollTop = 0; return; }
    if (p && unite === 'pack' && !/^[1-9]\d*$/.test(m)) { err.textContent = 'Packs : écrivez un nombre entier, à partir de 1.'; f.corps.scrollTop = 0; return; }
    if (pieces) n = Number(m) || 1;
    Object.assign(v, { nom: nom.value.trim(), rayon, enseigne: enseigne || null, nombre: n, quantite: L.ecrireQuantite(pieces ? '' : m, unite, quantite.value.trim()) }); if (!p) d.produits.push(v); garder(); f.fin();
  } });
  const compte = el('output', {}, String(n)), pas = (e) => () => { n = Math.min(Math.max(n + e, 0), L.MAX); compte.textContent = n; };
  const fiche = el('div', { className: 'carte' }, champ('Nom', nom), champ('Rayon', choix(optionsRayon, rayon, (x) => { rayon = x; })), champ('Enseigne', choix(optionsEnseigne("N'importe où"), enseigne, (x) => { enseigne = x; })));
  const ligneNombre = el('div', { className: 'champ' }, el('span', {}, 'Nombre'), el('div', { className: 'nombre' }, boutonIcone('moins', 'Moins', pas(-1)), compte, boutonIcone('plus', 'Plus', pas(1))));
  f.corps.append(err); montrerUnites();
  if (p) f.corps.append(el('h2', {}, 'Quantité à acheter'), el('div', { className: 'carte' }, champ('Quantité', mesure), unites, ligneNombre, champ('Précision', quantite)), el('h2', {}, 'Produit'));
  f.corps.append(fiche); if (versPoids) { mesure.focus(); mesure.select(); }
}

/* ---------- Placards ---------- */
const boutonsStock = (p, choisir) => el('div', { className: 'stocks', role: 'group', 'aria-label': p.nom }, STOCKS.map(([s, t]) => bouton(t, () => choisir(s), { className: s, 'aria-pressed': String(p.stock === s), 'aria-label': `${p.nom} : ${t}`, k: s + ' ' + p.id })));
function ecranPlacards() {
  const r = L.normaliser(recherche), liste = el('div');
  const montrer = () => {
    const n = L.normaliser(recherche), tous = parNom(d.produits).filter((p) => (filtre === 'tout' || (filtre === 'aliments') === RAYONS.find((x) => x.id === p.rayon).aliment) && (!n || L.normaliser(p.nom).includes(n)));
    remplir(liste, !tous.length && el('p', { className: 'vide' }, 'Aucun produit trouvé.'), RAYONS.map((x) => { const l = tous.filter((p) => p.rayon === x.id); return l.length > 0 && blocRayon(x, l.map((p) => [
      el('div', { className: 'rang' }, el('span', { className: 'texte' }, el('b', {}, p.nom), p.aAcheter && el('span', { className: 'puce' }, 'sur la liste')), boutonIcone('points', 'Modifier ' + p.nom, () => feuilleProduit(p)), boutonIcone('corbeille', 'Supprimer ' + p.nom, () => supprimerProduit(p), 'rouge')),
      boutonsStock(p, (s) => { L.declarer(p, s); changer(); })])); }));
  };
  const q = el('input', { type: 'search', value: recherche, placeholder: 'Chercher un produit', 'aria-label': 'Chercher un produit', autocomplete: 'off', k: 'recherche', oninput: () => { recherche = q.value; montrer(); } });
  montrer();
  return [entete('Placards', boutonIcone('plus', 'Nouveau produit', () => feuilleProduit(null))), el('div', { className: 'cherche' }, q), segments([['tout', 'Tout'], ['aliments', 'Aliments'], ['maison', 'Maison']], filtre, (v) => { filtre = v; afficher(); }),
    !r && el('p', { className: 'note' }, '« Bientôt fini » et « Plus » ajoutent le produit à la liste de courses.'), liste];
}

/* ---------- Menus ---------- */
const dateDe = (iso) => { const [a, m, j] = iso.split('-').map(Number); return new Date(a, m - 1, j); };
function ecranMenus() {
  const auj = L.iso(new Date());
  return [entete('Menus'), segments([[0, 'Cette semaine'], [1, 'Semaine prochaine']], semaine, (v) => { semaine = v; afficher(); }), el('p', { className: 'note' }, "Les ingrédients que vous n'avez pas partent sur la liste de courses."),
    ...L.semaine(semaine).map((j) => {
      const iso = L.iso(j), t = j.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
      return bloc(iso === auj ? "Aujourd'hui, " + t : t[0].toUpperCase() + t.slice(1), MOMENTS.map(([m, titre]) => {
        const r = d.repas.find((x) => x.jour === iso && x.moment === m), plat = r && d.plats.find((x) => x.id === r.plat);
        return el('button', { type: 'button', className: 'repas', k: iso + m, onclick: () => (r ? feuilleRepas(r, plat) : feuilleChoixPlat(iso, m)) }, el('span', {}, titre), el('span', { className: plat ? '' : 'vert' }, plat ? plat.nom : 'Choisir un plat'));
      }), iso < auj ? 'passe' : '');
    })];
}
function feuilleChoixPlat(jour, moment) {
  const f = feuille('Choisir un plat', { fermer: 'Annuler' }), q = el('input', { type: 'search', placeholder: 'Chercher un plat', 'aria-label': 'Chercher un plat', autocomplete: 'off' }), liste = el('div');
  const montrer = () => {
    const l = parNom(d.plats).filter((x) => L.normaliser(x.nom).includes(L.normaliser(q.value)));
    remplir(liste, l.length > 0 && bloc('', l.map((x) => el('button', { type: 'button', className: 'repas', onclick: () => { d.repas.push({ id: L.nouvelId(), jour, moment, plat: x.id }); garder(); f.fin(); } }, x.nom))));
  };
  q.oninput = montrer; f.corps.append(el('div', { className: 'cherche' }, q), bouton('Nouveau plat', () => feuillePlat(null, montrer), { className: 'large' }), liste); montrer();
}
function feuilleRepas(r, plat) {
  const f = feuille(plat.nom), liste = el('div');
  const montrer = () => { const l = parNom(d.produits.filter((p) => plat.ingredients.includes(p.id))); remplir(liste, l.length > 0 && bloc('Que vous reste-t-il ?', l.map((p) => [el('div', { className: 'rang' }, el('b', { className: 'texte' }, p.nom)),
    /* Ici on ne force pas l'achat : seul un menu à venir le réclamera. */
    boutonsStock(p, (s) => { p.stock = s; if (s === 'enStock') { p.aAcheter = false; p.pris = false; } else L.oublierZero(p); garder(); montrer(); })]))); };
  f.corps.append(liste, el('p', { className: 'note' }, "À mettre à jour après le repas. Ce qui manque sera acheté si un repas à venir en a besoin."), bouton('Retirer du menu', async () => {
    if (await demander('Retirer ce repas du menu ?', "Le plat reste enregistré dans l'onglet Plats.", 'Retirer')) { d.repas = d.repas.filter((x) => x !== r); garder(); f.fin(); }
  }, { className: 'large danger' })); montrer();
}

/* ---------- Plats ---------- */
function ecranPlats() {
  const noms = (x) => parNom(d.produits.filter((p) => x.ingredients.includes(p.id))).map((p) => p.nom).join(', ');
  return [entete('Plats', boutonIcone('plus', 'Nouveau plat', () => feuillePlat(null))),
    d.plats.length ? bloc('', parNom(d.plats).map((x) => el('div', { className: 'rang' }, el('button', { type: 'button', className: 'plat', k: 'plat ' + x.id, onclick: () => feuillePlat(x) }, el('b', {}, x.nom), el('small', {}, noms(x) || 'Aucun ingrédient')),
      boutonIcone('corbeille', 'Supprimer ' + x.nom, async () => { if (await demander('Supprimer ce plat ?', `« ${x.nom} » disparaîtra aussi des menus où il est prévu.`, 'Supprimer')) { L.supprimerPlat(d, x.id); changer(); } }, 'rouge'))))
      : el('p', { className: 'vide' }, el('strong', {}, 'Aucun plat'), 'Touchez + pour enregistrer un plat et ses ingrédients.')];
}
function feuillePlat(plat, apres) {
  let ing = [...(plat?.ingredients || [])]; const err = el('p', { className: 'erreur', role: 'alert' }), liste = el('div');
  const nom = el('input', { value: plat?.nom || '', placeholder: 'Nom du plat', autocomplete: 'off', maxLength: 80 });
  const basculer = (p) => { ing = ing.includes(p.id) ? ing.filter((i) => i !== p.id) : [...ing, p.id]; };
  const montrer = () => { const l = parNom(d.produits.filter((p) => ing.includes(p.id))); remplir(liste, l.length > 0 && bloc('Ingrédients', l.map((p) => el('div', { className: 'rang' }, el('span', { className: 'texte' }, p.nom), boutonIcone('moins', 'Enlever ' + p.nom, () => { basculer(p); montrer(); }, 'rouge'))))); };
  const f = feuille(plat ? 'Modifier le plat' : 'Nouveau plat', { fermer: 'Annuler', apres, valider: () => {
    if (!nom.value.trim()) { err.textContent = 'Écrivez un nom.'; return; }
    const x = plat || { id: L.nouvelId() }; x.nom = nom.value.trim(); x.ingredients = ing; if (!plat) d.plats.push(x); garder(); f.fin();
  } });
  f.corps.append(err, el('div', { className: 'carte' }, champ('Nom', nom)), liste, bouton('Ajouter des ingrédients', () => selecteur('Ingrédients', (p) => ing.includes(p.id), basculer, { apres: montrer }), { className: 'large' })); montrer();
}

/* ---------- Partage, sauvegarde ---------- */
/* Vrai si l'envoi a eu lieu, faux s'il a été annulé ou a échoué. */
async function envoyer(quoi, copie) {
  try { if (navigator.share) await navigator.share(quoi); else { await navigator.clipboard.writeText(quoi.text || quoi.url); bulle(copie); } return true; } catch (e) { if (e.name !== 'AbortError') bulle('Envoi impossible'); return false; }
}
async function sauvegarder() {
  const f = new File([JSON.stringify(d, null, 1)], `courses-premium-sauvegarde-${L.iso(new Date())}.json`, { type: 'application/json' });
  try { if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; }
  const a = el('a', { href: URL.createObjectURL(f), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function restaurer(fichier) {
  let x = null; try { x = L.verifier(JSON.parse(await fichier.text())); } catch { /* pas une sauvegarde */ }
  if (!x) return bulle("Ce fichier n'est pas une sauvegarde de l'appli");
  if (await demander('Remplacer toutes les données ?', 'La liste, les placards, les menus et les plats de ce téléphone seront remplacés par ceux de la sauvegarde.', 'Remplacer')) { d = x; changer(); bulle('Restauré'); }
}
function feuillePlus() {
  const f = feuille("L'appli"), fichier = el('input', { type: 'file', accept: 'application/json,.json', onchange: async () => { if (fichier.files[0]) await restaurer(fichier.files[0]); fichier.value = ''; } });
  f.corps.append(el('div', { className: 'pile' }, bouton("Partager l'appli", () => envoyer({ title: document.title, url: location.origin + location.pathname }, 'Lien copié')), bouton('Sauvegarder mes données', sauvegarder), el('label', { className: 'bouton' }, 'Restaurer une sauvegarde', fichier)),
    el('p', { className: 'note' }, "Vos données restent sur ce téléphone et ne sont pas partagées avec vos proches. Elles sont perdues si l'appli est effacée : pensez à les sauvegarder."));
}

/* ---------- Page ---------- */
const entete = (titre, ...boutons) => el('header', { className: 'titre' }, el('h1', {}, titre), ...boutons, boutonIcone('points', "Sauvegarde et partage de l'appli", feuillePlus));
const ECRANS = { courses: ['Courses', ecranCourses], placards: ['Placards', ecranPlacards], menus: ['Menus', ecranMenus], plats: ['Plats', ecranPlats] };
function afficher() {
  remplir($('page'), ECRANS[onglet][1]());
  const onglets = Object.entries(ECRANS).map(([id, [t]]) => el('button', { type: 'button', k: 'onglet ' + id, 'aria-current': id === onglet ? 'page' : null, onclick: () => { onglet = id; afficher(); scrollTo(0, 0); } }, icone(id), t));
  onglets.splice(2, 0, el('button', { type: 'button', className: 'dicter', k: 'dicter', 'aria-label': 'Dicter mes courses', onclick: feuilleDictee }, el('span', {}, icone('micro')), 'Dicter'));
  remplir($('onglets'), onglets);
}
try { magasin = sessionStorage.getItem('courses-premium.magasin') || null; } catch { /* idem */ }
changer();
/* Au retour sur l'appli, le jour a pu changer. Ouverte deux fois, elle relit ce que l'autre page a enregistré. */
document.addEventListener('visibilitychange', () => { if (!document.hidden && !feuilles.length) afficher(); });
addEventListener('storage', (e) => { if (e.key === CLE && e.newValue && !feuilles.length) { d = charger(); afficher(); } });

/* Hors réseau et mise à jour automatique */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const deja = !!navigator.serviceWorker.controller; let dit = false;
  navigator.serviceWorker.register('sw.js').then((r) => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (deja && !dit) { dit = true; bulle('Nouvelle version', { t: 'Afficher', f: () => location.reload() }); } });
}
