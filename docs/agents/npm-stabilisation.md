# AET-036 — Exposition des dépendances npm

## Diagnostic avant mise à jour

Le 1er janvier 2027, sur le verrou du lot 1 (Node 24.16.0, npm 11.13.0), `npm audit --json` signale huit paquets affectés, dont un critique, trois élevés et quatre modérés. Plusieurs avis peuvent concerner un même paquet, et certains paquets héritent d’une alerte. `npm audit --omit=dev --json` ne retient que semver, de gravité modérée. Les résultats peuvent évoluer avec le registre.

L’examen de `npm ls --package-lock-only --all`, des usages de semver, de `src/`, de la configuration Vitest et des scripts CI donne les conclusions suivantes. Il s’agit d’une analyse de portée statique sans exploitation ni accès à une infrastructure réelle.

| Paquets et chemins | Conditions et exposition dans Aether |
| --- | --- |
| better-sqlite3 → prebuild-install → node-abi → semver 7.8.5, également via make-dir pour la couverture | Le [déni de service](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) concerne l’analyse de plages de versions. node-abi calcule et compare des versions pour l’installation, make-dir compare la version Node à une constante. Aucun usage de plages fournies par les flux marché identifié. Risque résiduel à l’installation si les usages changent. |
| vitest → vite 8.1.3 | L’[avis critique](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) concerne un serveur de développement accessible sur le réseau. Les autres avis portent sur le [lancement d’un éditeur](https://github.com/advisories/GHSA-r825-w8mm-5pxw), notamment sous Windows ([arguments](https://github.com/advisories/GHSA-698v-4r3x-3vcv), [chemins](https://github.com/advisories/GHSA-587h-7wmj-h5pm)), le [middleware](https://github.com/advisories/GHSA-9jrq-w75r-8gcw) et le [service de fichiers](https://github.com/advisories/GHSA-rq7h-c2jc-7f22). La CI lance Vitest en mode run sous Node sans serveur publié. La CLI utilise tsx ou Node. Ne pas exposer de serveur de développement ou de ports de test. |
| vitest, @vitest/mocker et @vitest/coverage-v8 4.1.9 | La [lecture de fichiers](https://github.com/advisories/GHSA-82fw-gwwq-j7x9) et l’[injection via les mocks](https://github.com/advisories/GHSA-qxg6-89mg-rqv8) concernent les fonctions de tests avec accès aux interfaces de mocks. Aucun navigateur, UI ou API de test publié dans la configuration. Les PR exécutent néanmoins du code tiers en CI, à isoler sans secrets. Le fournisseur de couverture hérite de l’alerte Vitest. |
| vite → postcss 8.5.16 → nanoid 3.3.15 et source-map-js 1.2.1, également source-map-js via magicast | Les risques portent sur les [cartes de sources CSS](https://github.com/advisories/GHSA-r28c-9q8g-f849) et leur [chargement implicite](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp), les [cartes indexées](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) et les tailles [négatives](https://github.com/advisories/GHSA-28wg-ghj8-5hjv) ou [nulles](https://github.com/advisories/GHSA-2v37-7h3g-55p8) de générateurs. Aucune entrée CLI ou marché transmise à ces API. Les sources de PR et leurs cartes restent une entrée potentiellement non fiable pour les outils de couverture. |

## Décision

Corriger le verrou de dépendances en conservant les plages déclarées et en alignant Vitest et son fournisseur de couverture. Vérifier les deux audits, le graphe npm, l’installation propre, les contrôles du dépôt et le chargement natif de SQLite en mémoire. Aucun changement de seuil, aucune correction forcée. Un retour à l’ancien verrou suivi de `npm ci` réintroduirait les alertes et devrait rester limité aux diagnostics isolés.

## Résultat de la correction

Le verrou retient Vitest et ses modules en 4.1.12, Vite 8.1.7, PostCSS 8.5.23, nanoid 3.3.18, semver 7.8.6 et source-map-js 1.2.2. Le graphe inclut les dépendances de compilation requises par Vite, notamment Rolldown 1.1.8 et ses binaires par plateforme. Les entrées ciblées ont été résolues dans un répertoire temporaire, reprises avec leurs empreintes puis réconciliées par `npm install --package-lock-only --ignore-scripts` avec le manifeste original.

Sur le lot 1 avec ce seul correctif, `npm ci`, `npm ls --all`, les deux audits (zéro alerte), le test SQLite en mémoire, le typage et la compilation réussissent. Les 11 erreurs Biome, les deux échecs FakeExchange sur 90 tests et les seuils de couverture non atteints restent ceux du lot 1 isolé. Le contrôle final combiné relève de la branche d’intégration.
