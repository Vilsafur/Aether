# Aether — Plan de livraison validé par le Product Owner

Le [rapport validé](audit-fb7afe2.md) motive les 33 [issues GitHub](https://github.com/Vilsafur/Aether/issues). Chaque ligne renvoie au ticket de référence, avec ses critères testables. Rechercher l’identifiant et le périmètre parmi les tickets ouverts et fermés avant toute création. Les anciennes cases de TODO.md ne constituent pas une file de travail supplémentaire.

## Décision du Product Owner

Le PO a validé les quatre jalons, les 33 missions, les cinq lots de phase 0 et la gouvernance. Seul le [lot 1](https://github.com/Vilsafur/Aether/issues?q=label%3Alot-1) est autorisé à démarrer. Les fusions restent soumises à sa décision.

### Lot 1 — Quatre périmètres indépendants

| Mission | Propriétaire et chemins réservés | Preuve à fournir |
|---|---|---|
| 001 | exchange_specialist · src/utils/kraken-client.ts, src/plugins/exchanges/kraken-exchange.ts, src/core/Config.ts et tests associés | Lectures publiques sans identifiants, refus de transport privé hors mocks, tests de destination, concurrence et délais |
| 005 | core_developer A · src/plugins/commands/{analyze,retrieve-fees}-command.ts et tests dédiés aux deux commandes | false ou rejet bloque chaque appel en aval, true conserve le chemin valide |
| 006 | core_developer B · src/core/Money.ts et test/core/Money.test.ts | Bornes, échelles et immuabilité vérifiées sans modifier Portfolio ni Trade |
| 011 | sre · .github/workflows et tests du workflow | Contrôles Node 24 sans secrets, seuils conservés et échec visible |

Après accord, isoler chaque mission dans son worktree. Deux instances distinctes du profil core peuvent travailler en parallèle. Avec une seule, traiter 005 puis 006. Conserver les contrats partagés stables dans ce lot. En cas de changement nécessaire, le Lead séquence les consommateurs avant intégration. QA et Risk examinent les preuves indépendamment.

Intégrer d’abord 011 pour établir la référence, puis 005, 006 et 001 après contrôles individuels et combinés. Documenter les échecs préexistants sans diminuer les seuils. Joindre à chaque PR les résultats de npm ci, typecheck, biome:check, test, test:coverage et build selon les [modèles](templates.md). Aucune fusion automatique.

### Autres travaux parallélisables en phase 0

003 est aussi sans prérequis technique. Le Lead la réserve au lot suivant car la migration de Store touche les appelants et peut croiser les commandes. Après le lot 1, mener 003 et 002 en parallèle. Séquencer 009 après 002 dans le même adaptateur. Après stabilisation des signatures, 010 et 007 peuvent avancer indépendamment. Ensuite 004 et 008 sont disjointes. Terminer par 012 après stabilisation de la boucle.

## Lecture du backlog

P0 bloque la sortie du jalon. P1 appartient au parcours de validation. P2 est une recherche optionnelle. Les priorités de phase 3 sont proposées en P1. Le label planifié indique une mission en attente de lancement. Les rôles sont inscrits dans les tickets sans attribution à des comptes personnels.

Chaque jalon requiert la validation des précédents. Les dépendances directes ci-dessous indiquent les prérequis techniques supplémentaires. Les revues Lead, QA et Risk sont indépendantes de l’auteur, avec un autre intervenant du même profil lorsque nécessaire. Le PO valide la politique 013. Les travaux quantitatifs suivent le [protocole](research-protocol.md).

## [Phase 0 — Fondations fiables](https://github.com/Vilsafur/Aether/milestone/1)

Données reproductibles, soldes corrects et CI sans secrets.

| Mission | Priorité | Responsable | Prérequis |
|---|---|---|---|
| [AET-001 — Isoler les accès publics et privés Kraken](https://github.com/Vilsafur/Aether/issues/1) | P0 | exchange_specialist | — |
| [AET-002 — Normaliser les bougies Kraken](https://github.com/Vilsafur/Aether/issues/2) | P0 | exchange_specialist | AET-001 |
| [AET-003 — Isoler les séries dans les deux stores](https://github.com/Vilsafur/Aether/issues/3) | P0 | core_developer | — |
| [AET-004 — Bloquer les analyses sur données incomplètes](https://github.com/Vilsafur/Aether/issues/4) | P0 | exchange_specialist | AET-002, AET-003, AET-010 |
| [AET-005 — Attendre la validation des paires](https://github.com/Vilsafur/Aether/issues/5) | P0 | core_developer | — |
| [AET-006 — Sécuriser les unités de Money](https://github.com/Vilsafur/Aether/issues/6) | P0 | core_developer | — |
| [AET-007 — Définir les unités des ordres et transactions](https://github.com/Vilsafur/Aether/issues/7) | P0 | core_developer | AET-006, AET-009 |
| [AET-008 — Rendre la comptabilité atomique](https://github.com/Vilsafur/Aether/issues/8) | P0 | core_developer | AET-007 |
| [AET-009 — Corriger les taux maker et taker](https://github.com/Vilsafur/Aether/issues/9) | P0 | exchange_specialist | AET-001, AET-005 |
| [AET-010 — Injecter une horloge commune](https://github.com/Vilsafur/Aether/issues/10) | P0 | core_developer | AET-003, AET-005 |
| [AET-011 — Automatiser les contrôles de qualité](https://github.com/Vilsafur/Aether/issues/11) | P0 | sre | — |
| [AET-012 — Fiabiliser l’arrêt des plugins](https://github.com/Vilsafur/Aether/issues/12) | P1 | core_developer | AET-004 |

## [Phase 1 — Simulation et risque](https://github.com/Vilsafur/Aether/milestone/2)

Simulation contrôlée et reprise sans double effet.

| Mission | Priorité | Responsable | Prérequis |
|---|---|---|---|
| [AET-013 — Spécifier les règles de risque](https://github.com/Vilsafur/Aether/issues/13) | P0 | risk_manager | — |
| [AET-014 — Modéliser le cycle des ordres](https://github.com/Vilsafur/Aether/issues/14) | P0 | core_developer | AET-007 |
| [AET-015 — Réserver les fonds](https://github.com/Vilsafur/Aether/issues/15) | P0 | core_developer | AET-008, AET-014 |
| [AET-016 — Contrôler le risque avant exécution](https://github.com/Vilsafur/Aether/issues/16) | P0 | core_developer | AET-013, AET-015 |
| [AET-017 — Construire l’exécuteur simulé](https://github.com/Vilsafur/Aether/issues/17) | P0 | core_developer | AET-016 |
| [AET-018 — Journaliser les événements métier](https://github.com/Vilsafur/Aether/issues/18) | P0 | core_developer | AET-014, AET-015 |
| [AET-019 — Garantir une reprise idempotente](https://github.com/Vilsafur/Aether/issues/19) | P0 | core_developer | AET-017, AET-018 |
| [AET-020 — Tester les incidents de simulation](https://github.com/Vilsafur/Aether/issues/20) | P0 | qa_engineer | AET-019 |

## [Phase 2 — Backtesting et recherche](https://github.com/Vilsafur/Aether/milestone/3)

Référence nette de coûts et validation hors échantillon. AET-027 facultative.

| Mission | Priorité | Responsable | Prérequis |
|---|---|---|---|
| [AET-021 — Versionner les historiques](https://github.com/Vilsafur/Aether/issues/21) | P1 | data_analyst | AET-004 |
| [AET-022 — Construire le backtest déterministe](https://github.com/Vilsafur/Aether/issues/22) | P1 | core_developer | AET-020, AET-021 |
| [AET-023 — Modéliser les coûts d’exécution](https://github.com/Vilsafur/Aether/issues/23) | P1 | quant_researcher | AET-022 |
| [AET-024 — Produire les métriques de performance](https://github.com/Vilsafur/Aether/issues/24) | P1 | data_analyst | AET-023 |
| [AET-025 — Établir la référence Trend Following](https://github.com/Vilsafur/Aether/issues/25) | P1 | quant_researcher | AET-024 |
| [AET-026 — Valider hors échantillon](https://github.com/Vilsafur/Aether/issues/26) | P1 | quant_researcher | AET-025 |
| [AET-027 — Comparer des hypothèses alternatives](https://github.com/Vilsafur/Aether/issues/27) | P2 | quant_researcher | AET-026 |

## [Phase 3 — Paper trading et observabilité](https://github.com/Vilsafur/Aether/milestone/4)

Rapport de convergence et incidents testés. Décision PO requise.

| Mission | Priorité | Responsable | Prérequis |
|---|---|---|---|
| [AET-028 — Simuler sur flux publics](https://github.com/Vilsafur/Aether/issues/28) | P1 | exchange_specialist | AET-026 |
| [AET-029 — Instrumenter le moteur](https://github.com/Vilsafur/Aether/issues/29) | P1 | sre | AET-020 |
| [AET-030 — Automatiser les rapports de performance](https://github.com/Vilsafur/Aether/issues/30) | P1 | data_analyst | AET-024, AET-028, AET-029 |
| [AET-031 — Tester alertes et arrêt d’urgence](https://github.com/Vilsafur/Aether/issues/31) | P1 | sre | AET-028, AET-029 |
| [AET-032 — Éprouver la résilience du paper trading](https://github.com/Vilsafur/Aether/issues/32) | P1 | qa_engineer | AET-031 |
| [AET-033 — Comparer backtest et paper trading](https://github.com/Vilsafur/Aether/issues/33) | P1 | quant_researcher | AET-030, AET-032 |
