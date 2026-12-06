# 0002 — Enregistrement local d'abord, Supabase ensuite

Statut : acceptée (2026-12-04)

La première version enregistre les cartes sur l'ordinateur de Valentin : automatiquement dans le navigateur, avec export et import d'un fichier de carte pour les sauvegardes. Une deuxième version ajoutera Supabase (base de données en ligne et connexion) pour retrouver ses cartes sur plusieurs appareils, puis partager.

Raison : commencer par le cœur (dessiner et modifier une carte) sans apprendre en même temps connexion et sécurité des données.
Option écartée pour la première version : Supabase dès le départ.
Conséquence non évidente : le format du fichier de carte doit être pensé dès le début pour pouvoir être envoyé tel quel à Supabase plus tard.
