# Procédure de mission Codex

Ces étapes appliquent [AGENTS.md](../../AGENTS.md) à tous les profils. Elles ne donnent aucun droit supplémentaire. Le Lead tient le dossier commun. Un agent travaillant seul en est responsable. Un sous-agent fournit son retour au Lead sans écraser le point de reprise partagé.

## Point de reprise

Choisir un identifiant stable de mission composé de lettres, chiffres et tirets. Depuis la racine du dépôt, initialiser une seule fois le dossier privé partagé entre worktrees. Remplacer la valeur d’exemple.

```bash
mission=exemple-123
d="$(git rev-parse --path-format=absolute --git-common-dir)/missions/$mission"
mkdir -p "$d"
test -e "$d/reprise.json" || cp docs/agents/reprise.json "$d/reprise.json"
```

Remplir le [modèle JSON v1](reprise.json) dès le cadrage. Tous les champs sont obligatoires. Utiliser une date UTC ISO 8601, les identifiants Git complets et un statut parmi `en_cours`, `bloque`, `attente_po`, `termine`. Une liste vide signifie aucun élément. Réserver `null` aux champs Git sans objet. Indiquer explicitement une donnée inconnue et sa cause. Ne jamais copier de secrets, de variables d’environnement ni de journaux bruts dans ce fichier.

- Pour une opération interrompue, renseigner `operation` avec le type, le commit concerné, les conflits et le dernier pas confirmé. Le SHA et l’arbre décrivent HEAD uniquement. Décrire séparément les changements locaux et leur emplacement dans `etat`.
- Compléter les tableaux avec les [modèles de validation et de vérification](templates.md). Conserver le motif et la condition de levée de chaque blocage. Une mission terminée précise le prochain décideur ou l’absence de suite.
- Après chaque étape significative, commit, validation et écriture distante, puis avant toute pause, écrire une copie temporaire, vérifier son JSON et la renommer dans le même dossier. Archiver les versions utiles sous un nom horodaté. Ne jamais committer le point vivant dans l’arbre qu’il décrit.
- Le dossier Git local survit à une nouvelle session dans le même dépôt, mais disparaît avec le clone. Avant changement d’environnement, conserver le travail autorisé sur la branche dédiée et une copie expurgée du point dans la PR, l’issue ou un espace durable autorisé. À défaut, fournir le point exportable au PO et signaler ce qui reste uniquement local. Une modification non publiée ne peut pas être reconstituée à partir d’un SHA.

## Reprise

1. Lire AGENTS.md, les instructions du périmètre, le backlog et le ticket ou la PR. Retrouver la mission par identifiant dans le dossier commun ou via sa copie durable. Comparer les dates et les SHA. Si le point manque, reconstruire uniquement les faits vérifiables. Un ancien point ne vaut pas autorisation.
2. Examiner sans modifier le travail local.

```bash
git status --branch
git worktree list
git rev-parse HEAD 'HEAD^{tree}'
git diff --stat
git diff --cached --stat
git ls-files -u
```

3. Vérifier branche, worktree, modifications, opération en cours et fichiers attribués. Si un cherry-pick ou rebase est interrompu, identifier son origine et les conflits avant de poursuivre. Ne pas réinitialiser, masquer, abandonner ou rejouer automatiquement le travail.
4. Actualiser les références autorisées avec `git fetch origin`. Relire la tête distante, la PR, sa base, ses commentaires et la CI. Comparer au point de reprise, en particulier après une écriture dont la réponse a été perdue. Décrire toute divergence et préserver les changements humains.
5. Contrôler les preuves existantes, reporter les écarts et reprendre à la première action restante autorisée. En cas d’ambiguïté qui empêche de poursuivre, enregistrer le blocage et demander au décideur uniquement l’information manquante.

## Git et publication

- Chercher doublons, branches et PR ouvertes ou fermées. Pour une nouvelle mission autorisée, vérifier le dépôt et partir d’un espace propre après fetch. Utiliser `git switch --no-track -c <branche> origin/main`. Ne jamais créer une branche à partir d’une PR en attente. En cas de dépendance, attendre son intégration par le PO, puis actualiser main. Une PR cible exclusivement `main`.
- Avant de reprendre un commit, contrôler `git merge-base --is-ancestor <sha> HEAD` puis, si nécessaire, `git cherry HEAD <source>` et le diff des chemins. Un statut 0 d’ascendance indique que le commit est déjà inclus. Un signe moins indique un patch équivalent. Vérifier aussi les contenus après squash ou résolution manuelle. Écarter les reprises redondantes. Après conflit, tester les comportements des deux côtés et expliquer tout écart.
- Examiner `git diff --cached --check` et le contenu indexé avant commit. Comparer `git diff origin/main...HEAD` au périmètre prévu avant publication. Pousser explicitement vers la branche de mission, sans forcer. Aucun push direct vers main, aucune fusion, activation automatique ou mise en file par un agent. Ne pas toucher aux protections sans autorisation.
- Après **chaque** écriture distante, y compris via API, faire une lecture indépendante et consigner le résultat avant l’action suivante. En cas de réponse ambiguë, relire avant toute nouvelle écriture. Si l’état diverge, suspendre la suite concernée et signaler. Ne pas dupliquer une PR ou un commentaire.

| Écriture | Lecture de contrôle attendue |
|---|---|
| Push de branche | `git ls-remote --heads origin refs/heads/<branche>` donne exactement le SHA publié |
| Création ou modification de PR | `gh pr view <n> --json url,state,headRefName,headRefOid,baseRefName,baseRefOid,autoMergeRequest` confirme les branches, les SHA, l’état et l’absence de fusion automatique. Relire aussi les champs modifiés |
| Issue, commentaire, jalon ou autre objet | Relire l’objet par son identifiant sur GitHub, comparer le contenu ou l’état et conserver le lien |
| Après fusion par le PO | Vérifier la cible, la date de fusion, l’ascendance ou l’équivalence du contenu sur main et les issues réellement fermées |

Vérifier séparément la CI de PR et celle du push sur main. Consigner événement, SHA, URL, statut et conclusion. Un contrôle absent, ignoré ou en attente ne prouve pas un succès.

## Validation et preuves

1. Définir les critères, le budget de travail et les rôles nécessaires. Consigner les tests ciblés et les six contrôles applicables de [AGENTS.md](../../AGENTS.md). Pour une mission documentaire ou de configuration, vérifier les formats, liens et règles, préciser les contrôles non exécutés.
2. Conserver les preuves dans le dossier Git commun sous `validation/<SHA complet>/<exécution unique>/`. Pour un test avant commit, relever l’arbre indexé avec `git write-tree`, vérifier que les entrées testées correspondent à l’index et comparer ensuite à `HEAD^{tree}`. Si le contenu testé est incertain, ne pas l’attribuer au commit.
3. Enregistrer versions pertinentes, commandes, date UTC, code de sortie réel, logs séparés et empreintes SHA-256. Préserver les échecs. Vérifier les empreintes avant réutilisation. Une commande redirigée vers un fichier doit conserver son statut, même si on affiche ensuite le journal.
4. Réutiliser les résultats quand contenu, dépendances, configuration, environnement et entrées pertinents sont identiques et traçables. Documenter l’équivalence, le SHA source et les limites. Un changement de date des données, d’outil ou de fixture peut invalider une preuve. Relancer seulement les contrôles manquants ou touchés. Justifier tout audit ou contrôle complet répété par un impact identifié, une preuve insuffisante ou une demande explicite.
5. Une preuve technique réutilisable ne transfère aucun verdict. Le réviseur indépendant vérifie le SHA complet candidat, la base et les impacts. Si la tête change, renouveler chaque verdict requis sur le nouveau SHA. Si la base évolue, réexaminer les impacts d’intégration avant de conclure. Conserver les avis antérieurs avec leurs références.
6. Conserver localement les journaux, puis joindre une synthèse expurgée à la PR autorisée. Utiliser les artefacts CI disponibles selon les droits et la durée de conservation fixée par le PO. Indiquer toute date d’expiration ou absence d’archive durable. Ne jamais publier les journaux bruts.

## Arrêt et signalement

Si une action échoue, identifier la cause et tenter une alternative autorisée réellement différente lorsqu’elle existe. Si la même cause persiste sans fait nouveau, si une permission manque ou si aucune voie sûre ne reste, arrêter cette partie du travail. Ne pas répéter la même commande ni relancer un audit général. Sauvegarder l’état et transmettre le [signalement](templates.md) au Lead ou au PO. Continuer seulement les tâches indépendantes autorisées. Reprendre après vérification de la condition de déblocage.
