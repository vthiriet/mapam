// Tests de l'enregistrement local, avec une fausse mémoire de navigateur.

import { test } from "node:test";
import assert from "node:assert/strict";
import { creerCarte, ideeCentrale, ajouterIdeeEnfant, modifierTexte } from "../src/carte.js";
import {
  enregistrerCarte,
  lireCarte,
  lireDerniereCarte,
  listerCartes,
  supprimerCarte,
} from "../src/enregistrement.js";

// Une fausse mémoire qui se comporte comme localStorage.
function fausseMemoire() {
  const donnees = new Map();
  return {
    get length() {
      return donnees.size;
    },
    key: (i) => [...donnees.keys()][i] ?? null,
    getItem: (cle) => (donnees.has(cle) ? donnees.get(cle) : null),
    setItem: (cle, valeur) => donnees.set(cle, String(valeur)),
    removeItem: (cle) => donnees.delete(cle),
  };
}

test("enregistrer puis relire une carte redonne exactement la même carte", () => {
  const memoire = fausseMemoire();
  let carte = creerCarte("Vacances");
  const italie = ajouterIdeeEnfant(carte, ideeCentrale(carte).id, "Italie");
  carte = modifierTexte(italie.carte, italie.idee.id, "Italie du Nord");
  enregistrerCarte(memoire, carte);
  assert.deepEqual(lireCarte(memoire, carte.id), carte);
});

test("la dernière carte enregistrée est celle qu'on retrouve à l'ouverture", () => {
  const memoire = fausseMemoire();
  const a = creerCarte("Vacances");
  const b = creerCarte("Travail");
  enregistrerCarte(memoire, a);
  enregistrerCarte(memoire, b);
  assert.equal(lireDerniereCarte(memoire).id, b.id);
});

test("sans carte enregistrée, il n'y a pas de dernière carte", () => {
  assert.equal(lireDerniereCarte(fausseMemoire()), null);
});

test("une carte enregistrée abîmée est ignorée au lieu de faire planter Mapam", () => {
  const memoire = fausseMemoire();
  memoire.setItem("mapam:carte:abimee", "{pas du json");
  memoire.setItem("mapam:derniere-carte", "abimee");
  assert.equal(lireDerniereCarte(memoire), null);
});

test("la bibliothèque liste les cartes, la plus récemment modifiée d'abord", () => {
  const memoire = fausseMemoire();
  const ancienne = { ...creerCarte("Travail"), modifieeLe: "2026-12-01T10:00:00.000Z" };
  const recente = { ...creerCarte("Vacances"), modifieeLe: "2026-12-05T10:00:00.000Z" };
  enregistrerCarte(memoire, ancienne);
  enregistrerCarte(memoire, recente);
  memoire.setItem("autre-application", "rien à voir");
  assert.deepEqual(
    listerCartes(memoire).map((c) => c.nom),
    ["Vacances", "Travail"],
  );
});

test("le nom affiché dans la bibliothèque est le texte de l'idée centrale", () => {
  const memoire = fausseMemoire();
  const carte = creerCarte("Vacances");
  enregistrerCarte(memoire, modifierTexte(carte, ideeCentrale(carte).id, "Voyage 2027"));
  assert.equal(listerCartes(memoire)[0].nom, "Voyage 2027");
});

test("supprimer une carte la retire de la bibliothèque", () => {
  const memoire = fausseMemoire();
  const a = creerCarte("Vacances");
  const b = creerCarte("Travail");
  enregistrerCarte(memoire, a);
  enregistrerCarte(memoire, b);
  supprimerCarte(memoire, b.id);
  assert.deepEqual(listerCartes(memoire).map((c) => c.nom), ["Vacances"]);
  assert.equal(lireCarte(memoire, b.id), null);
  assert.equal(lireDerniereCarte(memoire), null);
});
