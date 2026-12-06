# 0003 — JavaScript simple, dessin SVG fait main, sans étape de construction

Statut : acceptée (2026-12-04)

Valentin a demandé la solution gratuite la plus légère et la plus rapide à utiliser. Mapam est donc écrit en JavaScript simple, sans bibliothèque d'interface (comme React) ni outil de construction : les fichiers écrits sont ceux que le navigateur lit, et GitHub Pages peut les publier tels quels. La carte est dessinée à la main en SVG, et les tests utilisent l'outil intégré à Node.js.

Options écartées : React ou une autre bibliothèque d'interface ; une bibliothèque spécialisée de dessin de graphes.
Conséquence non évidente : il faudra écrire nous-mêmes le glisser-déposer, le zoom et le dessin des flèches, ce qui est plus de code mais sans dépendance à apprendre ni à mettre à jour.
