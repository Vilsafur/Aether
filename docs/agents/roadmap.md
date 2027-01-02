# Aether — roadmap initiale (archive)

## État au 2 janvier 2027

Le [jalon de phase 0](https://github.com/Vilsafur/Aether/milestone/1) est fermé. Les PR #44 à #48 ont livré les douze missions et les cinq travaux de stabilisation. Voir le [backlog de référence](backlog.md), le [bilan sur main](phase0-closure.md) et la [version v0.1.0 publiée](https://github.com/Vilsafur/Aether/releases/tag/v0.1.0).

Le PO a autorisé uniquement le lot 1 de phase 1 (AET-013 et AET-014). La mission transverse [AET-039](https://github.com/Vilsafur/Aether/issues/53), P0 du [jalon de phase 2](https://github.com/Vilsafur/Aether/milestone/3), est planifiée sans démarrage. Elle appliquera le cadre de versionnement AET-021 au dataset historique Kraken. Sa qualification indépendante conditionnera l’utilisation de cet export en backtesting. Voir le [relevé du PO](kraken-historical-dataset.md) et les dépendances dans le backlog. La phase 2 reste soumise à une autorisation distincte.

## Périmètre historique

Le texte qui suit archive les propositions formulées à la révision `47c7b21af78f653867d5d22269cc13cec3386e41`. Pour les priorités et les critères actuels, consulter le backlog.

## État de départ

- TypeScript, Node.js >=24, Commander, plugins, SQLite/mémoire, Vitest et Biome.
- Exchange Kraken lecture des marchés/frais, Fake Exchange, stratégie Trend Following sur 1D/4H/1H.
- Le bot collecte les bougies clôturées, appelle la stratégie et notifie une décision; pas de cycle d'exécution des ordres.
- Les types Money, Portfolio, Order et Trade existent; ils ne constituent pas encore une comptabilité ou un moteur d'ordre complet.
- SQLite stocke les bougies; les décisions/ordres/exécutions et performances ne disposent pas encore de persistance dédiée.
- Pas de workflow CI applicatif ni de backtesting/paper trading complet identifiés à cette révision. `TODO.md` est à remettre en cohérence avec le code.

## Phase 0 — fiabiliser les fondations (avant toute exécution)

| Mission proposée | Responsable | Acceptation |
| --- | --- | --- |
| Invariants monétaires et de portefeuille | core_developer | Tests prouvant débit/crédit, frais, précision, réservations et rejet des incohérences, y compris échecs atomiques. |
| Contrats de données et normalisation Kraken | exchange_specialist | Fixtures API, conversions numériques strictes, séparation par exchange/paire/intervalle, bougies temporellement cohérentes. |
| Horloge et observabilité de la décision | core_developer | Une décision reproductible à partir d'une version, d'une date et des données disponibles à cette date; erreur/fraîcheur gérées. |
| Spécification de gestion du risque | risk_manager | Politique proposée, paramètres à valider par le PO, liste de scénarios testables et comportement fail-closed. |
| Contrôles de base | sre + qa_engineer | CI sans secrets, contrôles typecheck/Biome/tests et couverture; pas d'accès à un compte réel. |

Constats à reproduire en priorité :

- `src/core/Money.ts` : `add` et `subtract` renvoient de nouvelles instances. `Portfolio.ts` ignore certaines valeurs de retour; l'application des transactions ne débite pas le solde de la devise dépensée.
- `src/plugins/store/memory-store.ts` : la clé des bougies ne distingue pas exchange et intervalle; le `since` n'est pas appliqué. SQLite mémorise l'exchange, mais la lecture ne le filtre pas.
- `src/plugins/exchanges/kraken-exchange.ts` : les OHLC reçues sont castées en nombres sans conversion explicite, alors que le [format officiel Kraken](https://docs.kraken.com/exchange/guides/general/historical-data) encode plusieurs valeurs en chaînes.
- `src/plugins/strategies/trend-following.ts` : utilisation directe du temps courant; vérifier également les tests de stratégie, la complétude des fenêtres et l'absence de fuite temporelle.
- `src/plugins/commands/analyze-command.ts` : vérifier l'attente de `isPairSupported` (méthode asynchrone); vérifier les erreurs et le cycle de vie des plugins.
- Ces constats sont des candidats à reproduire, pas des correctifs déjà validés.

## Phase 1 — simulation et preuves

1. Spécifier états des ordres et transactions (y compris les exécutions partielles, erreurs, annulations et réconciliation). Définir les interfaces et le modèle d'identifiants.
2. Implémenter un moteur d'exécution simulé et un contrôle de risque déterministe, en séparant signal, intention, validation et exécution. Le mode par défaut reste sans ordre réel.
3. Persister les décisions, intentions, ordres, exécutions et instantanés de portefeuille avec version et horodatage.
4. Implémenter un backtesting reproductible et indépendant du temps réel; utiliser les contrôles décrits dans le protocole de recherche.
5. Évaluer Trend Following contre les références retenues; valider en paper trading avant de discuter d'un passage au réel.
6. Produire des exports de télémétrie anonymisés et des rapports de performance. Instrumenter alertes et scénarios d'incident.

## Phase 2 — préparation de l'exécution réelle (soumise à décision humaine)

- Concevoir l'intégration Kraken Spot : spécifications des endpoints, authentification, limites de débit, idempotence/réconciliation, gestion des états d'ordre et fixtures. Écrire et valider ce code sans appeler un compte réel.
- Examiner en simulation les redémarrages, indisponibilités, coupures réseau, ordre incertain, soldes divergents, limites et arrêt d'urgence.
- Documenter configuration de production séparée, permissions minimales, protection des secrets et rollback. Aucun accès de retrait pour une clé de trading.
- Les seuils de risque, la stratégie, les résultats du paper trading, l'environnement, le périmètre autorisé et le protocole d'activation doivent être expressément validés par le PO.

Aucune phase ne garantit une rentabilité. La réussite d'un backtest ou d'une PR ne suffit pas pour autoriser le trading réel.
