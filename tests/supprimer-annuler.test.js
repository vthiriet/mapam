// Tests de la suppression d'idées et de l'historique (annuler, rétablir).

import { test } from "node:test";
import assert from "node:assert/strict";
import { creerCarte, ideeCentrale, ajouterIdeeEnfant, supprimerIdee, modifierTexte } from "../src/carte.js";
import { creerHistorique, ajouterEtat, annuler, retablir, peutAnnuler, peutRetablir } from "../src/historique.js";

// Construit la carte : Vacances › Italie › (Rome, Florence) et Vacances › Japon,
// avec une relation Rome → Japon et une relation Japon → Vacances.
function carteVacances() {
  let carte = creerCarte("Vacances");
  const centrale = ideeCentrale(carte).id;
  const italie = ajouterIdeeEnfant(carte, centrale, "Italie");
  const rome = ajouterIdeeEnfant(italie.carte, italie.idee.id, "Rome");
  const florence = ajouterIdeeEnfant(rome.carte, italie.idee.id, "Florence");
  const japon = ajouterIdeeEnfant(florence.carte, centrale, "Japon");
  carte = {
    ...japon.carte,
    relations: [
      { id: "r1", origine: rome.idee.id, destination: japon.idee.id, libelle: "" },
      { id: "r2", origine: japon.idee.id, destination: centrale, libelle: "" },
    ],
  };
  return { carte, italie: italie.idee.id, japon: japon.idee.id };
}

test("supprimer une idée supprime toute sa descendance, et rien d'autre", () => {
  const { carte, italie } = carteVacances();
  const apres = supprimerIdee(carte, italie);
  assert.deepEqual(apres.idees.map((i) => i.texte), ["Vacances", "Japon"]);
});

test("supprimer une idée supprime les relations qui touchent sa descendance", () => {
  const { carte, italie } = carteVacances();
  const apres = supprimerIdee(carte, italie);
  assert.deepEqual(apres.relations.map((r) => r.id), ["r2"]); // r1 partait de Rome
});

test("l'idée centrale ne peut pas être supprimée", () => {
  const { carte } = carteVacances();
  assert.throws(() => supprimerIdee(carte, ideeCentrale(carte).id));
});

test("annuler remet la carte exactement dans l'état précédent", () => {
  const { carte, italie } = carteVacances();
  let h = creerHistorique(carte);
  h = ajouterEtat(h, supprimerIdee(carte, italie));
  h = annuler(h);
  assert.deepEqual(h.present, carte);
});

test("on peut annuler plusieurs fois de suite, puis tout rétablir", () => {
  const carte = creerCarte("A");
  const id = ideeCentrale(carte).id;
  const b = modifierTexte(carte, id, "B");
  const c = modifierTexte(b, id, "C");
  let h = ajouterEtat(ajouterEtat(creerHistorique(carte), b), c);
  h = annuler(annuler(h));
  assert.equal(h.present, carte);
  assert.equal(peutAnnuler(h), false);
  h = retablir(retablir(h));
  assert.equal(h.present, c);
  assert.equal(peutRetablir(h), false);
});

test("une nouvelle action après une annulation efface ce qu'on pouvait rétablir", () => {
  const carte = creerCarte("A");
  const id = ideeCentrale(carte).id;
  let h = ajouterEtat(creerHistorique(carte), modifierTexte(carte, id, "B"));
  h = annuler(h);
  h = ajouterEtat(h, modifierTexte(carte, id, "C"));
  assert.equal(peutRetablir(h), false);
});

test("annuler sans rien à annuler ne change rien", () => {
  const h = creerHistorique(creerCarte());
  assert.equal(annuler(h), h);
  assert.equal(retablir(h), h);
});
