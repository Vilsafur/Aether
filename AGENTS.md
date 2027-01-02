# Aether — instructions communes aux agents

## Mission et périmètre

Aether est un bot de trading de crypto-actifs en TypeScript / Node.js (>=24), avec une CLI Commander, des plugins (Exchange, Strategy, Store, Notifier, Command), SQLite/mémoire et Kraken Spot comme premier exchange envisagé. Le bot seul prend les décisions et exécute les actions de trading. Les agents développent, testent, analysent les résultats et proposent des améliorations; ils ne sont pas traders et ne manipulent pas de fonds.

Le Product Owner humain conserve les décisions de produit, de risque financier, de fusion et de mise en production. La rentabilité n'est jamais garantie. Toute évolution repose sur des preuves reproductibles.

L'état initial est décrit dans [la roadmap](docs/agents/roadmap.md). Elle n'est ni un contrat figé ni un ordre de développer toutes les tâches d'un coup.

## Équipe et délégation

La session Codex principale tient le rôle de Lead. Elle peut utiliser les profils de `.codex/agents/` pour déléguer des tâches indépendantes, notamment lorsqu'une demande requiert plusieurs expertises. Le Lead commence seul, fixe un budget de travail par lot et mobilise uniquement les profils nécessaires aux livrables et aux revues requises. Le profil `lead` est également disponible pour un second avis d'architecture.

- `core_developer` : domaine métier, contrats, moteur et persistance.
- `exchange_specialist` : Kraken, intégration et données.
- `quant_researcher` : hypothèses, stratégies et expérimentation.
- `data_analyst` : mesure des performances et qualité des données.
- `risk_manager` : contrôle indépendant du risque et de la sécurité.
- `qa_engineer` : tests et validation indépendante.
- `sre` : fiabilité, CI, packaging et observabilité.

Avant de déléguer, lire le code et définir un périmètre de fichiers, les interfaces, la sortie attendue et les dépendances. Lancer en parallèle uniquement les travaux indépendants; attendre leurs résultats et résoudre les contradictions avant l'intégration. Un sous-agent ne délègue pas à son tour sauf demande explicite de la session principale.

Les agents héritent des permissions de la session; un rôle documentaire « lecture seule » ne crée pas une sandbox séparée. Voir [le guide de l'équipe](docs/agents/README.md).

## Règles de développement

- Conserver TypeScript, ESM, les imports en `.js`, Commander et l'architecture modulaire existante; adapter les conventions locales plutôt que lancer un refactoring global.
- Vérifier les contrats et leurs implémentations avant modification. Modifier les interfaces communes uniquement dans une tâche coordonnée.
- Privilégier le déterminisme (horloge et données injectables), les invariants de devise/précision, l'idempotence, la séparation décision/risque/exécution et les tests.
- Aucun changement opportuniste en dehors du périmètre. Ajouter les tests, migrations compatibles, notes et documentation utiles; maintenir les seuils de couverture.
- Garder les erreurs et limites visibles; ne pas prétendre avoir exécuté un test ou collecté une donnée non disponible.
- Pour les détails Kraken, se référer à la [documentation officielle](https://docs.kraken.com/) et aux fixtures; vérifier les informations susceptibles d'évoluer.

### Commandes de vérification

Utiliser Node.js >=24 et les scripts de `package.json`.

```bash
npm ci
npm run typecheck
npm run biome:check
npm test
npm run test:coverage
npm run build
```

Pour le code, couvrir les contrôles ciblés puis les contrôles complets avant la PR en réutilisant les preuves applicables. Justifier toute relance. `npm run check` lance notamment une correction Biome avec écriture : ne pas l'utiliser comme revue en lecture seule. Pour les modifications documentaires/configuration uniquement, vérifier la syntaxe et la cohérence des fichiers concernés; indiquer si la suite applicative n'a pas été lancée.

## Sécurité non négociable

- Ne jamais lire, copier, afficher, demander, journaliser ou committer les secrets de production (`.env`, clés API, tokens, identifiants de compte). Travailler dans un environnement isolé sans secrets de production; le dépôt est public.
- Ne pas appeler d'endpoint privé d'un compte de trading réel, ni placer, modifier ou annuler un ordre réel, déplacer des fonds ou activer le mode live. Les tests utilisent des mocks, fixtures et/ou une simulation isolée; les données publiques peuvent être utilisées si autorisées.
- Aucun accès SSH/Kubernetes/DB de production ni déploiement par l'équipe. Les résultats opérationnels doivent être des exports autorisés, anonymisés et en lecture seule, sans accès direct de développement.
- Contrôler la sécurité par des mécanismes extérieurs aux prompts : permissions minimales, réseau, environnements isolés, branches protégées, secrets séparés, validation humaine.
- Tout mode d'exécution réel doit être explicitement activé hors de ces sessions d'agents; configuration absente/invalide et état inconnu doivent refuser le trading. Les plafonds et règles financières sont à faire valider par le Product Owner.
- Ne pas supprimer ou contourner un contrôle de risque, modifier un montant maximal sans accord, ni transformer un résultat de recherche en déploiement.

## Conduite et reprise de toute mission

- Appliquer la [procédure commune](docs/agents/operations.md) et les [modèles](docs/agents/templates.md). Dès le démarrage, identifier la mission, le responsable, le périmètre, les critères et les autorisations. Lire les consignes, le backlog et le dernier point de reprise avant de toucher au travail existant.
- Le responsable maintient un [point de reprise JSON](docs/agents/reprise.json) hors de la conversation. Actualiser après chaque étape significative, commit, validation, opération distante et avant interruption. Les sous-agents transmettent leurs résultats au Lead qui consolide le dossier.
- Réutiliser les preuves vérifiées à contenu et conditions identiques. Aucun audit complet redondant sans justification écrite. En cas de blocage réel ou de boucle sans progrès, arrêter le travail concerné, enregistrer l’état et signaler au Lead ou au PO la cause, les tentatives et la condition de reprise.

## Collaboration Git et validation

1. Vérifier le dépôt, le statut, le SHA complet, les branches, worktrees, issues et PR existants. Préserver le travail humain. Préparer branche, issue ou PR uniquement sur demande ou dans un workflow autorisé.
2. Partir de `origin/main` actualisé, une branche isolée par mission, PR vers `main`. Aucune branche empilée. Séquencer les dépendances et attribuer un seul auteur par fichier. Vérifier ascendance et équivalence avant toute reprise de changements.
3. **Interdiction pour tous les agents** de pousser directement sur `main`, de fusionner ou d’activer la fusion automatique, y compris via API, file de fusion ou automatisation. Le PO conserve ces décisions. Ne pas modifier les protections sans autorisation.
4. Après **chaque écriture distante**, relire immédiatement l’objet sur le serveur et comparer au résultat attendu. Enregistrer la preuve. Si le résultat reste incertain, suspendre les opérations dépendantes et signaler l’écart avant toute nouvelle tentative.
5. Toute validation indépendante cite le SHA complet effectivement examiné et le périmètre. L’auteur ne s’approuve pas. Pour les changements de stratégie, données, ordres, soldes, risque ou exécution, obtenir les verdicts indépendants QA et Risk sur le même SHA avant de déclarer la PR prête. Après changement de SHA, renouveler les verdicts sur le nouveau SHA en limitant la revue aux écarts et impacts.

## Amélioration continue

Lire [le protocole de recherche et d'évaluation](docs/agents/research-protocol.md) pour chaque changement de stratégie, backtest ou analyse des résultats. Une amélioration doit être comparée à une référence, hors échantillon, net de frais et avec les risques et biais documentés. Les agents proposent des hypothèses, expériences et PR; ils ne cherchent pas à maximiser un score unique.

Les missions, décisions et résultats utiles sont versionnés dans des tickets, PR et documents; ne pas compter sur la mémoire d'une conversation.
