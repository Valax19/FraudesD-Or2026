# Questions pour une Fraude · reprise avant le réveillon

## Point de départ

- Branche `feat/base-site`, dernier commit `e51879b`. Toute l’émission et sa consolidation se trouvent dans le travail local non commité. Faire `git status --short --branch` et conserver ces modifications. Lire `AGENTS.md` et les guides Next.js installés pour une modification d’API ou de rendu.
- Événement privé du **31 décembre 2026**. L’objectif prioritaire est la fiabilité en direct. Les restrictions actuelles interdisent commit, push, merge, déploiement, migration distante et modification de Production sans accord.
- Lire [le guide opérateur](questions-pour-une-fraude.md) pour les deux écrans, les règles, les touches, l’import et la reprise.
- `/quiz/regie` pilote `/quiz`. `/quiz/contenu` prépare les questions, portraits, extraits, cartes et réglages. Les boutons **Régie sonore** et **Cartes** pilotent la TV, même en pause. `/quiz/cartes` garde la démo pour les membres et les variantes enregistrées pour les administrateurs.
- La base locale `fraudes_quiz` reste dédiée au contenu de l’événement. Les tests navigateur exigent `fraudes_quiz_test` sur loopback. Le compte local `regie_local` et les instructions de connexion figurent dans le guide. Maintenir les données réelles hors des captures et de Git.
- La migration additive `0002_questions_pour_une_fraude.sql` est appliquée aux deux bases locales. Les champs pour les cartes et les manifestes utilisent les colonnes JSON existantes. La procédure Preview reste en attente d’autorisation.

## État vérifié

| Périmètre | Résultat et repères |
| --- | --- |
| Moteur | 18 tests quiz, dont les cinq manches, les trois jokers, les barèmes, l’import par section, le verrouillage du buzz et la restauration d’un chrono expiré. Point d’entrée `lib/quiz/engine.ts`. |
| Répétition à six | Chrome et PostgreSQL en boucle locale. 18 questions personnelles, 31 thèmes, les trois jokers par candidat, six passages au chrono, finale à 12 points. 441 commandes validées dans la séquence complète. `tests/browser/recovery.ts`. |
| Régie et diffusion | `tests/browser/quiz.ts` a passé sur le build final, avec un administrateur et un membre dans des sessions distinctes. Les cinq pistes synthétiques et cinq WAV importés se calent à un échantillon près dans Chrome. Le graphe audio a produit un signal en lecture et a été mesuré silencieux en pause. |
| Reprise et cloisonnement | Une interruption réelle suivie d’un redémarrage de Next a conservé la session, la série et le temps. La diffusion dépend d’une projection minimale dans `lib/quiz/display.ts`. Les membres sont refusés en régie. Les réponses et les fiches orales sont privées jusqu’à la commande de révélation prévue. |
| Contenu | Six [modèles JSON](quiz-modeles/) importables dans un brouillon. Les manifestes audio attendent des pièces jointes choisies par le présentateur, puis permettent un test de mix. Les JSON de sauvegarde font référence à la base pour les binaires. |
| Style | Le plateau, les compteurs et les cartes reprennent l’emblème Fraudes, le noir, l’or et les faisceaux de Fraudes Original. Contrôler visuellement les contenus définitifs sur le téléviseur réel. Les Waiting Screens et leurs ressources n’ont pas été modifiés. |

La suite `tests/browser/show.ts` vérifie les six thèmes partagés, le titre secret, l’édition des fiches, les 13 emplacements audio avec des WAV de test, la sortie TV, le mode automatique, l’arrêt au buzz, les cartes individuelles, le retour à une question avec joker et la reconnexion. La banque de l’événement est restée à la révision 107 lors de la recette. Elle comportait quatre profils, quatre listes de dix fiches et deux thèmes à compléter, sans carte enregistrée. Vérifier le contenu actuel avant tout remplacement.

Les trois suites Chrome et les 25 tests automatisés passent. Le lint ciblé passe. Le lint global signale encore 12 erreurs et un avertissement historiques dans les composants Waiting Screens. Aucun bug bloquant n’a été observé sur les parcours locaux rejoués. Les contrôles matériels et la préparation du contenu restent à faire.

## P0 · mise en service

1. Vérifier le branchement avec la TV réelle en 1920 × 1080, bureau étendu et sortie audio HDMI. Contrôler la lisibilité à distance, le plein écran avec F et le mix à un niveau confortable. Chrome a servi à la recette logicielle. La télévision, la latence HDMI et les stem réels restent à vérifier.
2. Préparer les sections JSON selon [le guide](questions-pour-une-fraude.md), puis les charger dans la base de l’événement. Contrôler les 6 profils attendus, 3 questions par profil, 31 thèmes avec réserves, les six thèmes du 4 et leurs fiches orales, les fichiers de l’habillage, les 5 pistes de chaque morceau et les 3 variantes de cartes de chaque participant. Les vrais contenus seront fournis par l’organisateur. En leur absence, utiliser la base d’essai et les contenus fictifs.
3. Vérifier d’abord la reprise et la confidentialité après les changements que tu apportes. Tester une erreur de sélection avant dévoilement, une double validation, une vraie pause, une panne Next et un buzz à cheval sur deux zones. Faire une sauvegarde JSON et conserver les originaux audio et photo. Pour une sauvegarde autonome sur une autre machine, prévoir un dump local PostgreSQL avec les médias.
4. Si un bug empêche de piloter le jeu, isoler la séquence dans `tests/browser/quiz.ts` ou `tests/browser/recovery.ts` et corriger le moteur ou la projection avant de toucher à la décoration.

## P1 · confort de régie

- Vérifier le niveau des véritables morceaux et la clarté des noms de thèmes avec les textes définitifs. Ajouter des états d’attention ciblés uniquement si la répétition montre qu’un statut ou un contrôle est introuvable.
- Examiner une procédure simple de sauvegarde intégrale du quiz avec les médias. L’export JSON sert à reprendre sur la même base. Un transfert à une autre base demande le dump PostgreSQL ou le rattachement des fichiers locaux.
- Préparation multi-appareils et Preview restent optionnelles pour le jour J. Le bureau étendu d’une seule machine évite une dépendance réseau, et le mode Preview doit être validé séparément après autorisation.

## P2 · finitions

- Contrôler l’équilibre lumineux des trois cartes avec les photos réelles, les pseudos longs et des notes à un chiffre. Ajuster le cadrage si les portraits définitifs le demandent.
- Si le test en salle le justifie, augmenter le contraste des petits libellés sans modifier la taille du chrono ni l’identité Fraudes Original.

## Critères de validation

- Relancer `npm run test:quiz`, `npm run test:auth`, `npm run test:infra`, `npm run build`, `npm run typecheck` et le lint ciblé sur les fichiers touchés. Les erreurs historiques de lint des Waiting Screens sont hors périmètre.
- Avec le build présent, définir `$env:QUIZ_TEST_ENV = Join-Path $env:LOCALAPPDATA 'FraudesQuiz/e2e.env'`, puis lancer `npm run test:quiz:show`, `npm run test:quiz:browser` puis `npm run test:quiz:recovery`. Ils gèrent chacun leur instance sur le port 3106. Les captures Chrome se trouvent dans `%TEMP%\fraudes-quiz-checks`.
- Vérifier que la régie modifie la diffusion ouverte dans un autre contexte, que les propositions et la solution sont séparées, que les questions orales restent privées, que le titre et les pistes suivantes restent cachés, et que les 5 pistes déclenchées partagent leur position audio après une pause et une reprise.
- Garder le poste disponible pour l’éditeur local sur 3000 et rendre compte séparément du logiciel validé, des tests sur matériel réel et du contenu encore manquant.
