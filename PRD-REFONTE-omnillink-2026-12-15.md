# PRD — Refonte d'Omnillink (omnillink.kayzen-lyon.com), 15 décembre 2026

## Constat (lot 0)
- Dépôt `kayzen-lyon/linkforge`, branche de production `main` (dadd303, 2 décembre). Site Vite multi-pages (français + anglais), servi par le Worker Cloudflare `omnillink` (assets intégrés dans le code du Worker par `embed-playground.mjs`). En ligne : 200, `Server: cloudflare`. Version Worker active : 8db8de9e (8 décembre). Liaison unique : `BROWSER` (Browser Run), vérifiée par `wrangler versions view`.
- Le site porte déjà le système de design de www (tokens, Outfit, boutons pilule, thème clair par défaut, progression, accessibilité, sélecteur de langue à drapeau). L'écart est dans l'enveloppe : bandeau « Open source, MIT » avec bouton de fermeture, pas de méga-menu, pas de bouton d'appel dans l'en-tête, pied de page en colonnes avec carte « Conçu par KAYZEN », héros sans « Réserver un échange de 30 min ».
- Mentions légales fausses : hébergeur déclaré « Vercel Inc. » (le site est servi par Cloudflare), TVA « art. 293 B du CGI », durée de conservation des journaux laissée en `[durée à préciser par l'éditeur]`.
- Contenu : « agence web et IA à Lyon » (pied de page), `humans.txt` « Location: Lyon, France », mention de Vercel comme mode de déploiement documenté dans l'accueil (légitime : c'est une option d'auto-hébergement).
- Lighthouse mobile de la production (Edge headless) : performance 76, accessibilité 100, bonnes pratiques 100, SEO 100 (LCP 4,4 s, TBT 110 ms, CLS 0). Rapport : `lighthouse-prod-avant.json`.

## Cible
Même enveloppe que www.kayzen-lyon.com, contenu produit conservé, mentions exactes, aucune régression d'accessibilité ni de bonnes pratiques.

## Lots
0. Audit (ce document, `REFONTE-omnillink-2026-12-15.md`, Lighthouse).
1. Gabarit : bandeau de l'offre de www, en-tête avec méga-menu (Omnillink, Développeurs, Applications KAYZEN, Avec KAYZEN) et bouton « Essayer la démo », panneau mobile à cartes, pied de page en ligne de www (contact sur une ligne, six applications phares, trois colonnes, barre légale), héros à deux CTA.
2. Légal : bloc de faits de www (EI, SIREN/SIRET, APE 62.01Z, TVA L. 233-3 du CIBS, Cloudflare hébergeur, IONOS pour le domaine), durée de conservation des journaux renseignée.
3. Contenu : « Lyon » retiré hors adresses légales, accroche du pied de page réécrite, données du `humans.txt` corrigées, textes des deux langues mis à jour ensemble.
4. Langues : français et anglais, les seules existantes. `hreflang` réciproques déjà en place, conservés.
5. Contrôles : types, build avec budget de poids, balises, sitemap/robots, Lighthouse, `npm audit`, liens.
6. Préversion : `wrangler versions upload --preview-alias refonte` ; si les URL de préversion sont désactivées (réglage non modifié), test local avec `wrangler dev` et comparaison des liaisons.
7. Publication si 5 et 6 sont verts.

## Décisions prises (accord permanent de Tarek, aucune question posée)
- **Pas de réécriture du site** : la feuille de style et les composants existent déjà et reprennent www. Je modifie `chrome.ts`, `style.css`, `shared.ts`, les dictionnaires et les mentions, au lieu de compiler la feuille de www (Tailwind 3) à côté de celle du site (Tailwind 4).
- **Héros** : « Essayer la démo » reste premier (appel principal du produit), « Réserver un échange de 30 min » (www/rendez-vous) devient le second. Le lien « Voir le code sur GitHub » quitte le héros ; il reste dans la section d'auto-hébergement, le pied de page et le bandeau de fin.
- **Bandeau** : l'offre en cours de www (−30 %, « Devis gratuit, réponse sous 24 h — paiement en trois étapes », « Obtenir mon devis »). Plus de bouton de fermeture (www n'en a pas). Il disparaît tout seul après le 31/12/2026 (script de démarrage, avant le premier affichage). La clé de stockage `omnillink-banner` disparaît.
- **Méga-menu** : quatre colonnes, aperçu à droite ; vignettes des applications du groupe reprises du portage de Flux (`public/apps/`) ; vignettes d'Omnillink = captures déjà présentes (`public/samples/`).
- **Recherche (Ctrl K)** : conservée, réduite à une icône dans l'en-tête (fonction du produit, absente de www). Le raccourci clavier reste.
- **Carte de contact QR** de www : non reprise (le contact est dans le pied de page). À reprendre dans une vague dédiée si Tarek la veut.
- **Logo** : inchangé.
- **Langues** : fr + en uniquement, aucune nouvelle langue.
- **Journaux techniques** : décision sur la durée affichée, voir les mentions (pas de durée inventée : on cite ce que fait Cloudflare).
- **Nom de Tarek** : uniquement dans les mentions légales (page `legal`), plus dans le pied de page ni dans `humans.txt`.
- **Vercel** : reste cité dans les guides comme une option de déploiement pour qui auto-héberge (c'est vrai du dépôt), jamais comme hébergeur du site.
