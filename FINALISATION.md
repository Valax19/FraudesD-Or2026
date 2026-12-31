# Finalisation du 31/12/2026 — mission en cours

## Point de reprise à 02 h 04

- Travail privé dans `%LOCALAPPDATA%\FraudesQuiz\Final31`. Ancien rapport archivé dans ancienne-reprise.md. **Ne pas utiliser le secours de 01 h 40**, qui avait assimilé à tort Grand Rémi au présentateur.
- Phase 1. Export Preview révision 83 identique au téléchargement de 01 h 27, 5 candidats sans présentateur. La base locale révision 444 contient la démo et les 13 sons. Exports vérifiés dans preview et local, quatre images non référencées également récupérées. Dump intégral de sécurité local safety-local.dump hors livraison. Les bases sources restent intactes.
- Phase 2. Attente du véritable profil Rémi B. Le candidat p-4 conserve son statut. Aucun profil synthétique en livraison.
- Phase 3. Affichage conditionnel de deux visuels de drapeaux locaux ajouté sur les seules questions illustrées. Build Next réussi dans le répertoire indépendant.
- Phase 4. Dossier Fraudes_Offline_2026 hors Git avec sources, dépendances, build, Node 24.12 x64, PostgreSQL 18.7, installateur VC++ x64 signé. À réaliser encore : fabrication de la banque, lanceur, tests sur copie, protection, ZIP et contrôle après déplacement.

## 02 h 05 · Banque préparée

`prepare.cjs` exécuté hors Git avec node -r tsx/cjs depuis le dépôt, exports sources inchangés. Dans ready, banque et partie neuve vérifiées, 58 médias actifs et 63 en tout (dont 4 anciennes images Preview et intro de test). Énoncés corrigés, choix harmonisés, pistes et noms d’Ipséité inversés ensemble. Cinq candidats, 15 cartes, 152 questions. Jean-Baptiste seul modifié pour les notes. Ne pas copier all.json dans le kit, fichier de construction avec chemins privés. Ne pas intégrer les anciens exports de 01 h 40.

## 02 h 15 · Version portable en recette

Lancement indépendant depuis Test hors ligne\Quiz copie, première instance de test sur 3116/55439 et deuxième sur 3117/55440. Les profils de recette Windows simulés sont dans Profil test et Profil test jeu sous Final31. Les comptes temporaires ne sont présents que dans leurs bases. Aucun accès extérieur autorisé depuis les contextes de navigation, serveur limité aux ports loopback de son instance. Authentification locale, refus membre, plein écran, 15 questions, 31 thèmes, deux visuels, 15 jokers, 6 × 5 pistes, 5 passages chronométrés et recyclage réussis. Cinématiques et finale en cours. L’éditeur ouvert dans Chrome indique également cinq candidats et Enregistré.
Le dossier de livraison utilise un dump AES-256-GCM et un export banque chiffré, clé à conserver séparément. Scripts de construction privés dans Final31. Ne jamais archiver les profils de test ni le dossier parent. Prochaines étapes : contrôle de restauration et relance, documentation, vérification du ZIP et nouveau démarrage depuis chemin déplacé.

## 02 h 18 · Répétition et conditionnement

31 tests réussis (24 quiz, 4 authentification, 3 infrastructure), lint ciblé, vérification TypeScript et diff OK. 15 cartes réelles testées jusqu’à la boucle, logos, drapeaux et musiques. L’assertion audio à 1 s après coupure a été trop précoce, répétition avec attente du signal de fin en cours. Recette sur base portable isolée, commandes jusqu’à la révision 491, victoire à 12 points, secours oral en fiche 16, scores retrouvés après arrêt et double lancement. 3 requêtes d’effets périmés en 404 en envoyant plusieurs commandes par seconde avec une session membre distincte. Ne pas assouplir les protections.
Lien absolu Sharp du build remplacé par le véritable dossier. Contrôle du kit à refaire après compression. Scripts privés de tests dans Test hors ligne\Quiz copie\application (films2.cjs et game2.cjs).

## 02 h 21 · État de reprise

- Recette répétée avec régie et diffusion dans la même session administrateur, zéro erreur console et zéro accès externe. Les 3 refus de sons périmés n’apparaissent que lors de l’essai en rafale avec diffusion membre séparée.
- Après retour de carte, attendre la synchronisation et le fondu avant de mesurer le silence. Trois rejeux validés, écran silencieux, 231 nœuds DOM après stabilisation au lieu de 1318 au début du retour. Les 15 cartes existantes ont toutes atteint la boucle.
- SAUVEGARDER puis arrêt et double lancement puis RESTAURER avec confirmation ont fonctionné. Restauration dans une nouvelle base et sauvegarde avant remplacement. Les scores et les 63 médias étaient identiques. Ce premier essai a montré que la banque était sérialisée deux fois dans le dump intermédiaire. Fabrication corrigée dans builder.cjs, vérification des deux types jsonb et égalité avec les objets sources ajoutées. Nouvelle sauvegarde initiale construite. Lancement par BAT avec clé séparée depuis Profil test autonome, port 3118, export JSON identique, répétition complète en cours.
- Dernières étapes : valider une reprise intermédiaire, finaliser docs et archive, vérifier depuis un nouveau chemin. Toujours aucun profil réel de Rémi B. à l’heure de ce point.
