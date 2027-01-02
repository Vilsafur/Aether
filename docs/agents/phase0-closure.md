# Phase 0 — Clôture du 2 janvier 2027

Le Product Owner a autorisé la clôture du [jalon 1](https://github.com/Vilsafur/Aether/milestone/1). GitHub confirme 17 issues terminées et aucune ouverte. Les cinq PR sont fusionnées. Le [backlog](backlog.md) détaille les branches cibles et les commits. Les issues [#9](https://github.com/Vilsafur/Aether/issues/9) et [#10](https://github.com/Vilsafur/Aether/issues/10) ont été fermées avec preuves après vérification de leur présence dans main.

## Preuves de sortie

Référence `5a2ba502e2b53f0ff30ab4136a6b49eef3c3bc6a` sur main, Node 24.16.0 et npm 11.13.0. Les six commandes de [AGENTS.md](../../AGENTS.md) ont renvoyé zéro. La [CI du push sur main](https://github.com/Vilsafur/Aether/actions/runs/53326613641) a réussi sur ce SHA. Les contrôles locaux comptent 240 tests réussis dans 21 fichiers. La couverture atteint 95,98 % des instructions, 92,35 % des branches, 96,95 % des fonctions et 96,85 % des lignes. Biome conserve deux avertissements et huit informations.

| Mission | Vérification sur main | Preuve dans le dépôt |
|---|---|---|
| 001 | Transport privé réservé aux fixtures, origine et chemins limités, redirections refusées, délais et nonce croissant | [Tests Kraken](../../test/plugins/exchanges/kraken-exchange.test.ts) |
| 002 | Décimales et timestamps normalisés, lignes invalides et dernière bougie provisoire exclues | [Adaptateur](../../src/plugins/exchanges/kraken-exchange.ts) |
| 003 | Isolation des séries, bornes, tri et dédoublonnage sur les deux stores | [Contrat testé](../../test/plugins/store/series.test.ts) et [SQLite](../../test/plugins/store/sqlite.test.ts) |
| 004 | Contrôle des 220, 50 et 21 bougies clôturées, refus des trous, retards et doublons malgré le cache | [Commandes planifiées](../../test/plugins/commands/scheduled-commands.test.ts) |
| 005 | Validation asynchrone de la paire avant analyse ou frais | [Tests CLI](../../test/plugins/commands/command.test.ts) |
| 006 | Montants immuables, contrôle des bornes, devises et échelles | [Money](../../test/core/Money.test.ts) |
| 007 | Quantité en base, prix et frais en cotation, refus des fractions d’atome | [Ordres](../../test/core/Order.test.ts) et [conventions](accounting.md) |
| 008 | Débit et crédit nets préparés avant écriture, aucun solde modifié sur refus | [Portefeuille](../../test/core/Portfolio.test.ts) |
| 009 | Barèmes maker et taker, valeurs invalides et formatage du coefficient | [Frais](../../test/plugins/exchanges/kraken-fees.test.ts) |
| 010 | Rejeu au 1er janvier 2026 à 00 h 30 UTC avec trois fenêtres. Comparaison exacte des décisions JSON sous UTC et America/New_York, motif compris, avec contrôle des lignes futures | [Fixture de rejeu](../../test/plugins/strategies/strategies.test.ts) |
| 011 | Node 24, lecture seule, sans secret de production. Une erreur de couverture simulée dans le bloc shell a produit un statut non nul malgré le succès du build simulé | [Workflow](../../.github/workflows/ci.yml) |
| 012 | Vraie commande bot interrompue en simulation, aucun cycle suivant, premier signal conservé, nettoyage inverse unique malgré une erreur | [Tests de cycle de vie](../../test/core/runApplication.test.ts), [QA](https://github.com/Vilsafur/Aether/pull/48#issuecomment-8311569457) et [Risk](https://github.com/Vilsafur/Aether/pull/48#issuecomment-8311569785) |

Les journaux locaux de clôture se trouvent sous `.git/validation/<SHA>/main-P4fQIs/` dans le dépôt de validation. Ils ne sont pas distribués par Git. La comparaison entre fuseaux a utilisé une copie temporaire de la fixture pour exporter les deux décisions. Aucun accès privé réel.

## Limites résiduelles

L’arrêt reste coopératif. Une stratégie déjà lancée peut émettre ses propres notifications et retarder le nettoyage. Son résultat tardif est écarté. La comptabilité est atomique en mémoire pour une exécution individuelle. La persistance des exécutions, les réservations, la politique de risque et les preuves de performance restent hors de ce jalon. Aucune autorisation de trading réel, de lancement de phase 1 ou de publication de version ne découle de cette clôture.

## Retour d’expérience et propositions pour AGENTS.md

Le Product Owner a validé ces recommandations lors de la transition organisationnelle. Voir les [consignes communes](../../AGENTS.md) et la [procédure de mission](operations.md). Les réglages de protection du dépôt restent soumis à une autorisation distincte.

1. **Quotas Codex.** Le Lead fixe un budget de travail par lot, mutualise les lectures et demande des synthèses limitées aux changements. Réutiliser les contrôles du même arbre sauf changement d’environnement, preuve manquante ou validation finale demandée. Consigner le motif d’une relance. La consommation historique exacte est inconnue.
2. **Reprise.** Après chaque commit, validation et opération distante, enregistrer branche, SHA local et distant, arbre, commande, résultat, liens, autorisations, blocages et prochaine action. Déposer une synthèse expurgée dans la PR ou l’issue autorisée pour survivre à la perte du workspace.
3. **Branches.** Partir d’un main actualisé, affecter un propriétaire par fichier et séquencer les interfaces partagées. Avant un cherry-pick, vérifier l’ascendance et l’équivalence du diff. Après conflit, contrôler les deux fonctionnalités et expliquer tout commit vide. Vérifier la cible d’une PR empilée après fusion de sa base, comme pour #46.
4. **Opérations distantes.** Après chaque écriture, relire la référence, la cible et l’état depuis GitHub. Vérifier séparément la CI de PR et celle du push sur main. Contrôler les issues encore ouvertes après fusion. Un succès local ne prouve pas une publication.
5. **Autorisation de fusion.** Pour #48, GitHub indique le même SHA en tête de PR et en résultat de fusion. Le PO rapporte un push manuel des cinq commits. Ces éléments ne prouvent pas l’activation de la fonction Auto-merge. Réserver au PO la fusion, l’activation automatique et le push direct sur main. Proposer une protection de branche interdisant les pushes directs des agents, une revue humaine obligatoire et la CI requise. Vérifier ces réglages séparément avant toute modification.
6. **Preuves.** Conserver par SHA et par exécution les journaux, versions, codes de sortie, arbre et empreintes SHA-256. Publier après contrôle des secrets un résumé versionné et des artefacts CI avec une durée de conservation décidée par le PO. Préserver les résultats initiaux après correction.
7. **Agents.** Mobiliser uniquement les compétences requises. Confier le code à un auteur, puis demander aux réviseurs QA et Risk indépendants de statuer sur le même SHA et ses impacts directs. Tester les chemins réels en simulation. Le cas #12 a montré qu’une commande factice pouvait masquer une boucle non interruptible.
