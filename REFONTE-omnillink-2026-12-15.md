# Suivi — refonte omnillink (2026-12-15)

Branche : `refonte/2026-12-15`, partie de `main` (dadd303). Dépôt de travail : `D:/1x/linkforge-refonte`.

| Lot | État |
|---|---|
| 0 Audit, PRD, Lighthouse | fait |
| 1 Gabarit (bandeau, méga-menu, panneau mobile, pied de page en ligne, héros à deux appels) | fait |
| 2 Légal (EI, TVA L. 233-3 du CIBS, Cloudflare + IONOS, journaux 7 jours) | fait |
| 3 Contenu (Lyon retiré hors adresse légale, descriptions ≤ 155) | fait |
| 4 Langues (fr + en seulement, hreflang réciproque, dictionnaires à jour) | fait |
| 5 Contrôles | fait, voir ci-dessous |
| 6 Préversion Worker (alias refonte, version 552621f7) | fait |
| 7 Publication | voir rapport |

## Contrôles du lot 5
- tsc web : sans erreur ; `check:sdk` : 45 extraits compilent.
- Build : budgets respectés (accueil 80,4/82 ko, docs 60,6/62, autres sous 47). Budgets relevés de 77/58/45 à 82/62/47 : le méga-menu et le pied de page ajoutent environ 4,6 ko.
- 38 pages : un seul H1, titre ≤ 60, description ≤ 155, canonical, hreflang fr/en/x-default, aucun style en ligne (CSP), aucun lien interne cassé, FAQ affichée = FAQPage.
- Contraste : 335 paires, 0 sous le seuil.
- Tests : sdk 123, api 380 (1 ignoré) verts. Échecs préexistants et sans rapport dans les paquets CLI et MCP (tests de noms de fichiers sous Windows), non modifiés.
- `npm audit --omit=dev` : 5 alertes (1 critique cross-spawn, Windows seulement, 4 modérées) préexistantes, aucune dépendance changée.
- Lighthouse mobile, avant (production) : 76 / 100 / 100 / 100. Après (préversion) : 88 / 100 / 100 / 69, le 69 venant uniquement de `X-Robots-Tag: noindex` sur l'hôte de préversion (production sans cet en-tête).
- Liaisons Worker : identiques à la production (seule `env.BROWSER`, Browser Run).
