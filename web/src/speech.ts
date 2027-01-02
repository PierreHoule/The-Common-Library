// What the librarian says when no language model is speaking for them. Two languages, one manner: courteous, brief, now and then dry.

import type { Placed } from "./books.ts";
import { GALLERY_ROWS, GROUND_ROWS } from "./plan.ts";

export type Tongue = "en" | "fr";
export interface Quote { site: string; least: number; most: number; index: number; held: number; hundred: { download: number; disk: number; seconds: number } }
const SHELVES: Record<string, string> = { "Science, Math & Technology": "Sciences, mathématiques et techniques", Philosophy: "Philosophie", Literature: "Littérature", Health: "Santé", "Finance & Business": "Finance et affaires", "Education & Jobs": "Études et emploi", "Home & Hobbies": "Maison et loisirs", Religion: "Religion", Politics: "Politique", Software: "Logiciels", "Software Development": "Programmation", Entertainment: "Divertissement", "History & Geography": "Histoire et géographie", "Sports & Fitness": "Sports", "Fashion & Beauty": "Mode et beauté", Transportation: "Transports", "Art & Design": "Art et design", Industrial: "Industrie", "Food & Dining": "Cuisine", "Electronics & Hardware": "Électronique", Games: "Jeux", "Crime & Law": "Droit et justice", "Travel & Tourism": "Voyages", "Social Life": "Vie sociale", "Adult Content": "Sous-sol" };
const EN = ["no", "one", "two", "three", "four", "five", "six"], FR = ["aucun", "un", "deux", "trois", "quatre", "cinq", "six"], TH = ["top", "second", "third", "fourth", "fifth"], E = ["du haut", "deuxième", "troisième", "quatrième", "cinquième"];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1), few = (n: number, fr: boolean) => (fr ? FR : EN)[n] ?? String(n);
const count = (n: number, fr: boolean) => n.toLocaleString(fr ? "fr-CA" : "en"), size = (n: number, fr: boolean) => { const m = n / 1048576; return `${(m < 10 ? Math.max(0.1, m).toFixed(1) : Math.round(m).toString()).replace(".", fr ? "," : ".")} ${fr ? "Mo" : "MB"}`; };
let turn = 0;
/** Not always in the same words. */
const one = (...ways: string[]) => ways[turn++ % ways.length];
const row = (b: Placed) => { const r = b.level ? GALLERY_ROWS : GROUND_ROWS, low = b.centre.y - (Math.abs(Math.cos(b.lean)) * b.h + Math.abs(Math.sin(b.lean)) * b.w) / 2; let y = r.base, k = 0; while (k < r.pitch.length - 1 && low > y + r.pitch[k] - 0.05) y += r.pitch[k++]; return r.pitch.length - 1 - k; };

export const speech = (t: Tongue) => {
  const fr = t === "fr", say = (en: string, f: string) => (fr ? f : en), shelf = (topic: string) => (fr ? SHELVES[topic] ?? topic : topic);
  return {
    shelf,
    hello: () => say(one("Good day. What may I look up?", "Yes? A subject, a title or a question will do."), one("Bonjour. Que puis-je chercher pour vous ?", "Oui ? Un sujet, un titre ou une question suffit.")),
    well: () => say("Wound, oiled and in good order, thank you. And what shall we look up?", "Remonté, huilé, en bon ordre de marche, merci. Que cherchons-nous ?"),
    who: () => say("I am the reference librarian: brass, porcelain, and a good index. Not human, which I am told helps with the filing.", "Je suis au service de référence : du laiton, de la porcelaine et un bon index. Rien d'humain, ce qui, paraît-il, aide au classement."),
    /** What stands in square brackets can be clicked, and is then asked. */
    help: () => say("Give me a subject, and I lay out what we hold. Then “bring me the second one”, “guide me to the first”, “where is it?”, “what is it about?” or “more like the third”. A shelfmark such as S-141 will do as well. I can also pick something for you, work out what pages from a site would cost, or propose another shelf for a book. [“Show me the camera paths”] lets you be flown about, and [“record a path”] keeps a way of your own. For anything that is ordered or withdrawn, see my colleagues behind the arch.",
      "Donnez-moi un sujet, et je vous montre ce que nous avons. Ensuite : « apportez-moi le deuxième », « guidez-moi vers le premier », « où est-il ? », « de quoi parle-t-il ? » ou « d'autres comme le troisième ». Une cote comme S-141 convient aussi. Je peux également choisir pour vous, estimer ce que coûteraient les pages d'un site, ou proposer un autre rayon pour un livre. [« Montrez-moi les trajets de caméra »] vous emmène en vol, et [« enregistrer un trajet »] garde un chemin à vous. Pour commander ou retirer quoi que ce soit, voyez mes collègues derrière l'arche."),
    count: (s: number, c: number, own: number) => say(`${count(s, false)} volumes in the Selected Collection${own ? `, ${count(own, false)} in collections of your own,` : ""} and ${count(c, false)} in the Cabinet of the Ordinary Web. I have dusted all of them.`, `${count(s, true)} volumes dans la collection choisie${own ? `, ${count(own, true)} dans vos propres collections` : ""} et ${count(c, true)} dans le Cabinet du Web ordinaire. Je les ai tous époussetés.`),
    thanks: () => say(one("Not at all.", "You are welcome."), one("Je vous en prie.", "Avec plaisir.")),
    bye: () => say("Good reading.", "Bonne lecture."),
    stop: () => say("As you wish.", "Comme il vous plaira."),
    back: (open: boolean) => (open ? say("I shall see that it goes back.", "Il retournera à sa place.") : say("There is nothing on the lectern.", "Il n'y a rien sur le lutrin.")),
    refuse: () => say("Nothing leaves this library on the strength of a conversation, however pleasant. The cataloguer in the Sorting Hall has slips for that.", "Rien ne quitte cette bibliothèque sur la foi d'une conversation, même agréable. Catalina, dans la salle de tri, a des bulletins pour cela."),
    lost: (why: string) => ({ shelfmark: say("No volume here has that shelfmark.", "Aucun volume ne porte cette cote."), which: say("Which of them? Its number will do.", "Lequel ? Son numéro suffira."), "nothing shown": say("I have laid nothing out yet. What is it about?", "Je n'ai encore rien sorti. De quoi s'agit-il ?"), "not so many": say("There are not that many on the desk.", "Il n'y en a pas autant sur le comptoir."),
      site: say("From which site? I need its address, such as erudit.org.", "De quel site ? Il me faut son adresse, par exemple erudit.org.") })[why] ?? say("I did not follow. Could you put it another way?", "Je n'ai pas saisi. Pourriez-vous le dire autrement ?"),
    // ---- Paths for the camera ----
    paths: (n: number) => (n ? say(`${cap(few(n, false))} ${n > 1 ? "paths" : "path"} for the camera. I see to the lamps, you have only to look. Escape brings you back here.`, `${cap(few(n, true))} trajet${n > 1 ? "s" : ""} de caméra. Je m'occupe des lampes, vous n'avez qu'à regarder. Échap vous ramène ici.`) : say("There is no path for the camera yet. You can record one: walk, or fly the drone, and I keep the way you went.", "Il n'y a pas encore de trajet de caméra. Vous pouvez en enregistrer un : marchez ou pilotez le drone, et je garde le chemin.")),
    flying: (name: string) => say(`“${name}”. Escape brings you back.`, `« ${name} ». Échap vous ramène.`),
    crooked: (name: string, why: string) => say(`“${name}” cannot be played. ${why}`, `« ${name} » ne peut pas être lancé. ${why}`),
    record: () => say("Walk, or fly the drone, and the way you go is kept, with all that you look at. R ends it, and begins another. In the end you give it a name.", "Marchez ou pilotez le drone : le chemin est gardé, avec tout ce que vous regardez. R termine, et recommence. À la fin, vous lui donnez un nom."),
    hour: (h: string) => (fr ? { morning: "le matin", overcast: "par temps couvert", dusk: "au crépuscule", night: "la nuit" }[h] : { morning: "in the morning", overcast: "under clouds", dusk: "at dusk", night: "at night" }[h]) ?? h,
    // ---- What was found ----
    found: (n: number, o: { guess: boolean; more: boolean; like: boolean; random: boolean; topic?: string; matching?: number; basement: number }) => {
      const some = `${few(n, fr)} volume${n > 1 ? "s" : ""}`, down = o.basement ? say(` The Cellar has ${count(o.basement, false)} more, adult content and spam, which I leave there.`, ` La cave en a ${count(o.basement, true)} de plus, contenu adulte et pourriel, que j'y laisse.`) : "";
      if (!n) return (o.more ? say("That was all.", "C'était tout.") : say(one("We hold nothing on that.", "The catalogue has nothing on that, and I do not improvise."), one("Nous n'avons rien là-dessus.", "Le catalogue n'a rien là-dessus, et je n'improvise pas."))) + down;
      if (o.random) return o.topic ? say(`${cap(some)} from ${o.topic}, picked with my shutter closed.`, `${cap(some)} du rayon ${shelf(o.topic)}, pris l'obturateur fermé.`) : say("I closed my shutter and took this one.", "J'ai fermé l'obturateur et pris celui-ci.");
      if (o.like) return say("The nearest to it on our shelves:", "Ce que nous avons de plus proche :");
      if (o.guess) return say("No volume here contains those words. These are the nearest in meaning, and may have nothing to do with it.", "Aucun volume ne contient ces mots. Voici les plus proches par le sens, peut-être sans rapport.") + down;
      if (o.matching !== undefined && o.matching > n) return say(`${count(o.matching, false)} volumes here hold those words. The first ${few(n, false)}:`, `${count(o.matching, true)} volumes contiennent ces mots. Les ${few(n, true)} premiers :`) + down;
      if (o.more) return say(`${cap(few(n, false))} more.`, `${cap(few(n, true))} de plus.`);
      return (n === 1 ? say("One volume answers to that.", "Un volume y répond.") : say(`${cap(some)}, the closest first.`, `${cap(some)}, les plus proches d'abord.`)) + down;
    },
    where: (b: Placed) => { const r = row(b); return say(`${b.level ? "Up in the gallery" : "On this floor"}, under ${b.topic}, ${r ? `on the ${TH[r]} shelf from the top` : "on the top shelf"}.`, `${b.level ? "En haut, dans la galerie" : "À cet étage"}, au rayon ${shelf(b.topic)}, ${r ? `sur la ${E[r]} tablette à partir du haut` : "sur la tablette du haut"}.`); },
    away: (where: "tray" | "lectern" | "lift" | "hand") => ({ hand: say("You are carrying it.", "Vous l'avez en main."), tray: say("It is on my tray.", "Il est sur mon plateau."), lectern: say("It is on the lectern.", "Il est sur le lutrin."), lift: say("It is in the lift, on its way.", "Il est dans le monte-charge, en route.") })[where],
    carted: () => say("It is on the cart in the Sorting Hall, not yet shelved. The lift can bring it.", "Il est sur le chariot, dans la salle de tri, pas encore rangé. Le monte-charge peut l'apporter."),
    binned: () => say("It was withdrawn, and lies in the bin of the Sorting Hall. The lift can still bring it.", "Il a été retiré, et se trouve dans la corbeille de la salle de tri. Le monte-charge peut encore l'apporter."),
    unshelved: () => say("That one is kept in the Cellar, with the adult content and the spam. The lift can bring it.", "Celui-là est à la cave, avec le contenu adulte et le pourriel. Le monte-charge peut l'apporter."),
    // ---- Errands ----
    fetch: (b: Placed) => (b.level ? say("It is up in the gallery. I shall take the platform; allow me a minute.", "Il est dans la galerie. Je prends la plateforme ; accordez-moi une minute.") : say(one("I shall bring it to the lectern.", "At once. You will find it on the lectern."), one("Je l'apporte au lutrin.", "Tout de suite. Vous le trouverez au lutrin."))),
    guide: (b: Placed) => (b.level ? say("Follow the lamps to the stair. I shall be waiting beside it, upstairs.", "Suivez les lampes jusqu'à l'escalier. Je vous attendrai en haut, à côté du livre.") : say("Follow the lamps. I shall be standing beside it.", "Suivez les lampes. Je serai à côté du livre.")),
    here: (mark: string) => say(`${mark} is on the lectern.`, `${mark} est sur le lutrin.`),
    offer: (mark: string) => say(`The librarian is beside you with ${mark}.`, `${mark} vient d'arriver, sur le plateau à côté de vous.`),
    pardon: () => say("Pardon me.", "Pardon."),
    address: () => say("That is an address and not a shelfmark. A slip to the stacks will show whether the crawl has it; one record is downloaded if so.", "C'est une adresse, non une cote. Un bulletin envoyé aux magasins dira si le crawl la contient ; un document sera alors téléchargé."),
    // ---- Reading for them ----
    opening: () => say("I do not summarise without a language model. Here is how it begins:", "Je ne résume pas sans modèle de langue. Voici comment il commence :"),
    empty: () => say("It holds no text that can be read.", "Il ne contient aucun texte lisible."),
    silent: () => say("The language model did not answer. I carry on without it.", "Le modèle de langue n'a pas répondu. Je continue sans lui."),
    composed: () => say("Composed by the language model, which can be mistaken.", "Rédigé par le modèle de langue, qui peut se tromper."),
    // ---- What needs a slip ----
    move: (from: string, to: string) => say(`From ${from} to ${to}. That is for you to decide, on the slip.`, `De ${shelf(from)} à ${shelf(to)}. À vous d'en décider, sur le bulletin.`),
    moved: (to: string) => say(`Noted. It will stand under ${to} in a moment.`, `C'est noté. Il sera au rayon ${shelf(to)} dans un instant.`),
    same: (to: string) => say(`It is under ${to} already.`, `Il est déjà au rayon ${shelf(to)}.`),
    quote: (q: Quote) => {
      const h = q.hundred, held = q.held ? say(` We hold ${count(q.held, false)} pages from it.`, ` Nous en avons ${count(q.held, true)} pages.`) : "";
      if (!q.most) return say(`The index of this crawl has nothing under ${q.site}.`, `L'index de ce crawl n'a rien sous ${q.site}.`) + held;
      const many = q.least ? say(`between ${count(q.least, false)} and ${count(q.most, false)} captures`, `entre ${count(q.least, true)} et ${count(q.most, true)} captures`) : say(`at most ${count(q.most, false)} captures, and perhaps none`, `au plus ${count(q.most, true)} captures, peut-être aucune`);
      return say(`The index has ${many} under ${q.site}.${held} A hundred of its pages would come to about ${size(h.download, false)} of downloads, ${size(h.disk, false)} on disk and ${h.seconds} seconds. To choose them, ${size(q.index, false)} of the index would have to be read first. The registrar does that, and draws up the quote. Nothing is ordered until you sign.`,
        `L'index compte ${many} sous ${q.site}.${held} Une centaine de ces pages représenterait environ ${size(h.download, true)} à télécharger, ${size(h.disk, true)} sur disque et ${h.seconds} secondes. Pour les choisir, il faudrait d'abord lire ${size(q.index, true)} d'index. La salle de tri s'en charge et dresse le devis. Rien n'est commandé avant votre signature.`);
    },
  };
};
export const welcome = (hour: string) => (hour === "morning" || hour === "overcast" ? "Bonjour. Good morning." : "Bonsoir. Good evening.") + " Ask me for a subject, in English or in French. Demandez-moi un sujet, en français ou en anglais.";
