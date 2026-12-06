// Tests : repérer les chevauchements et les faire disparaître.

import { test } from "node:test";
import assert from "node:assert/strict";
import { creerCarte, ideeCentrale, ajouterIdeeEnfant, trouverIdee, deplacerIdee, idsDescendance, centreDe } from "../src/carte.js";
import { harmoniser, harmoniserTout } from "../src/disposition.js";
import { aDesChevauchements, harmoniserSansChevauchement } from "../src/chevauchements.js";

function avecEnfants(carte, idParente, textes) {
  const ids = [];
  for (const texte of textes) {
    const r = ajouterIdeeEnfant(carte, idParente, texte);
    carte = r.carte;
    ids.push(r.idee.id);
  }
  return { carte, ids };
}

const tout = (carte) => new Set(carte.idees.map((i) => i.id));

test("une carte réharmonisée n'a aucun chevauchement", () => {
  let carte = creerCarte();
  const centrale = ideeCentrale(carte);
  const r = avecEnfants(carte, centrale.id, ["A", "B", "C", "D", "E"]);
  carte = r.carte;
  for (const id of r.ids) carte = avecEnfants(carte, id, ["1", "2", "3"]).carte;
  carte = harmoniserTout(carte);
  assert.equal(aDesChevauchements(carte, tout(carte)), false);
});

test("deux idées posées l'une sur l'autre se chevauchent", () => {
  let carte = creerCarte();
  const centrale = ideeCentrale(carte);
  const r = avecEnfants(carte, centrale.id, ["A", "B"]);
  carte = deplacerIdee(r.carte, r.ids[1], trouverIdee(r.carte, r.ids[0]).position);
  assert.equal(aDesChevauchements(carte, tout(carte)), true);
});

test("deux branches qui se croisent sont repérées", () => {
  let carte = creerCarte();
  const centrale = ideeCentrale(carte);
  let r = avecEnfants(carte, centrale.id, ["A", "B"]);
  carte = harmoniserTout(r.carte);
  // A en haut à droite avec un enfant tout en bas, B en bas à droite avec un enfant tout en haut.
  carte = deplacerIdee(carte, r.ids[0], { x: 300, y: -100 });
  carte = deplacerIdee(carte, r.ids[1], { x: 300, y: 150 });
  const enfantA = ajouterIdeeEnfant(carte, r.ids[0], "a");
  carte = deplacerIdee(enfantA.carte, enfantA.idee.id, { x: 700, y: 300 });
  const enfantB = ajouterIdeeEnfant(carte, r.ids[1], "b");
  carte = deplacerIdee(enfantB.carte, enfantB.idee.id, { x: 700, y: -250 });
  assert.equal(aDesChevauchements(carte, tout(carte)), true);
});

test("réharmoniser une idée décale le reste de la carte si ses branches en chevauchent d'autres", () => {
  let carte = creerCarte();
  const centrale = ideeCentrale(carte);
  const r = avecEnfants(carte, centrale.id, ["A", "B", "C", "D", "E", "F"]);
  carte = r.carte;
  for (const id of r.ids) carte = avecEnfants(carte, id, ["x", "y"]).carte;
  carte = harmoniserTout(carte);
  // Une idée de droite reçoit beaucoup d'idées enfants : rangées seules, elles débordent sur ses voisines.
  const cx = centreDe(ideeCentrale(carte)).x;
  const aDroite = r.ids.find((id) => trouverIdee(carte, id).axe === "h" && centreDe(trouverIdee(carte, id)).x > cx);
  carte = avecEnfants(carte, aDroite, ["1", "2", "3", "4", "5", "6", "7", "8"]).carte;
  const seule = harmoniser(carte, aDroite);
  assert.equal(aDesChevauchements(seule, tout(seule)), true, "rangée seule, la branche déborde");
  const rangee = harmoniserSansChevauchement(carte, aDroite);
  assert.equal(aDesChevauchements(rangee, idsDescendance(rangee, aDroite)), false);
});

test("déplacer une idée emmène toute sa descendance", () => {
  let carte = creerCarte();
  const centrale = ideeCentrale(carte);
  let r = avecEnfants(carte, centrale.id, ["A"]);
  const a = r.ids[0];
  r = avecEnfants(r.carte, a, ["1", "2"]);
  const avant = r.ids.map((id) => trouverIdee(r.carte, id).position);
  const posA = trouverIdee(r.carte, a).position;
  carte = deplacerIdee(r.carte, a, { x: posA.x + 50, y: posA.y - 30 });
  r.ids.forEach((id, n) => assert.deepEqual(trouverIdee(carte, id).position, { x: avant[n].x + 50, y: avant[n].y - 30 }));
});
