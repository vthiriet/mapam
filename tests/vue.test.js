// Tests de la vue (zoom, déplacement, recentrage) et du déplacement d'une idée.

import { test } from "node:test";
import assert from "node:assert/strict";
import { creerCarte, ideeCentrale, ajouterIdeeEnfant, deplacerIdee, trouverIdee, centreDe } from "../src/carte.js";
import { vueCentree, zoomer, glisser, ecranVersCarte, ECHELLE_MAX, ECHELLE_MIN } from "../src/vue.js";

test("déplacer une idée change sa position, sans toucher la carte d'origine", () => {
  const carte = creerCarte("Vacances");
  const id = ideeCentrale(carte).id;
  const apres = deplacerIdee(carte, id, { x: 120.4, y: -30.6 });
  assert.deepEqual(trouverIdee(apres, id).position, { x: 120, y: -31 });
  assert.deepEqual(trouverIdee(carte, id).position, { x: 0, y: 0 });
});

test("déplacer une idée qui n'existe pas est refusé", () => {
  assert.throws(() => deplacerIdee(creerCarte(), "inconnue", { x: 0, y: 0 }));
});

test("une petite carte recentrée est au milieu de l'écran, à taille réelle", () => {
  const carte = creerCarte("Vacances"); // une seule idée, en (0, 0)
  const vue = vueCentree(carte, 1000, 600);
  assert.equal(vue.echelle, 1);
  const milieu = ecranVersCarte(vue, { x: 500, y: 300 });
  assert.deepEqual(milieu, centreDe(ideeCentrale(carte))); // le centre de l'idée
});

test("une grande carte recentrée est réduite pour tenir à l'écran", () => {
  let carte = creerCarte("Vacances");
  const loin = ajouterIdeeEnfant(carte, ideeCentrale(carte).id, "Loin");
  carte = deplacerIdee(loin.carte, loin.idee.id, { x: 3000, y: 0 });
  assert.ok(vueCentree(carte, 1000, 600).echelle < 1);
});

test("zoomer garde immobile le point sous la souris", () => {
  const vue = { x: 0, y: 0, echelle: 1 };
  const souris = { x: 200, y: 100 };
  const avant = ecranVersCarte(vue, souris);
  const apres = ecranVersCarte(zoomer(vue, 2, souris), souris);
  assert.deepEqual(apres, avant);
});

test("le zoom reste entre ses limites", () => {
  const vue = { x: 0, y: 0, echelle: 1 };
  assert.equal(zoomer(vue, 100, { x: 0, y: 0 }).echelle, ECHELLE_MAX);
  assert.equal(zoomer(vue, 0.001, { x: 0, y: 0 }).echelle, ECHELLE_MIN);
});

test("faire glisser la vue vers la droite montre ce qui est à gauche", () => {
  const vue = glisser({ x: 0, y: 0, echelle: 2 }, 100, 0);
  assert.equal(vue.x, -50);
});

test("vueQuiMontre fait glisser la vue juste assez pour montrer une idée", async () => {
  const { vueQuiMontre } = await import("../src/vue.js");
  const vue = { x: 0, y: 0, echelle: 1 };
  const zone = { gauche: 0, haut: 0, droite: 800, bas: 600 };
  // Déjà visible : la vue ne change pas.
  assert.equal(vueQuiMontre(vue, { x: 100, y: 100, largeur: 160, hauteur: 48 }, zone), vue);
  // Trop à droite : la vue glisse vers la droite pour que l'idée touche le bord.
  const vers = vueQuiMontre(vue, { x: 900, y: 100, largeur: 160, hauteur: 48 }, zone);
  assert.equal(vers.x, 260);
  assert.equal(vers.y, 0);
  // Trop en haut, avec un zoom de 2.
  const zoomee = vueQuiMontre({ x: 0, y: 0, echelle: 2 }, { x: 10, y: -100, largeur: 160, hauteur: 48 }, zone);
  assert.equal(zoomee.y, -100);
});
