# Fraudes d’Or — Waiting Screens et Questions pour une Fraude

Full-screen experience that cycles through the Fraudes universes. Scenes share the sequence engine, countdown and audio player while keeping their visual components independent.

## Lancement local

Préparer PostgreSQL et le premier compte en suivant la procédure Mission 02 ci-dessous, puis ouvrir [la page de connexion locale](http://localhost:3000/login).

## Questions pour une Fraude · 31 décembre 2026

Sur une installation existante, installer les dépendances avec `npm ci` et appliquer la migration additive avec `npm run db:migrate` sur la base de développement. Les permissions fournies par `npm run db:seed` sont réutilisées. Un compte administrateur déjà créé reste valable.

1. Lancer `npm run dev` ou, pour une répétition sans les outils de développement, `npm run build` puis `npm run start -- -H 127.0.0.1`.
2. Se connecter sur [le site local](http://localhost:3000/login), puis ouvrir la [régie](http://localhost:3000/quiz/regie). Le lien **Diffusion** ouvre [l’écran TV](http://localhost:3000/quiz) dans un autre onglet.
3. Sur un bureau étendu, déplacer la diffusion sur la télévision, activer le son puis appuyer sur **F**. Laisser la régie sur l’ordinateur. Depuis la régie, rejouer le générique et lancer la manche 1.
4. Accéder au [contenu](http://localhost:3000/quiz/contenu) pour remplacer les exemples, régler les barèmes et exporter les sauvegardes. Les six thèmes se préparent dans **4 à la suite** et les 13 sons dans **Habillage sonore**. La régie pilote les fondus et les révélations 3D individuelles de 16 secondes. Renseigner les indices facultatifs dans **Candidats → Cartes**, puis utiliser **Régie → Cartes → Révéler à l’antenne** pour la séquence avec supporters. La [démo des cartes](http://localhost:3000/quiz/cartes) reste indépendante du jeu.

Le [guide du présentateur et de la maintenance](docs/questions-pour-une-fraude.md) décrit les règles, les touches, le format JSON, les médias, les tests et la procédure de reprise. Les exports contiennent des réponses privées. Les conserver hors de Git et de `public/`.

La [reprise de la prochaine session](docs/QUIZ_NEXT_GOAL.md) résume la recette et les priorités avant le réveillon.

## Production

```bash
npm run build
npm run start
```

The project uses Next.js with the Node.js runtime. Authentication and PostgreSQL require the server-side variables documented below. Public images, fonts and models remain under `public/`.

## Sequence and audio

Order, IDs, transitions, fallback durations and tracks are configured in `components/waiting/sequence/config.ts`. A track normally ends on the audio `ended` event; the fallback duration is only used when playback fails. The engine selects a random track the first time a screen appears, then avoids replaying its previous track when multiple tracks are configured. Music has four tracks and Rocket League has two; both use 40-second fallback durations if playback fails.

Audio files are stored under `private-audio/`, outside `public/`. The player receives them from `/api/audio/:id`, a server route with an allowlist and support for HTTP Range requests used by audio players. `next.config.ts` includes these files in production route tracing. Keep `private-audio/` alongside the Node.js server when deploying.

Les Waiting Screens et le streaming audio exigent une session Fraudes. Les pistes restent accessibles au lecteur sur la même origine et prennent en charge les requêtes HTTP Range.

## Socle d’authentification (Mission 02)

L’application utilise Better Auth avec PostgreSQL et Drizzle. La page publique `/login` accepte un pseudo et un mot de passe. L’administrateur crée les comptes. Better Auth associe au pseudo une adresse interne sous `accounts.fraudes.invalid`. Ce champ permet de satisfaire son schéma sans demander d’adresse réelle.

### Configuration locale

1. Installer PostgreSQL et créer une base locale dédiée appartenant à un rôle de connexion dédié. Par exemple, dans `psql` avec un rôle d’administration PostgreSQL, exécuter `CREATE ROLE fraudes LOGIN;`, définir son mot de passe via `\password fraudes`, puis exécuter `CREATE DATABASE fraudes_dev OWNER fraudes;`.
2. Copier `.env.example` vers `.env.local`, puis définir `DATABASE_URL`, `BETTER_AUTH_URL` et `BETTER_AUTH_SECRET`. Le secret doit être aléatoire et faire au moins 32 caractères.
3. Installer les dépendances avec `npm ci`.
4. Appliquer le schéma versionné avec `npm run db:migrate`.
5. Initialiser les rôles et permissions avec `npm run db:seed`.
6. Exécuter `npm run db:bootstrap-admin` dans un terminal interactif. Saisir un pseudo de 3 à 30 caractères (lettres, chiffres ou `_`) et un mot de passe de 12 à 128 caractères. La saisie du mot de passe est masquée.
7. Lancer `npm run dev`, se connecter sur `/login`, puis ouvrir `/profil`, `/admin/test` et les Waiting Screens via le lien Fraudes.

Le bootstrap s’exécute exclusivement en CLI sur une base sans compte. Un verrou transactionnel PostgreSQL sérialise les tentatives. Le compte, son profil et son attribution au rôle administrateur sont écrits dans la même transaction.

### Rôles et autorisation

Les sessions sont stockées côté serveur. Elles expirent après 14 jours et peuvent être renouvelées après 24 heures d’activité. La connexion est limitée à cinq tentatives en 60 secondes par IP sur Vercel, avec un compteur partagé en PostgreSQL. Hors Vercel, le serveur utilise un compteur local partagé entre les clients. La déconnexion, la désactivation et la réinitialisation administrative révoquent les sessions concernées.

Le profil et les Waiting Screens vérifient la session côté serveur. `/admin/test` vérifie également la permission `admin.test`. Les tables comportent les trois rôles initiaux `admin`, `member` et `participant_31_dec`. Le participant reçoit la permission dédiée `events.2026-12-31.participate`. Les futures attributions d’un rôle ou d’une permission à un événement utilisent respectivement `event_user_roles` et `event_user_permissions`.

| Tables | Contenu |
| --- | --- |
| `user`, `session`, `account`, `verification`, `rateLimit` | Identités Better Auth, sessions, identifiants hachés, vérifications et limitation des requêtes |
| `profiles` | Profil lié à l’utilisateur |
| `roles`, `permissions`, `user_roles`, `role_permissions`, `user_permissions` | Rôles, permissions et attributions globales |
| `events`, `event_user_roles`, `event_user_permissions` | Événements et attributions propres à chacun |

### Gestion des comptes

Depuis un client de même origine avec un cookie de session administrateur, envoyer une requête `POST /api/admin/accounts` avec `Content-Type: application/json` et l’en-tête `Origin` du site. L’API vérifie la session, le rôle administrateur et la permission correspondant à l’opération. Utiliser l’identifiant retourné par la création pour les opérations suivantes.

| `operation` | Champs JSON | Succès |
| --- | --- | --- |
| `create` | `username`, `password`, `roleKey` (`member` ou `participant_31_dec`) | `201` avec `id` et `username` |
| `setDisabled` | `userId`, `disabled` (booléen) | `204` |
| `resetPassword` | `userId`, `password` | `204` |
| `revokeSessions` | `userId` | `204` |
| `delete` | `userId` | `204` |

Le compte administrateur principal est protégé contre ces mutations par l’API de gestion des comptes.

### Environnements

| Environnement | Base | Outils et configuration |
| --- | --- | --- |
| Local | PostgreSQL sur loopback, base dédiée | `.env.local` et commandes `db:migrate`, `db:seed`, `db:bootstrap-admin`. Les tests auth utilisent PGlite en mémoire. |
| Preview | Projet Supabase Free dédié à `feat/base-site` | Vercel Preview pour l’application et `.env.preview.local` pour la maintenance opérateur. |
| Production | Projet PostgreSQL séparé à créer lors d’une mission ultérieure | Configuration réservée à `main`, avec ses propres identifiants et son propre secret. Les commandes de cette mission refusent la maintenance sur Vercel. |

### Création du projet Supabase Preview

1. Sur le [dashboard Supabase](https://supabase.com/dashboard), choisir une organisation Free, cliquer sur **New project**, nommer le projet `fraudes-preview` et choisir une région proche des fonctions Vercel, par exemple en Europe. Stocker le mot de passe PostgreSQL dans un gestionnaire de mots de passe. Le plan Free peut suspendre le projet après une période d’inactivité. [Mise en pause des projets Free](https://supabase.com/docs/guides/platform/free-project-pausing)
2. Dans **Advanced Options**, désactiver **Enable Data API**. Pour un projet existant, vérifier le bouton dans **Integrations → Data API**. Si **Automatically expose new tables** est proposé, le laisser désactivé. L’application utilise PostgreSQL via Drizzle et Better Auth. Elle n’a besoin d’aucune clé Supabase ni d’aucune politique d’accès REST ou GraphQL. [Protection de la Data API](https://supabase.com/docs/guides/api/securing-your-api)
3. Dans **Database Settings → SSL Configuration**, activer **Enforce SSL on incoming connections**, puis choisir **Download Certificate**. Dans **Connect**, relever les paramètres des modes **Transaction pooler** (port `6543`) et **Session pooler** (port `5432`). Copier l’hôte exact affiché et la référence du projet Preview depuis le dashboard. [Connexion PostgreSQL et SSL](https://supabase.com/docs/guides/database/connecting-to-postgres)
4. Après confirmation que le dashboard est ouvert sur le projet Preview dédié, créer le marqueur et le rôle applicatif dans **SQL Editor → New query**. Remplacer `REFERENCE_DU_PROJET_PREVIEW` par la référence publique affichée dans le dashboard avant d’exécuter le SQL. Le marqueur est comparé à `FRAUDES_PREVIEW_PROJECT_REF` avant les opérations de maintenance.

   ```sql
   BEGIN;
   CREATE SCHEMA IF NOT EXISTS fraudes_infra;
   REVOKE ALL ON SCHEMA fraudes_infra FROM PUBLIC, anon, authenticated, service_role;

   CREATE TABLE IF NOT EXISTS fraudes_infra.preview_target (
     singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
     project_ref text NOT NULL CHECK (project_ref ~ '^[a-z0-9]{20}$')
   );

   INSERT INTO fraudes_infra.preview_target (singleton, project_ref)
   VALUES (true, 'REFERENCE_DU_PROJET_PREVIEW')
   ON CONFLICT (singleton) DO NOTHING;

   DO $$
   BEGIN
     IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fraudes_preview_app') THEN
       CREATE ROLE fraudes_preview_app LOGIN NOINHERIT NOSUPERUSER
         NOCREATEROLE NOCREATEDB NOREPLICATION NOBYPASSRLS;
     END IF;
   END
   $$;
   GRANT CONNECT ON DATABASE postgres TO fraudes_preview_app;
   COMMIT;
   ```

5. Se connecter avec `psql` et le **Session pooler**, en reprenant le nom d’hôte, la référence et le chemin du certificat. `-W` fait saisir le mot de passe de l’opérateur dans le terminal. Dans `psql`, vérifier le marqueur avec `SELECT project_ref FROM fraudes_infra.preview_target WHERE singleton;`. Après avoir vérifié la référence, utiliser la transaction ci-dessous pour définir le mot de passe applicatif. La saisie se fait dans le terminal et les réglages de journalisation sont rétablis à la fin de la transaction. [Connexion Supabase avec psql](https://supabase.com/docs/guides/database/psql) · [Configuration des identifiants sans exposition dans les journaux](https://supabase.com/kb/troubleshooting/provisioning-credentials-without-log-exposure)

   ```text
   psql "host=POOLER_HOST port=5432 dbname=postgres user=postgres.PROJECT_REF sslmode=verify-full sslrootcert='CHEMIN_DU_CERTIFICAT'" -W -v ON_ERROR_STOP=1
   ```

   ```text
   BEGIN;
   SET LOCAL log_statement = 'none';
   SET LOCAL log_min_error_statement = 'panic';
   SET LOCAL log_min_messages = 'fatal';
   SET LOCAL pg_stat_statements.track = 'none';
   \password fraudes_preview_app
   COMMIT;
   \q
   ```

### Variables Preview

Renseigner les variables côté serveur. Les deux chaînes PostgreSQL doivent être sans paramètres d’URL. Encoder les caractères réservés du mot de passe dans le composant mot de passe de l’URI. Garder les valeurs réelles hors de Git et des journaux, sans préfixe `NEXT_PUBLIC_`.

| Variable | Où la définir | Valeur |
| --- | --- | --- |
| `FRAUDES_PREVIEW_PROJECT_REF` | Vercel Preview et `.env.preview.local` | Référence du projet Supabase Preview dédié |
| `DATABASE_URL` | Vercel Preview et `.env.preview.local` | Transaction pooler `6543`, avec l’utilisateur `fraudes_preview_app.PROJECT_REF` |
| `DATABASE_MIGRATION_URL` | `.env.preview.local` uniquement | Session pooler `5432`, avec l’utilisateur `postgres.PROJECT_REF` |
| `DATABASE_SSL_CA` | Vercel Preview et `.env.preview.local` | Certificat racine Supabase téléchargé, avec les sauts de ligne encodés en `\n`. Sur le projet Fraudes Preview, Node.js a besoin de ce certificat pour reconnaître la chaîne du pooler. |
| `BETTER_AUTH_URL` | Vercel Preview, facultatif | Surcharge de l’origine HTTPS, sans chemin. Pour le premier déploiement, laisser la variable absente et utiliser l’origine fournie par `VERCEL_BRANCH_URL`, ou par `VERCEL_URL` si la première est absente. Le bootstrap CLI est indépendant de cette variable. |
| `BETTER_AUTH_SECRET` | Vercel Preview et `.env.preview.local` | Secret Preview aléatoire d’au moins 32 caractères |

Postgres.js conserve un client au niveau du module et une connexion par instance Vercel. En mode transaction, il utilise `prepare: false` et limite le pipelining à une requête. Le code exige TLS avec contrôle du certificat et du nom d’hôte pour les deux poolers. Le rôle d’exécution a uniquement les droits de lecture et d’écriture sur les tables applicatives. Les migrations utilisent le pooler de session, accessible en IPv4, et un identifiant opérateur distinct. [Postgres.js sur Supabase](https://supabase.com/docs/guides/database/postgres-js)

### Migrations et initialisation Preview

Les migrations versionnées dans `drizzle/` restent la source du schéma. Si `db/schema.ts` évolue, lancer `npm run db:generate` et relire le SQL. Exécuter les migrations manuellement après confirmation de la cible et une opération à la fois. Le build Vercel ne lance aucune migration.

1. Créer le fichier ignoré `.env.preview.local` avec les valeurs Preview du tableau. Utiliser un terminal sans variables d’un autre environnement déjà exportées. Installer les dépendances avec `npm ci`.
2. Lancer `npm run db:migrate:preview`. Le port, l’hôte, le rôle et la référence sont contrôlés, puis le marqueur en base est vérifié avant que le migrateur Drizzle puisse écrire.
3. Après la troisième migration, revenir au **SQL Editor** du projet Preview et exécuter le contenu de [supabase-preview-grants.sql](scripts/supabase-preview-grants.sql). Il accorde au rôle applicatif l’accès aux 17 tables, dont 3 pour le quiz, et retire ces privilèges aux rôles de la Data API. Réexaminer ce SQL quand des tables sont ajoutées.
4. Exécuter `npm run db:seed:preview`, puis `npm run db:bootstrap-admin:preview` une seule fois dans un terminal interactif. Le bootstrap utilise `BETTER_AUTH_SECRET` et crée le compte directement en base, sans domaine Vercel ni session navigateur. Les migrations, les grants et l’initialisation des rôles peuvent être réappliqués. Le bootstrap s’arrête si un compte existe déjà.
5. Exécuter `npm run db:verify:preview`. Cette vérification en lecture compare les migrations appliquées au journal, contrôle les rôles et le premier administrateur, puis teste la connexion applicative et les droits SQL. Vérifier également dans le dashboard que **Enable Data API** est désactivé.

### Vercel Preview

1. Sur le projet Vercel déjà lié au dépôt, vérifier que l’environnement Production est associé à `main`. Dans **Settings → Environment Variables**, vérifier que les variables système sont exposées. Si ce réglage est désactivé, demander l’autorisation avant de changer ce paramètre global. [Variables système Vercel](https://vercel.com/docs/environment-variables/system-environment-variables)
2. Ajouter `FRAUDES_PREVIEW_PROJECT_REF`, `DATABASE_URL`, `DATABASE_SSL_CA` et `BETTER_AUTH_SECRET` dans **Settings → Environment Variables → Preview → Specific branch → feat/base-site**. Choisir le type **Secret** pour l’URI PostgreSQL et le secret Better Auth. Vérifier que la branche n’hérite ni d’un `BETTER_AUTH_URL` imposé à toutes les Preview ni de `BETTER_AUTH_TRUSTED_ORIGINS`. Si une variable partagée impose un autre domaine, traiter ce point avant le push en préservant la configuration de `dev`. Le preset doit être **Next.js**, le dossier racine doit être celui de l’application et le build doit exécuter uniquement `npm run build`. [Variables Vercel par branche](https://vercel.com/docs/environment-variables)
3. Après autorisation explicite, créer le commit et pousser `feat/base-site` sur le dépôt déjà lié au projet Vercel. Le push peut déclencher automatiquement le premier Preview de la branche. Vérifier que le déploiement est marqué **Preview** et lié au bon commit. [Déploiements depuis Git](https://vercel.com/docs/git)
4. Ouvrir l’URL de branche générée par Vercel pour la recette. Les cookies Fraudes sont propres à ce domaine et Better Auth n’accepte que cette origine pour les requêtes navigateur. Une surcharge explicite de `BETTER_AUTH_URL` s’applique à partir du déploiement suivant. [Protection des déploiements Vercel](https://vercel.com/docs/deployment-protection) · [Application des variables Vercel](https://vercel.com/docs/environment-variables/managing-environment-variables)

### Avant commit et push des Missions 02 et 02.5

- [ ] Vérifier la branche `feat/base-site`, les fichiers suivis et les nouveaux fichiers. Inclure les deux migrations avec leurs métadonnées et le modèle `.env.example`. Garder les fichiers `.env` réels et `.vercel/` hors du commit.
- [ ] Vérifier `npm ci`, `npm run test:auth`, `npm run test:infra`, `npm run db:generate`, le build et TypeScript. Relever séparément les résultats du lint sur le périmètre des missions et du lint global.
- [ ] Créer le premier administrateur par la CLI et exécuter `npm run db:verify:preview` sur Supabase.
- [ ] Vérifier les quatre variables limitées à la branche, leurs éventuels héritages et le rattachement de la branche au projet Vercel existant. Obtenir l’autorisation explicite du commit et du push avant le premier déclenchement Preview.

### Recette Preview après déploiement

- Dans une session sans cookie Fraudes, vérifier la redirection de `/` et `/profil` vers `/login`, ainsi que la réponse `401` d’une piste, par exemple `/api/audio/7f2a9c`.
- Sur l’origine HTTPS canonique, tester un mot de passe invalide puis une connexion administrateur. Vérifier le cookie `Secure`, `HttpOnly` et `SameSite=Lax`, actualiser `/profil` et ouvrir `/admin/test`.
- Créer un membre de recette via l’API d’administration. Dans un navigateur distinct, vérifier sa connexion, le refus sur `/admin/test`, la lecture d’au moins deux scènes et les réponses HTTP Range `206` pour l’audio.
- Désactiver le membre avec la session administrateur, actualiser la page membre, vérifier le refus audio et tenter une nouvelle connexion. Tester enfin la déconnexion administrateur et l’accès à une page protégée.

En local, `npm run test:auth` applique les migrations sur PGlite en mémoire et exerce l’authentification, les sessions, les permissions et les attributs du cookie HTTPS. `npm run test:infra` vérifie les garde-fous de configuration. Lancer `npm run build` avec les variables locales, puis `npm run typecheck`. Exécuter ensuite la recette sur le domaine Preview après autorisation de déploiement.

The Music and Rocket League tracks are configured as opaque IDs in `config.ts` and mapped to private filenames by the audio route.

## Rocket League assets

Public GLBs are under `public/models/rocket-league/`. Octane and Fennec are normalized from their bounding boxes because their glTF scenes contain a parent scale transform of 100. The ball, Octane and Fennec are loaded by the scene and share Three.js GLTF caching.

## Publishing

Do not commit secrets or `.env` files. No GitHub push or external deployment is performed automatically.
