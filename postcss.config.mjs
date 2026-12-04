import autoprefixer from "autoprefixer";
import _purgecss from "@fullhuman/postcss-purgecss";

const purgecss = _purgecss.default || _purgecss;

export default {
  plugins: [
    autoprefixer(),
    ...(process.env.HUGO_ENVIRONMENT === "production"
      ? [
          purgecss({
            content: ["./hugo_stats.json"],
            defaultExtractor: (content) => {
              const els = JSON.parse(content).htmlElements;
              return [
                ...(els.tags || []),
                ...(els.classes || []),
                ...(els.ids || []),
              ];
            },
            // hugo_stats.json ne contient que les tags/classes/ids émis par
            // les templates : ni les classes ajoutées en JS, ni les sélecteurs
            // d'ATTRIBUT (ex. [aria-expanded="true"]) n'y figurent — il faut
            // donc les safelister pour ne pas les purger.
            safelist: {
              standard: [
                /^embla__/, // puces/état des carrousels Embla (ajoutés en JS)
                "show", // Bootstrap collapse (menu mobile ouvert)
                "collapsing",
                "collapsed",
                "active", // filtres portfolio, pagination
                "mobile-active", // overlay des cartes projet au tap (JS)
                "hidden", // cartes projet masquées par les filtres (JS)
                "fade",
                /^variant-/, // variantes de couleur des cartes blog (JS)
                "btn-page", // pagination JS du blog
                "visually-hidden",
                "visually-hidden-focusable",
                "skip-link",
                "contenu", // cible du lien d'évitement (#contenu:focus)
                /^pixi-(label|required)/, // étiquettes du formulaire de contact
                // Estimateur (static/js/estimateur.js) : ses éléments sont créés
                // en JS, absents de hugo_stats.json. Sans ce motif, PurgeCSS
                // retirait ces classes des listes :is() du mode contraste.
                /^est-/,
                // Blocs des landings (L'essentiel, fonds alternés…) : un
                // hugo_stats.json régénéré en local (Hugo 0.161) les perdait.
                /^landing-/,
                "icon-circle--external", // lien « site du client » (portfolio)
              ],
              // greedy : conserve tout sélecteur contenant ce motif, y compris
              // les combinateurs (accordéon FAQ : [aria-expanded="true"]+…).
              greedy: [
                /aria-expanded/, // états ARIA pilotés en JS (accordéon FAQ)
                // Panneau d'accessibilité : ses classes de mode sont posées
                // en JS sur <html> (html.a11y-contrast p…) et ses propres
                // éléments ne figurent pas encore dans hugo_stats.json.
                /a11y-/,
                // Bouton pause du carrousel de témoignages : sa règle
                // `.embla__autoplay[hidden]` (sélecteur d'attribut) serait
                // sinon purgée et le bouton resterait visible une fois masqué.
                /embla__autoplay/,
              ],
            },
          }),
        ]
      : []),
  ],
};
