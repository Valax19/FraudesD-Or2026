# Questions pour une Fraude

## Installation et deux écrans

1. Sur le poste déjà configuré, la base locale est `fraudes_quiz` sur `127.0.0.1:55436`. Si le service est arrêté, lancer `& "$env:LOCALAPPDATA\FraudesQuiz\postgres.ps1"` depuis PowerShell. Pour une autre machine, suivre l’installation PostgreSQL et Better Auth du README.
2. Exécuter `npm ci`, `npm run db:migrate`, puis `npm run db:seed` si les dépendances, le schéma ou les rôles ne sont pas déjà en place. La migration `0002_questions_pour_une_fraude.sql` ajoute `quiz_shows`, `quiz_actions` et `quiz_media`. Les pistes et portraits restent en base. Les modifications de consolidation réutilisent les colonnes JSON existantes.
3. Démarrer `npm run build` puis `npm run start -- -H 127.0.0.1`. Ouvrir `http://localhost:3000/login`. Sur le poste préparé, utiliser le compte `regie_local`. Utiliser le mot de passe choisi lors de la réinitialisation locale. L'ancien outil de copie contient un mot de passe périmé.
4. Dans `/quiz/regie` ouvrir **Diffusion** et déplacer la fenêtre sur le bureau étendu de la TV. Utiliser **F** pour le plein écran. Cliquer **Activer le son** sur la TV et choisir la sortie HDMI dans Windows. La régie affiche l’état du son des fenêtres du même navigateur. Un second appareil nécessite une origine accessible aux deux écrans et sa propre session Better Auth. Pour le réveillon, privilégier la même machine en bureau étendu.
5. Ouvrir `/quiz/contenu` pour la préparation. Avant le direct, prendre une sauvegarde dans **Import et sauvegardes**, revenir à la régie et lancer **Nouvelle partie** pour vider les scores et les passages de répétition tout en conservant la banque. Ouvrir la diffusion et vérifier le son sur le téléviseur réel.

## Règles et gestes de régie

| Manche | Procédure et valeurs par défaut |
| --- | --- |
| Les présentations | Choisir le candidat, puis une question. Dévoiler l’énoncé, choisir le mode, puis afficher les propositions si nécessaire. Gorgée vaut 1 point, Shot 3, Cul sec 5. Une erreur vaut 0. La bonne réponse reste privée après le verdict jusqu’à **Révéler la réponse**. |
| Les 31 thèmes | Choisir le candidat, éventuellement un donneur, puis un thème. Une erreur sur un thème attribué donne 3 points au donneur. **Annuler la sélection** avant dévoilement restitue le thème et le joker d’attribution. |
| Jokers | Par défaut, chaque candidat dispose d’une Attribution, d’un Changement et d’une Deuxième chance. Le Changement remplace définitivement la question principale par la réserve. La Deuxième chance peut être annoncée après le dévoilement, y compris après le verdict principal, et cumule les points des deux questions. Le transfert au donneur sur l’erreur de réserve d’une Deuxième chance vaut 0 par défaut. Les quotas et transferts sont réglables dans **Règles et barèmes**. |
| Blind test | Sélectionner un morceau prêt, lancer la lecture puis activer les pistes une par une. Barème par palier de 5 à 1, plus 1 point pour l’artiste. Titre et artiste peuvent être validés indépendamment, y compris par la même personne au même palier. Chaque élément rapporte des points une fois par morceau. |
| Le 4 à la suite | Choisir un candidat puis l’un des six thèmes communs et **Valider le thème**. Utiliser les fiches privées ou lire les questions à l’oral. Par défaut, le chrono dure 40 secondes. Une erreur ou une passe remet la série en cours à zéro. Quatre bonnes réponses arrêtent le chrono. Le meilleur enchaînement rapporte 0, 1, 3, 5 ou 10 points. |
| Le face-à-face | Les deux premiers du classement sont présélectionnés et la régie peut choisir d’autres finalistes. La main et le buzz se contrôlent séparément. Le buzz fige le temps et la valeur de 4 à 1 point. Après erreur, la main passe à l’autre joueur, et la régie reprend le chrono. La question suivante remet le chrono à zéro et alterne la main initiale. Scores indépendants, 5 secondes par zone et victoire à 12 points par défaut. |

La diffusion ne reçoit ni les fiches orales, ni la banque, ni les pistes audio des paliers futurs. La démo /quiz/cartes ne propose que le prototype aux membres. La régie peut y revoir toutes les cartes enregistrées.

| Touche | Commande |
| --- | --- |
| Échap | Suspendre ou reprendre l’émission |
| Ctrl + Z / ⌘ + Z | Annuler l’action précédente |
| D puis D | Afficher la question puis les propositions, après sélection du mode |
| V / X | Valider une bonne ou une mauvaise réponse |
| S | Révéler la solution après le verdict |
| Espace | Lecture ou chrono, marche et pause |
| R | Arrêt du morceau ou remise à zéro du chrono |
| J | Ajouter la piste suivante du blind test |
| P | Passe au 4 à la suite |
| 1 / 2 | Buzz gauche / droite |
| N | Passer à la question suivante de la finale |
| F / Entrée sur la diffusion | Plein écran / activer le son |

Utiliser les boutons **−**, **+**, ou cliquer sur un score pour appliquer une variation libre. L’annulation revient à l’état précédant l’action, avec le chrono arrêté. Contrôler le journal après un conflit de révision ou une coupure avant de renvoyer une action. Les pages retrouvent l’état de PostgreSQL après actualisation ou redémarrage de Next. Un chrono en marche continue de compter pendant la coupure. **Suspendre** pour interrompre l’émission volontairement.

## Six thèmes communs

Ouvrir **Contenu → 4 à la suite**, choisir le thème à modifier, saisir le véritable intitulé puis définir le thème mystère avec le second sélecteur. Les flèches montent et descendent les fiches. Prévoir suffisamment de questions pour 40 secondes, y compris les passes. Enregistrer avant de quitter. Une ancienne banque complète ou sauvegarde v1 conserve les premières listes orales sous forme de thèmes communs dans l’ordre des joueurs. Les emplacements manquants restent libres. Les listes au-delà de six sont conservées dans `archivedTopics` dans l’export privé. Les nouveaux profils ne portent plus de fiches du 4.

Sur le plateau de la manche 4, cliquer sur un candidat puis préparer son choix. La TV voit les six cases avec le mystère masqué. Seul **Valider le thème** révèle le titre et permet de démarrer. Les fiches restent en régie. Pour corriger avant le départ, choisir **Changer de thème**. Si le chrono a déjà démarré, **Réinitialiser** efface d’abord la série en cours. Un passage terminé bloque le thème et crédite le joueur. **Corriger les thèmes joués → Rouvrir** le rend disponible pour un autre passage et conserve le résultat. Utiliser **Annuler l’action** pour revenir immédiatement sur un verdict erroné.

## Habillage sonore

1. Dans **Contenu → Habillage sonore**, choisir chaque fichier puis **Enregistrer**. Tous les sons sont facultatifs. Fournir des extraits de 0,05 à 60 secondes dans un format lu par Chrome, de préférence WAV ou MP3, jusqu’à 95 Mo par source. Les sons courts sont complétés par du silence jusqu’à une seconde. Le stockage utilise le même WAV mono 32 kHz que le blind test. Garder les originaux. Une piste du blind test ne peut pas aussi servir d’habillage.
2. Sur un seul écran **Diffusion**, activer le son par clic ou Entrée, y compris après actualisation. Régler la sortie HDMI dans Windows. La régie reste silencieuse. **Tester le mix** dans l’éditeur du blind test est une écoute locale volontaire à effectuer avant l’émission.
3. Dans **Régie sonore**, ajuster les niveaux puis relâcher le curseur. Les valeurs initiales sont 85 % au général, 70 % pour les musiques et 80 % pour les effets. Un clic sur un son l’envoie à la TV, un second l’arrête. Le nouveau son remplace celui de la même piste avec fondu. **Couper l’habillage** arrête les sons en cours et laisse le blind test indépendant. Désactiver les déclenchements automatiques pour garder la main sur les départs suivants. Mettre le général à zéro pour couper toute la sortie.
4. L’automatisme et les boucles d’ambiance sont activés initialement. Le blind test et les décomptes sont prioritaires. Un seul morceau d’habillage occupe le premier plan. Le fond s’efface en 350 ms sous une présentation, une transition, un suspense, une victoire ou la musique de la carte. Il reprend sa place en 720 ms, en conservant sa position de lecture. Les verdicts courts restent audibles par-dessus la musique. Un verdict met fin au suspense. Au buzz, le décompte disparaît en 90 ms. Préparer les boucles sans blanc ni clic. Les décomptes se calent sur le chrono, y compris après pause, et bouclent si nécessaire.

| Emplacement | Départ automatique | Volume |
| --- | --- | --- |
| Générique | Intro ou Rejouer le générique après activation du son | Musiques |
| Ambiance générale | Ouverture de plateau hors blind test | Musiques |
| Présentation | Choix du candidat en manche 1 | Musiques |
| Transition | Changement de manche, transition ou classement | Musiques |
| Sélection des thèmes | Ouverture des manches 2 et 4 ou choix du candidat au 4 | Musiques |
| Suspense | Dévoilement d’une question en manche 1 ou 2 | Musiques |
| Bonne réponse | Verdict positif, sauf victoire finale | Effets |
| Mauvaise réponse | Verdict négatif | Effets |
| Décompte du 4 | Démarrage du chrono, 40 s par défaut | Musiques |
| Décompte de finale | Départ, arrêt au buzz, 20 s par défaut | Musiques |
| Victoire | Cible atteinte ou victoire rejouée | Musiques |
| Révélation de carte | Révélation ou relecture manuelle | Musiques pour la bande originale, Effets pour les supporters |
| Intermède | Suspension de l’émission | Musiques |

## Cartes entre deux séquences

Préparer les notes dans **Contenu → Candidats → Cartes** ou importer la section cartes. En régie ouvrir **Cartes**, sélectionner la Fraude et la variante ou cliquer dans la grille des révélations. L’aperçu reste privé. Un cercle désigne une carte à révéler, une coche une carte déjà passée et un tiret une carte absente.

Pendant un chrono ou un morceau, utiliser **Suspendre** avant de révéler. Choisir **Révéler à l’antenne**, puis au besoin **Passer l’animation** pour garder la carte finale ou **Rejouer la carte** pour reprendre depuis le début. La carte reste visible jusqu’à **Retour à l’écran précédent**. Le jeu reste verrouillé pendant l’animation. Si l’émission était suspendue, cliquer ensuite sur **Reprendre**. Les trois catégories sont suivies séparément dans la sauvegarde. **Nouvelle partie** efface également ce suivi. Une restauration JSON revient en pause avec le mix enregistré et les sons arrêtés.

Les champs facultatifs **Drapeau**, **Région d’origine** et **Club de football favori** dans **Candidats → Cartes** sont communs aux trois variantes de la personne. Pour un import `candidats`, renseigner directement sur le profil les clés facultatives `country` (code ISO à deux lettres majuscules), `region` et `club` (1 à 40 caractères par texte). Omettre les clés inconnues. L’import `cartes` conserve ces informations. Les indices absents laissent place à la collection, à l’année et au nom de la série. La régie indique les données disponibles avant la révélation.

Dans **Candidats → Cartes**, importer au besoin le blason de la région et l’écusson du club puis **Enregistrer**. Préférer un PNG ou WebP transparent. Les JPEG sont aussi acceptés. Chaque fichier fixe doit peser au plus 12 Mo et contenir au plus 24 mégapixels. Les images sont conservées en PNG dans PostgreSQL, sans recadrage, à 800 pixels maximum sur le plus grand côté. Chaque aperçu permet le remplacement ou la suppression sur les trois variantes. Les exports contiennent les références `regionLogo` et `clubLogo` et nécessitent la base des médias. Les noms restent indépendants des images.

La diffusion **/quiz** joue la séquence 3D de 16 secondes, une carte à la fois. La démo **/quiz/cartes** conserve son aperçu court indépendant. Utiliser Chrome avec accélération graphique, **F** pour le plein écran et **Entrée** pour le son. En cas d’indisponibilité de WebGL, le montage des indices et de la face reste visible en 2D. La progression suit l’horodatage de la régie, y compris après un rechargement.

Pour le son synchronisé, garder **Déclenchements automatiques** activé. La variante choisie détermine automatiquement les mouvements de caméra, les lumières, la bande originale et la boucle finale. La carte et la clameur `private-quiz/tribunes.mp3` arrivent à 10 s. Les fichiers sont servis aux comptes autorisés par `/api/quiz/film`. La touche manuelle de la régie conserve le jingle court d’origine. Un autre fichier importé dans **Révélation de carte** remplace la musique du film, la clameur reste calée à 10 s. Préparer alors une piste de 16 s avec un impact à 10 s. Retirer le fichier personnalisé pour retrouver la bande originale des révélations. **Couper l’habillage** coupe aussi les supporters.

À 16 secondes, la caméra et le décor passent au ralenti, la carte flotte et ses statistiques restent visibles. **Passer l’animation** rejoint directement cet état. Les trois boucles suivent le volume Musiques. Les pistes de révélation et la clameur ne sont jouées qu’une fois. **Rejouer la carte** relance la révélation et **Retour à l’écran précédent** arrête la boucle en fondu. Le retour est manuel, sans durée limite.

| Variante | Drapeau, région, club | Musique de révélation | Boucle finale |
| --- | --- | --- | --- |
| Classique | 1,73 / 3,78 / 5,83 s | `galerie.mp3` | `sillage.flac` · orchestre, 30 s |
| Gaming | 2 / 4 / 6 s | `arena.mp3` | `arena-idle.flac` · électronique, 20 s |
| Soirée | 1,5 / 3,5 / 5,5 s | `club.mp3` | `club-idle.flac` · house, 20 s |

Les fichiers sont dans `private-quiz/`. Un remplacement manuel du son **Révélation de carte** s’applique aux trois introductions et conserve leurs boucles distinctes.

## Modèles JSON à donner à ChatGPT

Dans **Contenu → Import et sauvegardes**, choisir un fichier puis **Appliquer la section au brouillon**. Charger les candidats avant leurs questions et leurs cartes. Enregistrer lorsque toutes les sections nécessaires sont prêtes. Les modèles contiennent uniquement des exemples fictifs. L’export de banque complet et la sauvegarde de partie se trouvent dans le même onglet et suivent un flux séparé.

| Fichier | Affectation |
| --- | --- |
| [candidats.json](quiz-modeles/candidats.json) | Ajoute ou met à jour les profils par `id`. Conserve leurs questions et leurs cartes. Pour remplacer les profils de démo, réutiliser leurs identifiants ou retirer les démos dans l’éditeur avant d’enregistrer. |
| [questions-manche-1.json](quiz-modeles/questions-manche-1.json) | Remplace les trois questions personnelles de chaque identifiant cité. |
| [themes.json](quiz-modeles/themes.json) | Remplace la grille entière. Les 31 entrées sont dans l’ordre d’affichage. |
| [4-a-la-suite.json](quiz-modeles/4-a-la-suite.json) | Remplace les six thèmes communs et leurs fiches dans le brouillon. Exporter sa banque avant de remplacer des fiches existantes. |
| [musiques.json](quiz-modeles/musiques.json) | Remplace la liste des morceaux. Les fichiers restent à sélectionner. Un manifeste identique conserve ses pistes déjà importées. |
| [cartes.json](quiz-modeles/cartes.json) | Remplace les trois cartes de chaque identifiant cité. Modifier ensuite les notes dans **Candidats → Cartes**. |

### Contraintes à transmettre avec le modèle

- Produire un objet JSON UTF-8 sans commentaires, avec `"version": 1` et la valeur de `section` intacte. Respecter les noms des propriétés, accents compris. N’ajouter aucune autre propriété.
- **Candidats** · 2 à 16 dans la banque finale. `id` commence par `p-` et se poursuit avec 1 à 48 lettres ASCII, chiffres, tirets ou underscores. Pseudos uniques, 22 caractères maximum. `bio` fait jusqu’à 300 caractères. Le thème personnel `theme` fait jusqu’à 48 caractères. `portrait` va de 0 à 7. Utiliser `"photo": null` avant l’envoi du portrait dans l’interface.
- **4 à la suite** · La section `4-a-la-suite` contient `four`. Dans `four.topics`, prévoir exactement six objets de la forme `{"name":"Titre","oral":[]}`. Titres uniques de 48 caractères au plus. `four.mystery` est l’indice secret de 0 à 5. La valeur 5 désigne le sixième thème. `oral` est une liste pouvant rester vide de 0 à 100 objets `{ "text": "...", "answer": "..." }`. Limites respectives de 1 200 et 250 caractères, indices compris.
- **Questions** · `text` non vide de 240 caractères au plus. `answer` et chaque proposition font jusqu’à 65 caractères. `gorgée` contient exactement 2 propositions et `shot` exactement 4. Dans chaque liste, la bonne réponse figure une fois écrite à l’identique. Varier sa position. Prévoir exactement 3 questions personnelles ou 2 questions par thème. Pour les thèmes, la réserve est toujours la deuxième question. Les noms des thèmes sont distincts et ne dépassent pas 32 caractères.
- **Musiques** · `title` et `artist` font jusqu’à 80 caractères. `files` contient cinq noms distincts avec extension, sans dossier ni URL, dans l’ordre **batterie, basse, instruments de fond, mélodie principale, voix**. `start` est un nombre de secondes entre 0 et 7 200 et `length` entre 1 et 60. Les cinq pistes doivent partager le même point zéro, silences compris. Sélectionner le morceau dans **Blind test**, puis choisir **Associer les fichiers par nom** et sélectionner les cinq fichiers ensemble. Les choix individuels restent disponibles. Cliquer **Importer les cinq pistes**, **Tester le mix**, puis **Enregistrer**. Les morceaux en attente d’import sont désactivés dans la régie.
- **Cartes** · Pour chaque `id`, fournir `cards.classique`, `cards.gaming` et `cards.soiree`. Chacune comporte `general` et quatre statistiques exactes du modèle, toutes des entiers de 0 à 99. La note générale est saisie séparément. `/quiz/cartes` permet de choisir le candidat, rejouer une variante et enchaîner les trois.
- **Finale et barèmes** · Modifier **Fiches de finale** et **Règles et barèmes** dans l’interface. Un export complet permet aussi de les préparer en lot depuis les sections `final` et `rules` de la banque.

Exemple de demande à ChatGPT. « Génère uniquement un JSON conforme à ce modèle. Conserve les identifiants et les clés, vérifie les nombres de questions et de propositions. Applique les limites du guide. Utilise seulement le contenu et les noms de fichiers que je fournis. » Donner le modèle et les consignes utiles à la section concernée.

## Exploitation et sauvegardes

- La base contient un état de partie unique. Une écriture verrouille sa ligne et vérifie la révision pour prévenir les doubles attributions. Les éditions de banque contrôlent aussi la version du contenu.
- L’import audio normalise les extraits en WAV mono à 32 kHz, jusqu’à 60 secondes et à durée égale pour les cinq pistes. La longueur retenue est limitée par la piste la plus courte. Le fichier transmis perd ses balises et son nom. Les sources identiques sont dédupliquées. Conserver les originaux alignés séparément et vérifier le niveau dans **Tester le mix**.
- Les JSON d’export contiennent les réponses et seulement les références des médias. Pour déplacer intégralement une émission sur un autre ordinateur, conserver également les originaux ou faire une sauvegarde PostgreSQL de la base locale. Stocker les exports dans un emplacement privé. Le dossier `quiz-backups/` est ignoré par Git.
- Le serveur local n’a besoin d’aucune variable Supabase supplémentaire pour le quiz. Pour une future Preview autorisée, appliquer la migration et actualiser les grants du rôle applicatif avant le déploiement. La configuration et la recette distante restent distinctes de la partie locale.

## Recette reproductible

`npm run test:quiz` vérifie les règles et les modèles. Les commandes `npm run test:quiz:cinema`, `npm run test:quiz:show`, `npm run test:quiz:browser` et `npm run test:quiz:recovery` utilisent Chrome et la base locale dédiée `fraudes_quiz_test`. Régler `QUIZ_TEST_ENV` sur un fichier privé avec une URL PostgreSQL loopback vers cette base et `BETTER_AUTH_URL=http://localhost:3106`. Sur ce poste, ce fichier est `$env:LOCALAPPDATA\FraudesQuiz\e2e.env`. Préparer cette base avec les migrations et le seed puis exécuter `npm run build`. Chaque test lance et arrête sa propre instance sur 3106. Les lancer successivement et laisser le port libre. Une réponse 429 après plusieurs recettes rapprochées indique la limite locale de cinq connexions par minute. Attendre une minute avant de relancer. Le test cinéma peut utiliser le dossier local du pack original via `QUIZ_PACK` (dossier contenant `manifest.json` et les WAV). Sans ce réglage, des signaux de test accompagnent la bande originale. Les captures sont dans `%TEMP%\fraudes-quiz-checks`.
