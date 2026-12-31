# Préparer et sauvegarder le quiz

## Formats à donner à ChatGPT

Dans **Contenu → Import et sauvegardes**, importe les sections JSON dans le brouillon puis enregistre. Importe les [candidats](quiz-modeles/candidats.json) avant leurs questions et leurs [cartes](quiz-modeles/cartes.json). Utilise les mêmes identifiants `p-…` dans les fichiers qui ciblent un candidat. Dans **Candidats → Portrait**, choisis le rôle **Présentateur** pour garder son profil et ses cartes dans la régie sans le faire jouer. Dans un fichier de profils, la clé facultative `role` vaut `"presenter"` ou `"candidate"`. Les anciens fichiers sans cette clé restent compatibles. Si la personne a déjà joué dans la partie active, exporte cette partie avant de commencer une nouvelle partie et de modifier son rôle.

| Manche | Format exact |
| --- | --- |
| 1 · Présentations | [Modèle](quiz-modeles/questions-manche-1.json). Objet `{ "version": 1, "section": "questions-manche-1", "players": [...] }`. Chaque entrée de `players` contient `id` et `questions`, une liste de **3** questions au format ci-dessous. |
| 2 · 31 thèmes | [Modèle](quiz-modeles/themes.json). Objet `{ "version": 1, "section": "themes", "themes": [...] }`. Exactement **31** entrées `{ "name": "...", "questions": [...] }`, chacune avec **2** questions au format ci-dessous. La seconde est la question de réserve. Les titres sont uniques et font jusqu’à 32 caractères. |
| 3 · Blind test | [Modèle](quiz-modeles/musiques.json). Objet `{ "version": 1, "section": "musiques", "songs": [...] }`. Chaque entrée contient `title`, `artist`, `files`, `start` et `length`. Les fichiers restent à associer dans **Blind test** après l’import du manifeste. |
| 4 · 4 à la suite | [Modèle](quiz-modeles/4-a-la-suite.json). Objet `{ "version": 1, "section": "4-a-la-suite", "four": { "mystery": 5, "topics": [...] } }`. Six thèmes `{ "name": "...", "oral": [...] }`, titres uniques de 48 caractères au plus. `mystery` va de 0 à 5. Chaque `oral` contient jusqu’à 100 fiches. Préparer 10 fiches par thème pour la soirée. |
| 5 · Face-à-face | Dans une **banque complète** exportée depuis l’éditeur, remplace uniquement la propriété racine `final` par une liste de fiches. Le format accepte jusqu’à 200 fiches. Il n’existe pas de section JSON indépendante pour cette manche. L’éditeur permet aussi de les saisir une par une puis d’enregistrer. |

Les manches 1 et 2 utilisent exactement cet objet par question.

```json
{
  "text": "Combien de faces possède un dé classique ?",
  "answer": "Six",
  "gorgée": ["Quatre", "Six"],
  "shot": ["Huit", "Quatre", "Six", "Dix"]
}
```

`text` fait jusqu’à 240 caractères. `answer` et les propositions font jusqu’à 65 caractères et sont non vides. Les propositions de chaque liste sont distinctes et comprennent la bonne réponse écrite à l’identique. Pour le blind test, `title` et `artist` font jusqu’à 80 caractères. `files` contient exactement cinq noms de fichiers distincts, sans chemin, dans l’ordre batterie, basse, instruments de fond, mélodie principale, voix. `start` va de 0 à 7 200 et `length` de 1 à 60, en secondes. Fournir des pistes alignées au même point zéro. Le manifeste accepte jusqu’à 100 morceaux.

Les fiches des manches 4 et 5 utilisent exactement cet objet. `text` fait jusqu’à 1 200 caractères et `answer` jusqu’à 250, tous deux non vides. Pour la finale les indices progressifs peuvent être séparés par des retours de ligne dans `text`.

```json
{
  "text": "Je suis un objet servant à mesurer le temps.\nOn me retourne à la fin de chaque cycle.\nJe contiens du sable.",
  "answer": "Un sablier"
}
```

Demande type à ChatGPT. « Produis du JSON UTF-8 conforme au modèle fourni, sans commentaire ni clé ajoutée. Conserve les identifiants et les accents des clés. Respecte les cardinalités, les limites de longueur et l’ordre des entrées. N’invente aucun nom de fichier ou renseignement sur les participants. »

## Sauvegarde portable avec les médias

Exécuter depuis le dépôt avec le dossier de destination placé hors de Git et de tout partage public. Le dossier d’export doit être nouveau. Les questions, réponses et portraits y sont lisibles par les personnes ayant accès au dossier. L’archive contient la banque, une sauvegarde de la partie, un manifeste SHA-256 et tous les médias référencés. Les comptes, sessions et l’historique d’annulation restent propres à chaque base.

```powershell
$archive = Join-Path $env:LOCALAPPDATA 'FraudesQuiz/backups/contenu-final'
# Exporter depuis Preview
npx tsx --env-file=.env.preview.local scripts/quiz-transfer.ts --preview export $archive
# Vérifier le paquet avec la configuration locale
npx tsx scripts/quiz-transfer.ts check $archive
# Ajouter les médias manquants côté local, sans écraser d’enregistrement
npx tsx scripts/quiz-transfer.ts stage $archive
```

Pour le trajet inverse, utilise `export` avec la configuration locale et `--env-file=.env.preview.local` avec `--preview stage` pour la destination Preview. Le script contrôle le marqueur de la base Preview. Les commandes `stage` peuvent être rejouées. Elles ajoutent uniquement les médias manquants et annulent la transaction si un identifiant a des octets différents.

Dans l’éditeur **de destination**, importe ensuite `banque.json` pour démarrer avec ce contenu ou `partie.json` puis **Restaurer la partie** pour récupérer les scores et les chronomètres en pause. L’éditeur demande une confirmation avant de remplacer la partie active. Avant de le faire, exporte aussi la destination si elle contient des données à conserver. Les fichiers audio intégrés aux cinématiques font partie du dépôt et sont servis avec la version de l’application.

Sur Vercel, conserver les logos sous 4,5 Mo pour l’upload. Les portraits et pistes audio sont préparés dans le navigateur. Les clips enregistrés restent en dessous de la limite de taille. Le transfert via terminal parle directement à PostgreSQL et ne fait pas passer le dossier de médias par une fonction Vercel.
