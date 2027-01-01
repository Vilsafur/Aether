# Aether — Plan de livraison validé par le Product Owner

Le [rapport validé](audit-fb7afe2.md) motive les 33 [issues GitHub](https://github.com/Vilsafur/Aether/issues). Chaque ligne renvoie au ticket de référence, avec ses critères testables. Rechercher l’identifiant et le périmètre parmi les tickets ouverts et fermés avant toute création. Les anciennes cases de TODO.md ne constituent pas une file de travail supplémentaire.

## Décision du Product Owner

Le PO a validé le plan initial puis la stabilisation. Le Lead peut enchaîner les missions de phase 0, organiser les revues et ouvrir les PR. Le PO conserve les arbitrages structurels, les décisions financières, les fusions et la clôture de phase. Le passage à la phase 1 exige une autorisation distincte.

## Référence vérifiée après fusion

La [PR #44](https://github.com/Vilsafur/Aether/pull/44) a été fusionnée manuellement dans `main` à la révision `8f5bb1f`. Les brouillons #35 à #38 ont été fermés sans fusion séparée. Les issues du lot 1 (#1, #5, #6, #11) et de stabilisation sont fermées. La [CI du push sur main](https://github.com/Vilsafur/Aether/actions/runs/53193752015) confirme 140 tests réussis, avec 92,90 % des instructions, 87,78 % des branches, 95,13 % des fonctions et 93,13 % des lignes couvertes.

| Stabilisation | Issue fermée | Résultat |
|---|---|---|
| AET-034 | [#39](https://github.com/Vilsafur/Aether/issues/39) | Cohérence BTC/EUR dans FakeExchange |
| AET-035 | [#40](https://github.com/Vilsafur/Aether/issues/40) | Vérification Biome rétablie |
| AET-036 | [#41](https://github.com/Vilsafur/Aether/issues/41) | [Exposition npm et remédiation](npm-stabilisation.md) |
| AET-037 | [#42](https://github.com/Vilsafur/Aether/issues/42) | Tests déterministes, seuils inchangés |
| AET-038 | [#43](https://github.com/Vilsafur/Aether/issues/43) | Intégration du lot 1 et [restriction des frais privés](kraken-fees.md) |

## Travaux de phase 0 après la PR #44

| Lot | Missions | Dépendances d’intégration |
|---|---|---|
| 2 | 002 et 003 | Deux chantiers indépendants, normalisation et stockage |
| 3 | 009 et 010 | Séquencer les modifications Kraken après 002 et l’horloge après 003 |
| 4 | 004 et 007 | Valider les trois fenêtres à date commune et les unités des transactions après stabilisation des frais |
| 5 | 008 et 012 | Intégrer la comptabilité après 007 et l’arrêt de la boucle après 004 |

Les composants indépendants peuvent être préparés en parallèle sur des branches isolées. Les contrats et les dépendances sont vérifiés sur la branche d’intégration. Les statuts courants sont dans le [jalon GitHub](https://github.com/Vilsafur/Aether/milestone/1). Les avis QA et Risk portent sur les révisions examinées.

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
