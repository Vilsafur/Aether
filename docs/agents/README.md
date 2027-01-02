# Équipe Aether — fonctionnement

[Audit technique de référence](audit-fb7afe2.md) · [Backlog et avancement de la phase 0](backlog.md)

[Disponibilité des frais Kraken après AET-001](kraken-fees.md)

L'équipe est une configuration versionnée de profils Codex, pas huit processus qui tournent en permanence. Les profils peuvent être lancés indépendamment ou mobilisés par la session principale. La CI vérifie les PR et les pushs vers main sous Node 24. Elle ne lance pas le bot et ne dispose pas d’accès de production.

## Démarrage

1. Récupérer la branche qui contient cette configuration (ou la PR une fois fusionnée), ouvrir le dépôt dans un environnement de développement distinct et sans secrets réels.
2. Dans le terminal du devcontainer ou une session Codex locale récente, lancer `codex` depuis la racine du dépôt. Le projet peut demander une approbation de confiance locale avant de charger `.codex/config.toml`; examiner ce qui est autorisé.
3. Confirmer que les sous-agents sont disponibles. Les profils héritent du modèle/niveau de raisonnement choisi; la configuration limite les sous-agents concurrents à quatre (hors session principale).
4. Demander explicitement une délégation. Exemple pour une première session sans modification :

> Agis comme le Lead d'Aether. Lis AGENTS.md, docs/agents/roadmap.md et les tickets existants. Lance en parallèle core_developer pour Money/Portfolio/Order/Trade, exchange_specialist pour les données Kraken et la simulation, et risk_manager pour les garde-fous. Chacun doit citer les fichiers et proposer des tests. Attends leurs conclusions, consolide une roadmap priorisée et annonce les éventuels désaccords. Ne modifie aucun fichier, ne contacte pas un compte réel et ne crée pas de tickets pour l'instant.

5. Dans Codex CLI, utiliser `/subagents` pour voir les fils de travail si cette commande est disponible dans la version installée. Les clients graphiques récents affichent aussi l'activité des sous-agents.
6. Après revue, demander une première tâche limitée : préciser l'issue, les fichiers autorisés, les tests et les sorties. Demander une revue indépendante après l'implémentation.

Documentation officielle : [Subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents), [Git worktrees](https://learn.chatgpt.com/docs/environments/git-worktrees), [Tâches planifiées](https://learn.chatgpt.com/docs/automations?surface=codex).

Les instructions interdisent les accès sensibles, mais ne constituent pas une barrière d'accès. Configurer le sandbox et les permissions du processus avant usage; ne pas monter le répertoire des secrets, les tokens ou les clés de production.

## Responsabilités

| Profil | Travaux principaux | Livrable |
| --- | --- | --- |
| Lead (session principale, profil `lead` pour un second avis) | Priorités, interfaces, orchestration, arbitrage | Plan, consolidation, PR soumise au PO |
| `core_developer` | `src/core`, contrats et moteur, stockage | Implémentation testée |
| `exchange_specialist` | Adaptateurs, Kraken et formats | Contrat validé, fixtures, tests |
| `quant_researcher` | Stratégies, hypothèses, expériences | Fiche reproductible |
| `data_analyst` | Qualité et résultats | Rapport agrégé et anomalies |
| `risk_manager` | Invariants, scénarios à risque | Verdict indépendant et blocages |
| `qa_engineer` | Tests, backtests, régressions | Rapport de validation |
| `sre` | CI, environnement, supervision | Plan opérationnel et changements isolés |
| Product Owner (humain) | Produit, seuils, PR et production | Décisions et approbations |

Le Lead fixe le périmètre, et cette table ne donne pas de permissions techniques. Les agents ne doivent pas agir directement sur le compte de trading.

## Workflow par tâche

```mermaid
flowchart TD
    A["Issue ou hypothèse"] --> B["Lead : périmètre et critères"]
    B --> C["Recherche / analyse ciblée"]
    B --> D["Évaluation du risque"]
    C --> E["Lead : décision d'expérimenter"]
    D --> E
    E --> F["Implémentation en branche isolée"]
    F --> G["Tests et comparaison à la référence"]
    G --> H["Revue QA indépendante"]
    G --> I["Revue Risk indépendante"]
    H --> J{"Critères satisfaits ?"}
    I --> J
    J -->|Non| E
    J -->|Oui| K["PR et rapport soumis au PO"]
    K --> L["Validation humaine (fusion / déploiement séparés)"]
```

- Une expérience infructueuse est un résultat à conserver, pas une fonctionnalité à forcer.
- Le Lead assigne un agent à chaque périmètre et séquence le travail qui touche un contrat partagé.
- Pour des tâches modifiant des fichiers, utiliser des branches/worktrees réellement séparés (ne pas supposer que le lancement de sous-agents isole automatiquement Git).
- Les reviewers ne doivent pas avoir écrit le changement qu'ils approuvent. Un verdict favorable ne remplace pas l'approbation humaine.
- Si les agents sont autorisés à écrire sur GitHub : création d'issues ou PR, pas de fusion automatique. Les logs et résultats bruts ne doivent pas être publiés dans le dépôt public.

## Cycle d'amélioration continue

Quand la télémétrie et le paper trading seront disponibles, l'ordonnanceur pourra déclencher les missions suivantes. Les cadences restent des propositions, pas des tâches activées.

| Cadence / événement | Agent(s) | Action |
| --- | --- | --- |
| Chaque jour | Data Analyst | Examiner un export autorisé de données, comparer les performances, documenter anomalies et absence de données. |
| Chaque jour | Risk Manager | Examiner écarts d'exposition, limites, erreurs et transactions incohérentes, sans action sur le bot. |
| Chaque semaine | Quant Researcher | Sélectionner des hypothèses testables et préparer les expériences, y compris les résultats négatifs. |
| Chaque semaine | Lead | Réviser le backlog existant, prioriser et soumettre le plan au PO. |
| Par issue validée | Developer / Exchange / SRE | Implémenter une tâche isolée, sans toucher prod. |
| À chaque PR | QA et Risk | Vérifier indépendamment les évolutions, signaler les blocages. |
| Sur incident simulé ou exporté | SRE | Diagnostic et proposition de correction/runbook. |

### Exemple de mission planifiée (lecture seule)

> Analyse les exports de télémétrie Aether autorisés pour la dernière période complète. Mobilise data_analyst et risk_manager en parallèle, sans accès direct à une base ou un compte d'exchange. Sépare paper trading et réel, compare les métriques par version et scénario, indique la complétude des données et référence les issues existantes. Retourne un rapport et des propositions de tickets, sans publication automatique ni modification de stratégie ou de production. Si les données manquent, arrête l'analyse et indique les éléments manquants.

Commencer par des audits ponctuels; passer aux tâches planifiées seulement lorsque les entrées, les sorties et les habilitations sont stables. Sur un client local qui planifie des tâches, l'environnement et le dépôt doivent rester disponibles; vérifier les conditions de fonctionnement du client avant de compter sur un horaire. Une automatisation distante (CI ou service d'orchestration) pourra être conçue séparément.

## Mémoire et supervision

- GitHub Issues : tâches atomiques, critères d'acceptation, dépendances, références.
- Pull requests : changements, revue indépendante et preuve des tests.
- `docs/agents/templates.md` : format des rapports et d'une expérience.
- `docs/agents/research-protocol.md` : méthode de mesure, de validation et de séparation des données.
- Rapports opérationnels : stockage privé, exports agrégés et anonymisés en lecture seule. Seuls les résultats non sensibles autorisés sont versionnés dans ce dépôt public.

Le PO peut consulter ou suspendre chaque mission. Pour les décisions financières non définies, le Lead demande une validation humaine et bloque l'activation réelle.
