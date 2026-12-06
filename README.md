# Mapam

Mapam est un outil personnel pour créer des cartes heuristiques (en arbre) et conceptuelles (en réseau), dans une seule et même carte. Il fonctionne dans le navigateur, sans serveur : les cartes restent sur ton ordinateur.

**Version 1.0** · en ligne sur https://vthiriet.github.io/mapam/

## Ce que Mapam sait faire

- Une **bibliothèque** de toutes tes cartes : créer, ouvrir, supprimer, importer un fichier.
- Des **idées** en arbre autour d'une idée centrale, placées automatiquement puis déplaçables à la souris.
- Pour chaque idée : un **texte**, une **couleur**, une **icône** (emoji), une **note** et un **lien web**.
- Des **relations** : des flèches en pointillés entre n'importe quelles idées, avec un libellé, que l'on peut inverser.
- **Annuler / Rétablir** (Ctrl+Z, Ctrl+Y), enregistrement automatique dans le navigateur.
- **Exporter** une carte dans un fichier `.mapam`, et la réimporter plus tard.
- Disposition : par défaut, les idées enfants de l'idée centrale se répartissent tout autour ; dans le panneau, choisis « Sur le côté » ou « Tout autour » pour chaque idée, et « Réharmoniser les branches » pour tout replacer proprement. La largeur de chaque idée s'adapte à son texte.
- Monter / descendre une idée parmi ses voisines, plier / déplier une descendance, couleur par branche (désactivable idée par idée).
- Réglages de la carte (sélectionne l'idée centrale) : espacement compact ↔ aéré, rangement automatique, branches de plus en plus fines.
- Déplacer une idée à la souris emmène toute sa descendance. Ajouter une idée ou réharmoniser décale les autres idées si des branches se chevauchent.
- Se déplacer : glisser le fond, zoomer à la molette ou avec − et +, bouton « Recentrer ».

## Raccourcis clavier

| Touche | Effet |
| --- | --- |
| Double-clic ou F2 | écrire dans l'idée |
| Tab | ajouter une idée enfant |
| Entrée | ajouter une idée voisine |
| Échap | terminer l'écriture |
| Suppr | supprimer l'idée (ou la relation) sélectionnée |
| R | relier l'idée sélectionnée à une autre |
| H | réharmoniser les branches qui partent de l'idée sélectionnée |
| P | plier / déplier la descendance de l'idée sélectionnée |
| Alt+↑ / Alt+↓ | monter / descendre l'idée parmi ses voisines |
| Ctrl+Z / Ctrl+Y | annuler / rétablir |

Tes cartes restent dans ton navigateur : pense à les **exporter** de temps en temps pour en garder une sauvegarde (si tu vides les données du navigateur, elles disparaissent).

## Ouvrir Mapam sur ton ordinateur

Les navigateurs bloquent certains fichiers ouverts par un double-clic. Le plus simple est de lancer un petit serveur local :

1. Ouvre un terminal dans le dossier du projet.
2. Tape `npx serve` puis Entrée (la première fois, réponds `y` pour l'installer).
3. Ouvre l'adresse affichée (souvent http://localhost:3000) dans ton navigateur.

## Lancer les tests automatiques

Il faut Node.js (version 20 ou plus), téléchargeable sur nodejs.org. Dans le terminal, depuis le dossier du projet, tape :

```
npm test
```

Chaque ligne « ✔ » est un test réussi.

## Où trouver quoi

- `CONTEXT.md` : le lexique du projet (le sens précis de chaque mot).
- `docs/adr/` : les décisions importantes et leurs raisons.
- `docs/parcours-de-test.md` : le parcours de test à refaire à la main avant chaque version.
- `src/` : le code de Mapam ; `src/carte.js` est le cœur de la carte.
- `tests/` : les tests automatiques.
- `styles/tokens.css` : les couleurs, la police et les arrondis (piste « Herbier »).
