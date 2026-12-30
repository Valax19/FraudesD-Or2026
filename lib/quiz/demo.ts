import { bankSchema, type Bank, type Question } from "./model";

// These rehearsal cards live on the server. They are never imported by the TV.
function card(source: string, seed: number): Question {
  const [text, answer, b, c, d] = source.split("|");
  const pool = [answer, b, c, d];
  const pos = (seed * 7 + text.length) % 4;
  const shot = [...pool.slice(pos), ...pool.slice(0, pos)] as Question["shot"];
  return { text, answer, gorgée: seed % 2 ? [b, answer] : [answer, b], shot };
}

const cast = [
  ["Nova", "Projectionniste de minuit. Elle devine la fin des films avant le générique du début.", "Dans les coulisses",
    "Quel objet claque au début d’une prise ?|Un clap|Un micro|Un trépied|Un projecteur",
    "Comment appelle-t-on une brève apparition d’une personnalité dans un film ?|Un caméo|Un synopsis|Un casting|Un fondu",
    "Quel spécialiste assemble les plans d’un film ?|Le monteur|Le cadreur|Le perchiste|Le costumier"],
  ["Malo", "Astronaute du dimanche. Son premier vol vers la Lune est prévu dès qu’il aura retrouvé ses clés.", "Cap sur les étoiles",
    "Quelle planète surnomme-t-on la planète rouge ?|Mars|Vénus|Saturne|Mercure",
    "Quel est le satellite naturel de la Terre ?|La Lune|Le Soleil|Io|Titan",
    "Quelle étoile éclaire notre système planétaire ?|Le Soleil|Sirius|Véga|Altaïr"],
  ["Alba", "Cheffe improvisée. Sa spécialité est de transformer trois restes en un dîner de gala.", "La brigade de minuit",
    "Quel fruit entre dans la composition du guacamole ?|L’avocat|La mangue|La pomme|Le kiwi",
    "Que fait-on aux blancs d’œufs pour obtenir une meringue ?|On les monte en neige|On les fait frire|On les congèle|On les filtre",
    "Quelle céréale utilise-t-on dans le risotto classique ?|Le riz|Le blé|Le seigle|L’avoine"],
  ["Orion", "Animateur de radio nocturne. Il a toujours le dernier mot, même après la coupure du micro.", "Ondes et décibels",
    "Avec quel appareil enregistre-t-on une voix ?|Un micro|Une enceinte|Un métronome|Un casque",
    "Que règle le bouton de volume ?|Le niveau sonore|La vitesse|La fréquence de la station|Le panorama",
    "Combien de canaux utilise un enregistrement stéréo classique ?|Deux|Trois|Quatre|Un"],
];
const topicNames = ["Les couleurs", "Calcul mental", "En cuisine", "Instruments", "Sur grand écran", "Jeux de société"];
const quick = [
  "Couleur d’une banane mûre|Jaune;Du ciel sans nuages|Bleu;Du gazon frais|Vert;De la neige fraîche|Blanc;Du charbon|Noir;Du rubis|Rouge;Du mélange de rouge et de jaune|Orange;Du mélange de rouge et de bleu en peinture|Violet;Du flamant rose|Rose;Du citron jaune|Jaune",
  "Deux fois six|12;Neuf moins trois|6;Douze plus onze|23;Sept fois sept|49;Trente divisé par trois|10;La moitié de cent|50;Dix au carré|100;Trois fois huit|24;Sept plus cinq|12;Vingt moins treize|7",
  "Ustensile pour égoutter les pâtes|Passoire;Légume qui fait pleurer quand on le coupe|Oignon;Appareil qui garde les aliments au frais|Réfrigérateur;Ingrédient principal d’une omelette|Œuf;Céréale des sushis|Riz;Fruit du cidre de pomme|Pomme;Couleur du chocolat blanc|Blanc;Plat italien circulaire garni|Pizza;Pain long et fin français|Baguette;Fruit de la vigne|Raisin",
  "Nombre de cordes d’une guitare classique|Six;Instrument à touches noires et blanches et à cordes frappées|Piano;Objet qui bat la mesure|Métronome;Baguette qui frotte les cordes du violon|Archet;Famille des tambours|Percussions;Instrument à coulisse des cuivres|Trombone;Deux disques métalliques à frapper|Cymbales;Instrument à soufflet du bal musette|Accordéon;Instrument triangulaire à cordes pincées|Harpe;Nombre de cordes du violon classique|Quatre",
  "Objet qui ouvre une séance de tournage|Clap;Salle où l’on projette des films|Cinéma;Personne qui réalise un film|Réalisateur;Courte publicité pour un film|Bande-annonce;Texte qui apparaît en bas de l’écran|Sous-titres;Doublage des scènes dangereuses|Cascade;Liste des participants au film|Générique;Film qui fait rire|Comédie",
  "Pièce à protéger aux échecs|Roi;Nombre de cases d’un échiquier|64;Nombre de faces d’un dé classique|6;Dernière carte au poker après le tournant|Rivière;Nombre de joueurs dans un duel|2;Jeu de mots à lettres et cases bonus|Scrabble;Objet déplacé sur un plateau|Pion;Couleur du cœur dans un jeu de cartes|Rouge",
];

const board = [
  ["Minuit", "Combien de secondes séparent 23 h 59 de minuit ?|60|30|90|120", "Que change-t-on traditionnellement à minuit le 31 décembre ?|D’année|De siècle chaque année|De fuseau horaire|De saison"],
  ["À table", "Quel couvert a des dents ?|La fourchette|La cuillère|Le verre|La serviette", "Dans quel récipient verse-t-on la soupe à table pour la servir ?|La soupière|La cafetière|Le saladier|La carafe"],
  ["Échec et mat", "Quelle pièce saute par-dessus les autres aux échecs ?|Le cavalier|La tour|Le roi|Le fou", "Combien de cases compte un échiquier classique ?|64|32|81|100"],
  ["À vos marques", "Que passe-t-on lors d’un relais en athlétisme ?|Un témoin|Un drapeau|Une balle|Une médaille", "Quelle forme possède une piste d’athlétisme de stade ?|Ovale|Carrée|Triangulaire|En huit"],
  ["Vertige", "Quel instrument indique une altitude ?|L’altimètre|Le chronomètre|La boussole|Le thermomètre", "Quelle direction indique l’aiguille aimantée rouge d’une boussole ?|Le nord magnétique|Le sud|L’est|L’ouest"],
  ["Planète bleue", "Quel est le plus vaste océan ?|Pacifique|Indien|Arctique|Atlantique", "Quel est le nom de notre planète ?|Terre|Mars|Vénus|Jupiter"],
  ["Les mots", "Quel est le pluriel de cheval ?|Chevaux|Chevals|Chevaus|Chevales", "Lequel de ces mots est un verbe à l’infinitif ?|Danser|Bal|Scène|Rapide"],
  ["Cinéma", "Comment nomme-t-on le texte qui défile à la fin d’un film ?|Le générique|La bande-annonce|Le scénario|L’affiche", "Comment nomme-t-on un film de courte durée ?|Un court métrage|Un épisode pilote|Une trilogie|Un long métrage"],
  ["L’heure tourne", "Combien de minutes y a-t-il dans deux heures ?|120|100|60|180", "Quelle aiguille indique les heures sur une montre classique ?|La petite|La grande|La trotteuse|La boussole"],
  ["Dans la poche", "Que protège une coque de téléphone ?|Le téléphone|Les clés|Les lunettes|Le portefeuille", "Quel objet ouvre une serrure classique ?|Une clé|Une pièce|Un ticket|Un crayon"],
  ["Plein phare", "Quel véhicule roule sur des rails ?|Un tramway|Un vélo|Une moto|Un bus", "Quel véhicule flotte sur l’eau ?|Un voilier|Une berline|Un camion|Un métro"],
  ["Météo", "Quelle précipitation forme des flocons ?|La neige|La pluie|La grêle|La rosée", "Qu’entend-on pendant un orage ?|Le tonnerre|Un éclair|Une éclaircie|Un arc-en-ciel"],
  ["Tout en rythme", "Quel mot désigne la vitesse d’un morceau ?|Tempo|Solo|Accord|Refrain", "Quel ensemble chante à plusieurs voix ?|Une chorale|Un quatuor à cordes|Une fanfare|Un orchestre à vents"],
  ["Bon voyage", "Quel document présente les frontières sur papier ?|Une carte|Un billet|Un reçu|Un menu", "Où les avions décollent-ils ?|À l’aéroport|Au port|À la gare|Au garage"],
  ["Pixel parfait", "Quel périphérique permet de déplacer le pointeur ?|La souris|Le micro|Le haut-parleur|Le scanner", "Quel composant affiche les images ?|L’écran|Le clavier|Le pavé tactile|Le routeur"],
  ["Faits de jeu", "Combien de faces possède un dé cubique ?|Six|Cinq|Huit|Dix", "Quelle couleur est absente d’un jeu de cartes français classique ?|Le trèfle bleu|Le pique noir|Le cœur rouge|Le carreau rouge"],
  ["La ménagerie", "Quel animal ronronne le plus souvent sur le canapé ?|Le chat|Le canard|Le poisson|Le cheval", "Quel oiseau fait la roue ?|Le paon|L’autruche|Le merle|La poule"],
  ["Formes libres", "Combien de côtés possède un hexagone ?|Six|Sept|Huit|Cinq", "Quelle figure plane possède trois côtés ?|Le triangle|Le cercle|Le rectangle|Le losange"],
  ["Le grand bain", "Avec quoi se propulse-t-on en aviron ?|Des rames|Un volant|Une hélice|Une pédale", "Quel accessoire permet de respirer à la surface, visage sous l’eau ?|Un tuba|Un bonnet|Des palmes|Un masque seul"],
  ["Jeux de piste", "Quelle empreinte laisse un vélo dans la boue ?|Un pneu|Une patte|Une chaussure|Une main", "Qu’utilise-t-on pour grossir un indice ?|Une loupe|Une gomme|Une boussole|Un sifflet"],
  ["Le jardin", "Quel arbre produit les pommes ?|Le pommier|Le poirier|Le cerisier|Le figuier", "Quelle partie de la plante absorbe l’eau du sol ?|Les racines|La fleur|Le fruit|Les pétales"],
  ["En scène", "Qu’applaudit le public après un spectacle ?|Les artistes|Les sièges|Les murs|Le plafond", "Comment nomme-t-on l’espace caché sur les côtés de la scène ?|Les coulisses|La fosse|Le balcon|Le parterre"],
  ["Le dressing", "Que porte-t-on généralement aux mains en hiver ?|Des gants|Des chaussettes|Des bottes|Une écharpe", "Que serre une ceinture de pantalon ?|La taille|Les poignets|Le cou|La tête"],
  ["Les quatre saisons", "Quelle saison suit le printemps ?|L’été|L’hiver|L’automne|Le printemps", "Quelle saison précède le printemps ?|L’hiver|L’été|L’automne|Le printemps"],
  ["Sur la route", "Quelle couleur de feu impose l’arrêt ?|Rouge|Vert|Blanc|Bleu", "Combien de roues a un tricycle ?|Trois|Deux|Quatre|Une"],
  ["Photomaton", "Que déclenche-t-on pour éclairer un portrait sombre ?|Le flash|Le zoom|Le retardateur|Le filtre", "Quel objet stabilise l’appareil sur trois pieds ?|Un trépied|Un miroir|Un objectif|Un cadre"],
  ["Un peu de logique", "Complétez la suite des doubles. 2, 4, 8…|16|12|14|10", "Complétez la suite des nombres impairs. 1, 3, 5…|7|6|8|9"],
  ["Ça brille", "Quel métal précieux est de couleur jaune dans sa forme pure ?|L’or|L’argent|Le platine|Le fer", "Quel objet réfléchit votre image ?|Un miroir|Un rideau|Un tapis|Un coussin"],
  ["Au ralenti", "Quel animal porte sa maison en spirale ?|L’escargot|La limace|La fourmi|La taupe", "Quelle commande fige une vidéo ?|Pause|Lecture|Avance|Volume"],
  ["À la lettre", "Quelle lettre vient après le F dans l’alphabet français ?|G|E|H|I", "Combien de lettres comporte le mot FRAUDE ?|Six|Cinq|Sept|Huit"],
  ["Dernier appel", "Combien de jours compte décembre ?|31|30|28|29", "Quel mois suit décembre ?|Janvier|Novembre|Février|Mars"],
];

export function demoBank(): Bank {
  return bankSchema.parse({
    version: 1,
    players: cast.map(([name, bio, theme, ...cards], i) => ({
      id: `p-${i + 1}`, name, bio, theme, photo: null, portrait: i,
      questions: cards.map((q, j) => card(q, i + j)),
    })),
    four: { mystery: 5, topics: quick.map((lines, i) => ({
      name: topicNames[i],
      oral: lines.split(";").map(line => {
        const [text, answer] = line.split("|");
        return { text, answer };
      }),
    })) },
    themes: board.map(([name, a, b], i) => ({ name, questions: [card(a, i), card(b, i + 1)] })),
    songs: [{ title: "Signal de minuit", artist: "Studio Démo", tracks: "demo" }],
    final: [
      { text: "Je suis un objet que l’on retourne. Je mesure le temps sans pile. Deux compartiments et du sable me composent. Qui suis-je ?", answer: "Un sablier" },
      { text: "Je suis sur le plateau. Je transforme un son en signal électrique. On me tend à celui qui a la parole. Qui suis-je ?", answer: "Un microphone" },
      { text: "Je peux être de poche ou mural. Je possède douze pages le plus souvent. Ma dernière case est celle du 31 décembre. Qui suis-je ?", answer: "Un calendrier" },
      { text: "On me tire dans le ciel. J’éclate en gerbes de couleurs. J’annonce souvent la nouvelle année. Qui suis-je ?", answer: "Un feu d’artifice" },
      { text: "Je suis une couleur et un métal. Mon symbole chimique est Au. Je donne mon nom à la cérémonie des Fraudes. Qui suis-je ?", answer: "L’or" },
    ],
    rules: { modes: [1, 3, 5], jokers: [1, 1, 1], transfer: 3, secondTransfer: 0, music: [5, 4, 3, 2, 1], artist: 1, streakSeconds: 40, streak: [0, 1, 3, 5, 10], zones: [5, 5, 5, 5], target: 12 },
  });
}
