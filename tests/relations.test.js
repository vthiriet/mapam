// Tests des relations (tâche 10).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  creerCarte,
  ideeCentrale,
  ajouterIdeeEnfant,
  supprimerIdee,
  ajouterRelation,
  trouverRelation,
  modifierLibelle,
  inverserRelation,
  supprimerRelation,
} from "../src/carte.js";

// Une carte avec l'idée centrale et deux idées enfants A et B.
function carteDeTest() {
  let carte = creerCarte("Centre");
  const centre = ideeCentrale(carte);
  const a = ajouterIdeeEnfant(carte, centre.id, "A");
  const b = ajouterIdeeEnfant(a.carte, centre.id, "B");
  return { carte: b.carte, centre, a: a.idee, b: b.idee };
}

test("ajouter une relation d'une idée vers une autre", () => {
  const { carte, a, b } = carteDeTest();
  const resultat = ajouterRelation(carte, a.id, b.id, "  explique  ");
  assert.equal(resultat.carte.relations.length, 1);
  assert.equal(resultat.relation.origine, a.id);
  assert.equal(resultat.relation.destination, b.id);
  assert.equal(resultat.relation.libelle, "explique");
  assert.equal(carte.relations.length, 0, "la carte de départ n'est pas modifiée");
});

test("une idée ne peut pas être reliée à elle-même", () => {
  const { carte, a } = carteDeTest();
  assert.throws(() => ajouterRelation(carte, a.id, a.id));
});

test("on ne peut pas relier une idée absente", () => {
  const { carte, a } = carteDeTest();
  assert.throws(() => ajouterRelation(carte, a.id, "inconnue"));
  assert.throws(() => ajouterRelation(carte, "inconnue", a.id));
});

test("la même flèche n'est pas ajoutée deux fois", () => {
  const { carte, a, b } = carteDeTest();
  const premiere = ajouterRelation(carte, a.id, b.id);
  const seconde = ajouterRelation(premiere.carte, a.id, b.id);
  assert.equal(seconde.carte, premiere.carte);
  assert.equal(seconde.relation.id, premiere.relation.id);
  // Mais la flèche dans l'autre sens est une autre relation.
  assert.equal(ajouterRelation(premiere.carte, b.id, a.id).carte.relations.length, 2);
});

test("écrire, modifier et effacer le libellé", () => {
  const { carte, a, b } = carteDeTest();
  const { carte: c1, relation } = ajouterRelation(carte, a.id, b.id);
  const c2 = modifierLibelle(c1, relation.id, "cause");
  assert.equal(trouverRelation(c2, relation.id).libelle, "cause");
  const c3 = modifierLibelle(c2, relation.id, "   ");
  assert.equal(trouverRelation(c3, relation.id).libelle, "");
  assert.equal(modifierLibelle(c3, relation.id, ""), c3, "rien ne change : même carte");
});

test("inverser échange l'origine et la destination", () => {
  const { carte, a, b } = carteDeTest();
  const { carte: c1, relation } = ajouterRelation(carte, a.id, b.id, "mène à");
  const c2 = inverserRelation(c1, relation.id);
  const inversee = trouverRelation(c2, relation.id);
  assert.equal(inversee.origine, b.id);
  assert.equal(inversee.destination, a.id);
  assert.equal(inversee.libelle, "mène à");
});

test("supprimer une relation ne touche pas aux idées", () => {
  const { carte, a, b } = carteDeTest();
  const { carte: c1, relation } = ajouterRelation(carte, a.id, b.id);
  const c2 = supprimerRelation(c1, relation.id);
  assert.equal(c2.relations.length, 0);
  assert.equal(c2.idees.length, c1.idees.length);
  assert.throws(() => supprimerRelation(c2, relation.id));
});

test("supprimer une idée supprime les relations qui la touchent", () => {
  const { carte, centre, a, b } = carteDeTest();
  let c = ajouterRelation(carte, a.id, b.id).carte;
  c = ajouterRelation(c, centre.id, a.id).carte;
  c = ajouterRelation(c, b.id, centre.id).carte;
  const apres = supprimerIdee(c, a.id);
  assert.equal(apres.relations.length, 1);
  assert.equal(apres.relations[0].origine, b.id);
});

test("la flèche part du bord de l'idée d'origine et s'arrête avant le bord de la destination", async () => {
  const { geometrieRelation } = await import("../src/affichage.js");
  const { HAUTEUR_IDEE, largeurDe } = await import("../src/carte.js");
  const origine = { texte: "Origine", parente: "p", position: { x: 0, y: 0 } };
  const destination = { texte: "Destination", parente: "p", position: { x: 400, y: 0 } };
  const LARGEUR_IDEE = largeurDe(origine);
  const { d, milieu } = geometrieRelation(origine, destination);
  const nombres = d.match(/-?\d+(\.\d+)?/g).map(Number);
  const [x1, , , , x2] = nombres;
  assert.ok(x1 >= LARGEUR_IDEE, "départ hors de l'idée d'origine");
  assert.ok(x2 <= 400 - 6 + 0.1, "arrivée avant le bord de la destination");
  assert.ok(milieu.x > LARGEUR_IDEE && milieu.x < 400, "le libellé est entre les deux idées");
  assert.notEqual(milieu.y, HAUTEUR_IDEE / 2, "la courbe est un peu bombée");
});
