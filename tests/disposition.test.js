import { test } from "node:test";
import assert from "node:assert/strict";
import { creerCarte, ajouterIdeeEnfant, ideeCentrale, trouverIdee, deplacerIdee, HAUTEUR_IDEE, rectangleDe, centreDe } from "../src/carte.js";
import { dispositionDe, harmoniser, modifierDisposition } from "../src/disposition.js";
import { versFichier, depuisFichier } from "../src/fichier.js";
import { traceBranche } from "../src/affichage.js";
import { largeurDe } from "../src/geometrie.js";

const centre = centreDe;

// Ajoute « n » idées enfants sous l'idée « idParente » et renvoie la carte et leurs identifiants.
function avecEnfants(carte, idParente, n) {
  const ids = [];
  for (let k = 0; k < n; k++) {
    const r = ajouterIdeeEnfant(carte, idParente, `Idée ${k}`);
    carte = r.carte;
    ids.push(r.idee.id);
  }
  return { carte, ids };
}

function aucunChevauchement(carte) {
  const idees = carte.idees;
  for (let i = 0; i < idees.length; i++) {
    for (let j = i + 1; j < idees.length; j++) {
      const a = rectangleDe(idees[i]);
      const b = rectangleDe(idees[j]);
      const chevauche = a.x < b.x + b.largeur && b.x < a.x + a.largeur && Math.abs(a.y - b.y) < HAUTEUR_IDEE;
      assert.ok(!chevauche, `« ${idees[i].texte} » chevauche « ${idees[j].texte} »`);
    }
  }
}

test("par défaut, l'idée centrale répartit ses enfants tout autour, les autres sur le côté", () => {
  const carte = creerCarte();
  const { carte: c2, ids } = avecEnfants(carte, ideeCentrale(carte).id, 1);
  assert.equal(dispositionDe(ideeCentrale(c2)), "autour");
  assert.equal(dispositionDe(trouverIdee(c2, ids[0])), "cote");
});

test("les nouvelles idées enfants de l'idée centrale alternent à droite et à gauche", () => {
  const carte = creerCarte();
  const centrale = ideeCentrale(carte);
  const { carte: c2, ids } = avecEnfants(carte, centrale.id, 4);
  const cx = centre(centrale).x;
  const xs = ids.map((id) => centre(trouverIdee(c2, id)).x);
  assert.ok(xs[0] > cx && xs[2] > cx, "la 1re et la 3e à droite");
  assert.ok(xs[1] < cx && xs[3] < cx, "la 2e et la 4e à gauche");
  aucunChevauchement(c2);
});

test("vingt idées enfants autour de l'idée centrale ne se chevauchent pas", () => {
  const carte = creerCarte();
  const { carte: c2 } = avecEnfants(carte, ideeCentrale(carte).id, 20);
  aucunChevauchement(c2);
});

test("les enfants d'une idée placée à gauche partent vers la gauche", () => {
  const carte = creerCarte();
  const { carte: c2, ids } = avecEnfants(carte, ideeCentrale(carte).id, 2);
  const gauche = trouverIdee(c2, ids[1]);
  const { carte: c3, ids: petits } = avecEnfants(c2, gauche.id, 2);
  for (const id of petits) assert.ok(trouverIdee(c3, id).position.x < gauche.position.x);
});

test("réharmoniser répartit autour une carte dont toutes les idées sont à droite", () => {
  let carte = creerCarte();
  const centrale = ideeCentrale(carte);
  // Une ancienne carte : 6 idées en colonne à droite.
  carte = modifierDisposition(carte, centrale.id, "cote");
  const { carte: c2, ids } = avecEnfants(carte, centrale.id, 6);
  let c3 = { ...c2, idees: c2.idees.map((i) => (i.parente === null ? { ...i, disposition: undefined } : i)) };
  c3 = harmoniser(c3, centrale.id);
  const aDroite = ids.filter((id) => centre(trouverIdee(c3, id)).x > centre(centrale).x);
  assert.equal(aDroite.length, 3);
  aucunChevauchement(c3);
  // L'idée centrale ne bouge pas.
  assert.deepEqual(ideeCentrale(c3).position, centrale.position);
});

test("réharmoniser met les idées voisines à la même distance et à écarts égaux", () => {
  let carte = creerCarte();
  const centrale = ideeCentrale(carte);
  const { carte: c2, ids } = avecEnfants(carte, centrale.id, 1);
  const { carte: c3, ids: petits } = avecEnfants(c2, ids[0], 4);
  // On dérange les idées à la main.
  let c4 = deplacerIdee(c3, petits[0], { x: 900, y: -300 });
  c4 = deplacerIdee(c4, petits[2], { x: 500, y: 40 });
  c4 = harmoniser(c4, ids[0]);
  const parente = trouverIdee(c4, ids[0]);
  const placees = petits.map((id) => trouverIdee(c4, id)).sort((a, b) => a.position.y - b.position.y);
  const xs = new Set(placees.map((i) => i.position.x));
  assert.equal(xs.size, 1, "toutes dans la même colonne");
  const ecarts = placees.slice(1).map((i, n) => i.position.y - placees[n].position.y);
  assert.equal(new Set(ecarts).size, 1, "écarts égaux");
  // Centrées sur l'idée parente.
  const milieu = (centre(placees[0]).y + centre(placees[3]).y) / 2;
  assert.equal(milieu, centre(parente).y);
  // L'ordre de haut en bas est gardé (l'idée 2 déplacée à y = 40 reste sous l'idée 1).
  assert.deepEqual(
    placees.map((i) => i.texte),
    [...petits].map((id) => trouverIdee(c4, id)).sort((a, b) => a.position.y - b.position.y).map((i) => i.texte),
  );
});

test("en disposition « autour », toutes les idées enfants sont à la même distance de l'idée centrale si elles sont peu nombreuses", () => {
  let carte = creerCarte();
  const centrale = ideeCentrale(carte);
  const { carte: c2, ids } = avecEnfants(carte, centrale.id, 2);
  const c3 = harmoniser(c2, centrale.id);
  const c = centre(centrale);
  const distances = ids.map((id) => Math.round(Math.hypot(centre(trouverIdee(c3, id)).x - c.x, centre(trouverIdee(c3, id)).y - c.y)));
  assert.equal(new Set(distances).size, 1);
});

test("réharmoniser un grand arbre ne crée aucun chevauchement", () => {
  let carte = creerCarte();
  const centrale = ideeCentrale(carte);
  let r = avecEnfants(carte, centrale.id, 7);
  carte = r.carte;
  for (const [n, id] of r.ids.entries()) {
    const r2 = avecEnfants(carte, id, (n % 4) + 1);
    carte = r2.carte;
    for (const petit of r2.ids.slice(0, 2)) carte = avecEnfants(carte, petit, 3).carte;
  }
  carte = modifierDisposition(carte, r.ids[0], "autour");
  carte = harmoniser(carte, centrale.id);
  aucunChevauchement(carte);
});

test("choisir « sur le côté » pour l'idée centrale met toutes ses idées enfants à droite", () => {
  const carte = creerCarte();
  const centrale = ideeCentrale(carte);
  const { carte: c2, ids } = avecEnfants(carte, centrale.id, 5);
  const c3 = modifierDisposition(c2, centrale.id, "cote");
  assert.equal(ideeCentrale(c3).disposition, "cote");
  const xs = new Set(ids.map((id) => trouverIdee(c3, id).position.x));
  assert.equal(xs.size, 1);
  assert.ok([...xs][0] > centrale.position.x + rectangleDe(centrale).largeur);
  assert.throws(() => modifierDisposition(c3, centrale.id, "spirale"));
});

test("réharmoniser ne touche pas aux idées hors de la descendance", () => {
  const carte = creerCarte();
  const centrale = ideeCentrale(carte);
  const { carte: c2, ids } = avecEnfants(carte, centrale.id, 2);
  const { carte: c3 } = avecEnfants(c2, ids[0], 3);
  const autre = trouverIdee(c3, ids[1]).position;
  const c4 = harmoniser(deplacerIdee(c3, ids[0], { x: 300, y: 300 }), ids[0]);
  assert.deepEqual(trouverIdee(c4, ids[1]).position, autre);
  assert.deepEqual(trouverIdee(c4, ids[0]).position, { x: 300, y: 300 });
});

test("la disposition est gardée dans le fichier .mapam, une valeur inconnue est écartée", () => {
  const carte = creerCarte();
  const centrale = ideeCentrale(carte);
  const c2 = modifierDisposition(carte, centrale.id, "cote");
  assert.equal(ideeCentrale(depuisFichier(versFichier(c2))).disposition, "cote");
  const abimee = JSON.parse(versFichier(c2));
  abimee.carte.idees[0].disposition = "spirale";
  assert.equal(ideeCentrale(depuisFichier(JSON.stringify(abimee))).disposition, undefined);
});

test("une branche part du bord tourné vers l'idée enfant", () => {
  // Des idées de même texte, donc de même largeur.
  const idee = (x, y) => ({ texte: "Une idée", parente: "p", position: { x, y } });
  const parente = idee(0, 0);
  const l = largeurDe(parente);
  assert.match(traceBranche(parente, idee(l + 80, 0)), new RegExp(`^M ${l} 24 `)); // à droite : bord droit
  assert.match(traceBranche(parente, idee(-l - 80, 0)), /^M 0 24 /); // à gauche : bord gauche
  assert.match(traceBranche(parente, idee(20, -100)), new RegExp(`^M ${l / 2} 0 `)); // au-dessus : bord du haut
});
