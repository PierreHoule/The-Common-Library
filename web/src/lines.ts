// What the registrar and the cataloguer say. Two languages, as with the librarian; each a little drier in their own way.

import type { Tongue } from "./speech.ts";

let turn = 0;
const one = (...ways: string[]) => ways[turn++ % ways.length];
export const lines = (t: Tongue) => {
  const say = (en: string, fr: string) => (t === "fr" ? fr : en), many = (v: number, en: string, fr: string) => say(`${v.toLocaleString("en")} ${en}${v === 1 ? "" : "s"}`, `${v.toLocaleString("fr-CA")} ${fr}${v > 1 ? "s" : ""}`);
  return {
    registrar: {
      hello: () => say(one("A site, a list, or a handful at random? I quote first. Nothing is ordered without your signature.", "Good day. What shall we send for? The quote costs nothing."), one("Un site, une liste, ou une poignée au hasard ? Je fais d'abord un devis. Rien n'est commandé sans votre signature.", "Bonjour. Que faisons-nous venir ? Le devis est gratuit.")),
      reach: () => say("To answer, I must read part of the index. That is a download, so it is yours to allow.", "Pour répondre, je dois lire une partie de l'index. C'est un téléchargement : à vous de l'autoriser."),
      reading: () => say("One moment. I am reading the index.", "Un instant. Je lis l'index."),
      absent: () => say("The crawl has nothing from there, not so much as a closed door. I cannot order what was never collected.", "Le crawl n'a rien de là, pas même une porte close. Je ne peux pas commander ce qui n'a jamais été recueilli."),
      barred: () => say("The crawler read the site's robots.txt and took nothing else. That usually means it was asked to stay out.", "Le robot a lu le robots.txt du site et n'a rien pris d'autre. D'ordinaire, c'est qu'on l'a prié de rester dehors."),
      refused: () => say("The site turned the crawler away more often than not. What little came through is below.", "Le site a éconduit le robot plus souvent qu'à son tour. Le peu qui est passé figure ci-dessous."),
      empty: () => say("The crawler went, and came back without a page that can be read here.", "Le robot y est allé, et n'a rapporté aucune page lisible ici."),
      thin: () => say("A thin harvest. Better to know it before than after.", "Maigre récolte. Mieux vaut le savoir avant qu'après."),
      good: () => say("There is something to work with. Say which of them you want, and how many.", "Il y a de quoi faire. Dites-moi lesquelles, et combien."),
      quote: () => say("Your quote. It commits nobody until you sign.", "Votre devis. Il n'engage personne avant votre signature."),
      signed: () => say("Stamped, and on its way to the stacks. Go on reading; I shall bring the cart when it is full.", "Tamponné, et en route vers les magasins. Continuez votre lecture ; j'apporterai le chariot quand il sera plein."),
      waits: () => say("Signed. I shall see to it once you have left the library.", "Signé. Je m'en occuperai quand vous aurez quitté la bibliothèque."),
      torn: () => say("Torn up. I keep no copy.", "Déchiré. Je ne garde pas de copie."),
      cart: (v: number) => many(v, "volume", "volume") + say(" on the cart. Look them over, and tell me when to shelve them.", " sur le chariot. Jetez-y un œil, et dites-moi quand les ranger."),
      shelving: () => say("Very good. They will be on their shelves in a moment.", "Très bien. Ils seront en rayon dans un instant."),
      cancelled: () => say("Stopped. What has arrived is yours; the rest can still be sent for.", "Interrompu. Ce qui est arrivé est à vous ; le reste peut encore être demandé."),
      none: () => say("No slips. My trays have never been so tidy.", "Aucun bulletin. Mes corbeilles n'ont jamais été aussi bien rangées."),
      slips: (v: number) => many(v, "slip", "bulletin"),
      crawls: (newer: string | null) => newer ? say(`A newer crawl is out: ${newer}. What you hold stays, and new editions stand beside it.`, `Un nouveau crawl est paru : ${newer}. Ce que vous avez reste, et les nouvelles éditions s'y ajoutent.`) : say("You are up to date, which seldom lasts.", "Vous êtes à jour, ce qui dure rarement."),
    },
    cataloguer: {
      hello: () => say(one("Everything here has a place. Now and then it is even the right one.", "What shall we put right? I propose; you sign."), one("Tout a sa place ici. Parfois même la bonne.", "Que corrigeons-nous ? Je propose, vous signez.")),
      found: (v: number) => v ? many(v, "volume", "volume") + say(" on the table.", " sur la table.") : say("Nothing fits that. I have looked twice.", "Rien ne correspond. J'ai regardé deux fois."),
      slip: (final: boolean) => final ? say("This is the one slip I cannot undo. Read it slowly.", "C'est le seul bulletin que je ne peux pas annuler. Lisez-le lentement.") : say("Read it, then sign. It can be undone afterwards.", "Lisez, puis signez. On pourra revenir en arrière."),
      done: () => say("Done, and entered in the log.", "C'est fait, et consigné au registre."),
      gone: () => say("Gone, and this time for good.", "Disparus, et cette fois pour de bon."),
      undone: () => say("As it was.", "Comme avant."),
      left: () => say("Then we leave it.", "Alors on n'y touche pas."),
      collections: () => say("A collection has a name, a floor, and a rule that says how it came about.", "Une collection a un nom, un étage, et une règle qui dit d'où elle vient."),
      twins: (v: number) => v ? many(v, "pair", "paire") + say(" of volumes that read much the same. It happens in the best families.", " de volumes presque pareils. Cela arrive dans les meilleures familles.") : say("No two alike, as far as I have looked.", "Pas deux pareils, pour autant que j'aie regardé."),
      bin: () => say("What is withdrawn stays here until you empty the bin.", "Ce qui est retiré reste ici jusqu'à ce que vous vidiez la corbeille."),
      basement: () => say("Adult content and spam, as far as the classifier can tell. None of it is on the shelves, but you may read the list.", "Contenu adulte et pourriel, pour autant que le classificateur le sache. Rien de tout cela n'est sur les rayons, mais vous pouvez lire la liste."),
    },
  };
};
