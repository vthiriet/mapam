// Tests automatiques du cœur de la carte.
// Pour les lancer, tape dans le terminal, depuis le dossier du projet :  npm test

import { test } from "node:test";
import assert from "node:assert/strict";
import { creerCarte, ideeCentrale, nomDeCarte, VERSION_FORMAT } from "../src/carte.js";

test("une nouvelle carte contient une seule idée, l'idée centrale, et aucune relation", () => {
  const carte = creerCarte("Vacances");
  assert.equal(carte.idees.length, 1);
  assert.equal(carte.relations.length, 0);
  assert.equal(ideeCentrale(carte).parente, null);
});

test("le nom d'une carte est le texte de son idée centrale", () => {
  const carte = creerCarte("Vacances");
  assert.equal(nomDeCarte(carte), "Vacances");
});

test("une carte porte un identifiant et le numéro de version du format", () => {
  const a = creerCarte();
  const b = creerCarte();
  assert.notEqual(a.id, b.id);
  assert.equal(a.versionFormat, VERSION_FORMAT);
});

// --- Les idées enfants -------------------------------------------------------

import {
  ajouterIdeeEnfant,
  ideesEnfants,
  HAUTEUR_IDEE,
  rectangleDe,
} from "../src/carte.js";

// Petite aide : ajoute plusieurs idées enfants d'affilée sous la même idée parente.
function ajouterPlusieurs(carte, idParente, textes) {
  for (const texte of textes) {
    carte = ajouterIdeeEnfant(carte, idParente, texte).carte;
  }
  return carte;
}

test("ajouter une idée enfant la rattache à la bonne idée parente", () => {
  const carte = creerCarte("Vacances");
  const centrale = ideeCentrale(carte);
  const { carte: apres, idee } = ajouterIdeeEnfant(carte, centrale.id, "Italie");
  assert.equal(idee.parente, centrale.id);
  assert.equal(idee.texte, "Italie");
  assert.equal(apres.idees.length, 2);
  assert.deepEqual(ideesEnfants(apres, centrale.id).map((i) => i.texte), ["Italie"]);
});

test("on peut ajouter une idée enfant à une idée qui n'est pas l'idée centrale", () => {
  let carte = creerCarte("Vacances");
  const italie = ajouterIdeeEnfant(carte, ideeCentrale(carte).id, "Italie");
  const rome = ajouterIdeeEnfant(italie.carte, italie.idee.id, "Rome");
  assert.equal(rome.idee.parente, italie.idee.id);
});

test("ajouter une idée ne modifie pas la carte d'origine", () => {
  const carte = creerCarte("Vacances");
  ajouterIdeeEnfant(carte, ideeCentrale(carte).id, "Italie");
  assert.equal(carte.idees.length, 1);
});

test("ajouter une idée sous une idée qui n'existe pas est refusé", () => {
  const carte = creerCarte("Vacances");
  assert.throws(() => ajouterIdeeEnfant(carte, "inconnue", "Italie"));
});

test("une idée enfant se place à droite de son idée parente", () => {
  const carte = creerCarte("Vacances");
  const centrale = ideeCentrale(carte);
  const { idee } = ajouterIdeeEnfant(carte, centrale.id, "Italie");
  assert.ok(idee.position.x > centrale.position.x + rectangleDe(centrale).largeur);
});

test("les idées placées automatiquement ne se chevauchent jamais", () => {
  let carte = creerCarte("Vacances");
  const centrale = ideeCentrale(carte).id;
  carte = ajouterPlusieurs(carte, centrale, ["Italie", "Japon", "Budget"]);
  const [italie, japon] = ideesEnfants(carte, centrale);
  carte = ajouterPlusieurs(carte, italie.id, ["Rome", "Florence", "Venise"]);
  carte = ajouterPlusieurs(carte, japon.id, ["Kyoto", "Tokyo"]);

  const idees = carte.idees;
  for (let i = 0; i < idees.length; i++) {
    for (let j = i + 1; j < idees.length; j++) {
      const a = rectangleDe(idees[i]);
      const b = rectangleDe(idees[j]);
      const separees =
        a.x + a.largeur <= b.x || b.x + b.largeur <= a.x || Math.abs(a.y - b.y) >= HAUTEUR_IDEE;
      assert.ok(separees, `« ${idees[i].texte} » chevauche « ${idees[j].texte} »`);
    }
  }
});

// --- Modifier le texte, idées voisines ----------------------------------------

import { modifierTexte, ajouterIdeeVoisine, trouverIdee } from "../src/carte.js";

test("modifier le texte d'une idée change son texte, sans toucher la carte d'origine", () => {
  const carte = creerCarte("Vacances");
  const { carte: avecItalie, idee } = ajouterIdeeEnfant(carte, ideeCentrale(carte).id);
  const apres = modifierTexte(avecItalie, idee.id, "  Italie  ");
  assert.equal(trouverIdee(apres, idee.id).texte, "Italie");
  assert.equal(trouverIdee(avecItalie, idee.id).texte, "Nouvelle idée");
});

test("un texte vide est ignoré : l'idée garde son texte", () => {
  const carte = creerCarte("Vacances");
  const apres = modifierTexte(carte, ideeCentrale(carte).id, "   ");
  assert.equal(nomDeCarte(apres), "Vacances");
});

test("modifier le texte de l'idée centrale renomme la carte", () => {
  const carte = creerCarte("Vacances");
  const apres = modifierTexte(carte, ideeCentrale(carte).id, "Voyage 2027");
  assert.equal(nomDeCarte(apres), "Voyage 2027");
});

test("une idée voisine a la même idée parente", () => {
  const carte = creerCarte("Vacances");
  const italie = ajouterIdeeEnfant(carte, ideeCentrale(carte).id, "Italie");
  const japon = ajouterIdeeVoisine(italie.carte, italie.idee.id, "Japon");
  assert.equal(japon.idee.parente, italie.idee.parente);
});

test("l'idée centrale ne peut pas avoir d'idée voisine", () => {
  const carte = creerCarte("Vacances");
  assert.throws(() => ajouterIdeeVoisine(carte, ideeCentrale(carte).id));
});
