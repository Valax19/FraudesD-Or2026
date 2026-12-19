# Fraudes - Waiting Screens

Full-screen experience that cycles through the Fraudes universes. Scenes share the sequence engine, countdown and audio player while keeping their visual components independent.

## Development

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Production

```bash
npm run build
npm run start
```

The project uses Next.js with the Node.js runtime. No environment variables are currently required. Public images, fonts and models remain under `public/`.

## Sequence and audio

Order, IDs, transitions, fallback durations and tracks are configured in `components/waiting/sequence/config.ts`. A track normally ends on the audio `ended` event; the fallback duration is only used when playback fails. The engine selects a random track the first time a screen appears, then avoids replaying its previous track when multiple tracks are configured. Music has four tracks and Rocket League has two; both use 40-second fallback durations if playback fails.

Audio files are stored under `private-audio/`, outside `public/`. The player receives them from `/api/audio/:id`, a server route with an allowlist and support for HTTP Range requests used by audio players. `next.config.ts` includes these files in production route tracing. Keep `private-audio/` alongside the Node.js server when deploying.

The route hides static file paths and names and rejects arbitrary file paths. It is not authentication: a visitor can still retrieve the audio bytes their browser requests. The project has no login or access control system.

The Music and Rocket League tracks are configured as opaque IDs in `config.ts` and mapped to private filenames by the audio route.

## Rocket League assets

Public GLBs are under `public/models/rocket-league/`. Octane and Fennec are normalized from their bounding boxes because their glTF scenes contain a parent scale transform of 100. The ball, Octane and Fennec are loaded by the scene and share Three.js GLTF caching.

## Publishing

Do not commit secrets or `.env` files. No GitHub push or external deployment is performed automatically.
