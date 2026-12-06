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
