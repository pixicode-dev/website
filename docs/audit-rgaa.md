# Préparation de l'audit RGAA de pixicode.dev

Dossier de travail pour réaliser l'audit complet dans **Ara**, l'outil d'audit RGAA de la DINUM, puis publier la déclaration d'accessibilité.

Ce fichier est hors de `content/` : Hugo ne le publie pas.

---

## 1. Cadre de l'audit

| | |
|---|---|
| Référentiel | **RGAA 4.1.2**, version en vigueur. Le RGAA 5 (WCAG 2.2) est annoncé pour fin 2026 : si Ara le propose au moment de l'audit, choisir la version en vigueur à cette date. |
| Type d'audit | **Audit complet, 106 critères** : le seul qui permet d'établir la déclaration d'accessibilité. |
| Version auditée | Le site **en ligne**, après déploiement des corrections d'accessibilité en cours. |
| Affichage | **Affichage par défaut.** Ne pas activer le panneau « Paramètres d'accessibilité » pendant l'audit : la conformité s'évalue sans lui. Le panneau est un plus. |
| Limite d'Ara | Pas de test automatique : chaque critère se vérifie à la main. Le pré-contrôle automatique fait ici avec axe-core (section 5) ne remplace pas l'audit. |

## 2. Informations à saisir dans Ara

- **Entité** : PIXICODE (EURL), Technoparc Krysalide, 70 rue Jean Doucet, 16470 Saint-Michel.
- **Site** : https://pixicode.dev
- **Contact accessibilité** : contact@pixicode.dev, 05 45 91 38 57.
- **Technologies** : HTML5, CSS, JavaScript, WAI-ARIA (site statique Hugo, contenus Strapi).
- **Environnement de test** (à confronter à la liste proposée par Ara) :
  - lecteur d'écran NVDA (dernière version) + Firefox, sous Windows ;
  - VoiceOver + Safari, sous iOS.
- **Outils d'aide** :
  - Colour Contrast Analyser (contrastes) ;
  - extensions Web Developer (désactiver les CSS, linéariser) et HeadingsMap (titres) ;
  - validateur HTML du W3C (critère 8.2) ;
  - axe DevTools (contrôles automatiques complémentaires).

## 3. Échantillon de pages

Les pages obligatoires sont incluses quand elles existent : accueil, contact, mentions légales, accessibilité, plan du site. Il n'y a ni page d'aide ni espace connecté sur le site.

Ensuite, une page par gabarit (une seule : chaque critère s'évalue sur l'ensemble de l'échantillon), et **chaque étape** du seul processus du site (le devis en ligne).

**15 pages :**

| # | Page | URL | Pourquoi |
|---|---|---|---|
| 1 | Accueil | `/` | Obligatoire. Carrousels (réalisations, témoignages avec défilement automatique, actualités), bandeau cookies, panneau d'accessibilité. |
| 2 | Contact | `/contact/` | Obligatoire. Formulaire, reCAPTCHA. |
| 3 | Mentions légales | `/legal/` | Obligatoire. Représente aussi le gabarit des pages légales (CGV, confidentialité). |
| 4 | Déclaration d'accessibilité | `/accessibilite/` | Obligatoire. À auditer une fois la page publiée. |
| 5 | Plan du site | `/plan-du-site/` | Obligatoire. Second système de navigation (critère 12.1). |
| 6 | Devis : étape 1 (type de projet) | `/devis-en-ligne/` | Processus : chaque étape compte. |
| 7 | Devis : étape 2 (détails) | `/devis-en-ligne/` après choix d'un type | Choix en boutons bascule, champ « précisez », erreurs. |
| 8 | Devis : étape 3 (coordonnées) | `/devis-en-ligne/` étape 3 | Champs personnels (autocomplete), consentement, erreurs. |
| 9 | Devis : résultat | `/devis-en-ligne/` après envoi | Restitution du résultat, gestion du focus. |
| 10 | Création de site web | `/services/site-internet-eco-concu/` | Gabarit service : tarifs, FAQ en accordéon. |
| 11 | Blog | `/blog/` | Liste, recherche, filtres, pagination en JavaScript. |
| 12 | Un article | à choisir | Gabarit article : en prendre un avec images, listes, tableau et liens dans le texte (contenu saisi dans Strapi). |
| 13 | Portfolio | `/portfolio/` | Filtres (boutons bascule), cartes avec contenu au survol et au focus. |
| 14 | Un projet | à choisir | Gabarit fiche projet. |
| 15 | Collectivités | `/collectivites/` | Gabarit landing, utilisé par 6 pages : tableaux, bloc « L'essentiel », FAQ. |

**Pages écartées, car leurs gabarits et composants sont déjà couverts :**

- *Nos services* (`/services/`) : liste de cartes avec liens, déjà présente sur l'accueil et les landings.
- *À propos* (`/about/`) : son carrousel d'équipe est le même composant que ceux de l'accueil.
- *Politique de confidentialité* (`/politique-confidentialite/`) et *CGV* : même gabarit que les mentions légales.

Une vérification rapide hors échantillon reste utile sur la politique de confidentialité et les CGV. Le PDF téléchargeable doit avoir sa version HTML (critère 13.3, déjà le cas), et le lien doit annoncer la nouvelle fenêtre.

## 4. Pré-audit par thème

État après les corrections apportées au code. « Traité » ne veut pas dire « conforme » : chaque critère reste à vérifier dans Ara. La colonne « À vérifier en priorité » liste ce qui ne peut pas se juger dans le code.

| Thème | Ce qui a été traité | À vérifier en priorité |
|---|---|---|
| **1. Images** | Images décoratives en `alt=""` (fonds, icônes, illustrations redondantes). Alternatives pertinentes pour les images porteuses d'information. SVG décoratifs en `aria-hidden`. | Alternatives des images **saisies dans Strapi** (couvertures, images des articles). Logos des témoignages. Badges du pied de page. |
| **2. Cadres** | Les iframes PDF ont un `title` (affichage de repli seulement). | iframe reCAPTCHA (contenu tiers). |
| **3. Couleurs** | Contrastes corrigés : cartes du blog, tags, dates, gris #888, voiles des cartes projet, estimateur, puces du carrousel, icône burger. Liens dans le texte soulignés. Page courante et filtre actif signalés autrement que par la couleur. | Textes posés sur images (cartes d'actualité), date « Mis à jour le » sur l'image d'en-tête, contenus des articles. |
| **4. Multimédia** | Aucune vidéo ni aucun audio sur le site. | Thème probablement **non applicable** : vérifier qu'aucun article n'en intègre. |
| **5. Tableaux** | — | Tableaux des landings et des articles (générés depuis le Markdown) : cellules d'en-tête `th`, titre éventuel (`caption`). |
| **6. Liens** | Liens de partage nommés. « Lire » et « Voir le projet » complétés par le titre. Mention « nouvelle fenêtre ». | Intitulés des liens **dans les contenus Strapi** (« cliquez ici », URL brutes). |
| **7. Scripts** | Menu burger (`aria-expanded`), accordéon FAQ, pause du carrousel, puces nommées avec `aria-current`, filtres et pagination annoncés, estimateur (focus, alertes), panneau d'accessibilité (boîte de dialogue native). | Restitution avec NVDA de chaque composant. Messages de statut (critère 7.5) : envoi du formulaire, filtres, « calcul en cours ». |
| **8. Éléments obligatoires** | `lang="fr-FR"`. Titres de page. HTML invalide corrigé (`<p>` imbriqués, `<div>` non fermée, `<div>` dans un bouton). Dates en français. | **Validateur W3C** sur chaque page de l'échantillon. Termes anglais dans les contenus. |
| **9. Structuration** | Hiérarchie de titres corrigée (h4/h5 en h2/h3). Régions `header`, `nav`, `main`, `footer`. | Plan des titres (HeadingsMap) de chaque gabarit, articles compris. |
| **10. Présentation** | Focus visible renforcé. Contenus repliés masqués aux technologies d'assistance. Contenu généré en CSS de la page 404 masqué. | Zoom 200 % (10.4). Affichage à 320 px de large (10.11). Espacement du texte **sans le panneau** (10.12). Contenu au survol des cartes projet (10.13). Lecture sans CSS (10.1 à 10.3). |
| **11. Formulaires** | Étiquettes, champs obligatoires signalés, `autocomplete`, erreurs annoncées et focalisées (contact et estimateur). Recherche étiquetée. Panneau : `fieldset`/`legend`. | Messages d'erreur et suggestions (11.10, 11.11), regroupements (11.5, 11.6). |
| **12. Navigation** | Menu et **plan du site** (12.1). Lien d'évitement (12.7). Pas de piège au clavier dans la boîte de dialogue (Échap). | Ordre de tabulation (12.8) dans les carrousels, dont les diapositives hors écran contiennent des liens. |
| **13. Consultation** | Défilement automatique arrêtable (13.8). Nouvelles fenêtres signalées. PDF doublés d'une version HTML (13.3). | Animation « glitch » de la page 404, en boucle infinie (13.8, si la page est auditée). Gestes : les carrousels ont des boutons en plus du glissé (13.10). |

## 5. Pré-contrôle automatique (axe-core)

Le contrôle a utilisé axe-core 4.14, règles WCAG 2.1 niveaux A et AA, sur un build local en affichage par défaut. Il a porté sur 18 pages et états, au-delà de l'échantillon :

- les pages de l'échantillon disponibles en local ;
- Nos services, À propos, CGV, politique de confidentialité et la page 404 ;
- le panneau d'accessibilité ouvert, l'étape 2 de l'estimateur et le menu mobile ouvert.

- **Premier passage** : une seule erreur, « liens indiscernables du texte » (`link-in-text-block`, critère RGAA 10.6), sur 6 pages. Elle est corrigée : les liens dans un paragraphe sont désormais soulignés.
- **Second passage** : **aucune violation détectée**.

Un outil automatique ne détecte qu'une partie des problèmes : environ un tiers à la moitié selon les études. L'audit manuel dans Ara reste indispensable.

Les articles du blog et les fiches projet n'ont pas pu être testés en local, faute de contenus synchronisés. Ils sont à vérifier en ligne.

## 6. Points d'attention connus

- **Contenus tiers** : reCAPTCHA, badge La Fabrique du Net, badges Ecoindex et Green Web Foundation. À déclarer en « contenus non soumis » s'ils posent problème : ils ne sont ni développés ni contrôlés par PixiCode.
- **Contenus Strapi** : alternatives des images, niveaux de titres et intitulés des liens dépendent de la saisie. Prévoir une consigne de rédaction pour les futurs articles.
- **Page 404** : animation infinie. La stopper après quelques secondes si la page entre dans l'échantillon.
- **Bandeau cookies** : légèrement coupé sur la gauche à certaines largeurs d'écran (constat visuel, à vérifier).

## 7. Après l'audit

1. Dans Ara, générer le **rapport d'audit** et la **déclaration d'accessibilité**.
2. Reporter les résultats dans `content/accessibilite/_index.md` (squelette prêt, avec les marqueurs `[À COMPLÉTER]`), puis passer `draft: false`.
3. Dans `config.toml`, décommenter le lien de pied de page « Accessibilité : … conforme » (section `[params.footer.legal]`), avec le libellé correspondant au résultat :
   - **totalement conforme** : 100 % des critères respectés ;
   - **partiellement conforme** : au moins 50 % ;
   - **non conforme** : moins de 50 %, ou pas d'audit.
4. Mettre à jour `[params.accessibility].summary` dans `config.toml` (synthèse émise dans le Schema.org) avec l'état de conformité.
5. Planifier la correction des non-conformités, et refaire l'audit après chaque évolution importante du site.
