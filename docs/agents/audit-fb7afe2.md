# Aether — Audit technique de référence

Audit et roadmap validés par le Product Owner. Le Product Owner a validé le [plan de livraison](backlog.md) et autorisé le premier lot. Cette synthèse actualise les constats de la [roadmap initiale](roadmap.md) sur `main` à la révision `fb7afe2`.

## Verdict

Le bot collecte trois séries, analyse et notifie. Il ne passe pas d’ordres. La priorité est de rendre les signaux reproductibles et les soldes exacts avant de mesurer une performance. Les défauts de données affectent déjà l’analyse. Les défauts comptables invalideraient une simulation financière.

Les agents core_developer, exchange_specialist et risk_manager ont procédé en parallèle par lecture statique du code et des tests. Le Lead a recoupé les contrats, les stores et le chemin de décision. Aucun test applicatif, appel à un compte ou contrôle de permissions réelles. Aucun incident de fuite établi. Les scénarios ci-dessous restent à reproduire avec des fixtures.

## Preuves et conséquences

| Constat sur la révision auditée | Effet possible | Missions |
|---|---|---|
| [Money](../../src/core/Money.ts#L15) ne garantit ni les entiers sûrs ni la compatibilité des échelles. [Order](../../src/core/Order.ts#L8) et [Trade](../../src/core/Trade.ts#L5) laissent des unités ambiguës et le total ignore la quantité. | Calcul net et comparaisons erronés | 006–007 |
| [Portfolio](../../src/core/Portfolio.ts#L16) ignore certains retours immuables, omet débits et frais et crédite une mauvaise quantité à la vente. | Soldes fictifs | 008 |
| [KrakenExchange](../../src/plugins/exchanges/kraken-exchange.ts#L85) affirme que les champs OHLC sont numériques sans conversion. [Trend Following](../../src/plugins/strategies/trend-following.ts#L501) rejette les chaînes. | Bougies rejetées ou comportement dépendant du store | 002 |
| [Store](../../src/contracts/Store.ts) ne sélectionne pas l’exchange en lecture. [Mémoire](../../src/plugins/store/memory-store.ts#L15) ignore aussi intervalle et since. [SQLite](../../src/plugins/store/sqlite-store.ts#L125) filtre seulement paire, intervalle et date. | Écrasement ou mélange de séries | 003 |
| [Collecte](../../src/utils/candles.ts#L21) évaluée après réception, retour normal sur réponse vide. Le [bot](../../src/plugins/commands/bot-command.ts#L45) poursuit. [Horloge](../../src/plugins/strategies/trend-following.ts#L443) propre à chaque fenêtre. | Dernière ligne provisoire acceptée lors d’un changement de période, cache périmé, rejeu divergent | 004, 010 |
| [Frais](../../src/plugins/exchanges/kraken-exchange.ts#L140) multipliés par 100 avant affichage en pourcentage. | 0,1000 devient 10 % au lieu de 0,10 % | 009 |
| [Analyse](../../src/plugins/commands/analyze-command.ts#L49) et [frais](../../src/plugins/commands/retrieve-fees-command.ts#L44) testent une promesse sans await. | Paire non prise en charge acceptée | 005 |
| [Client Kraken](../../src/utils/kraken-client.ts#L53) avec origine configurable, nonce temporel et identifiants exigés par l’adaptateur même en lecture publique. | Destination privée insuffisamment contrôlée et collisions de nonce | 001 |
| [Démarrage](../../src/main.ts#L48) et [arrêt](../../src/core/PluginManager.ts#L50) sensibles aux exceptions. Tests dédiés absents pour Portfolio, Trade, Kraken et Trend Following. Aucune CI applicative identifiée. | Ressources non libérées et régressions silencieuses | 011–012 |

Sources Kraken consultées pour l’audit : [OHLC](https://docs.kraken.com/api-reference/market-data/get-ohlc-data), [Trade Volume](https://docs.kraken.com/api-reference/account-data/get-trade-volume) et [authentification](https://docs.kraken.com/exchange/guides/rest/authentication).

## Suite validée

Séparer signal, intention, risque, réservation, exécution simulée et journal. Tester partiels, reprise et refus sur état inconnu avant toute mesure. Suivre le [protocole de recherche](research-protocol.md) pour les comparaisons nettes de coûts, puis confronter le paper trading au rejeu. Aucune rentabilité établie.

Le PO conserve le choix des paires, du capital, des plafonds de position, d’exposition, de perte et de drawdown, des conditions d’arrêt et de reprise et des critères de passage. La phase 4 éventuelle reste hors des 33 missions. Elle exigerait une décision distincte, des tests isolés de réconciliation, des permissions minimales sans retrait et des revues QA et Risk. Aucun accès réel ni déploiement autorisé.
