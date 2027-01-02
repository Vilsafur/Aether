# Modèles de livrables

Utiliser ces formats dans le rapport de session, une issue ou une PR selon les permissions obtenues. Ne jamais copier d'informations sensibles dans GitHub; Aether est public.

## Mission / issue

- **Objectif et contexte :**
- **Référence, branche, SHA complet de départ et chemin du point de reprise :**
- **Responsable, budget du lot et réviseurs nécessaires :**
- **Fichiers ou périmètre :**
- **Dépendances et non-objectifs :**
- **Critères d'acceptation mesurables :**
- **Tests à réaliser :**
- **Impact / risques :**
- **Validation PO nécessaire :**

## Retour de mission d'un agent

- **Branche, SHA complet, état Git et point de reprise :**
- **Statut :** terminé / partiel / bloqué
- **Constats et références de code :**
- **Fichiers modifiés :** ou aucun
- **Vérifications :** commandes, preuves produites ou réutilisées, motif des relances et contrôles omis
- **Hypothèses et limites :**
- **Risques / blocages :**
- **Prochaine action recommandée :**

## Fiche d'expérience quantitative

- **Identifiant, date et hypothèse préenregistrée :**
- **Version référence / candidate et paramètres :**
- **Sources, périodes et qualité des données :**
- **Calibration / validation / test hors échantillon :**
- **Simulation d'exécution et coûts :**
- **Critères d'acceptation préétablis :**
- **Résultats :** métriques, taille d'échantillon, valeurs nettes, comparaison, tests de robustesse
- **Limites / biais / expériences négatives :**
- **Conclusion :** rejeter / approfondir / soumettre à validation
- **Verdicts QA et Risk :**

## Rapport périodique d'analyse

- **Période, mode, version, périmètre :**
- **Données complètes / manquantes :**
- **Performance nette et référence :**
- **Exposition et drawdown :**
- **Anomalies de données, exécution et réconciliation :**
- **Hypothèses à investiguer (pas de causalité supposée) :**
- **Tickets existants / propositions dédupliquées :**
- **Points à faire décider par le PO :**

## Revue de PR (indépendante)

- **Verdict :** APPROUVABLE / À CORRIGER / BLOQUANT
- **Réviseur, indépendance vis-à-vis de l’auteur, périmètre, SHA complets de tête et de base :**
- **Anomalies par gravité et fichier/ligne :**
- **Invariants et scénarios vérifiés :**
- **Tests / résultats / limites :**
- **Conditions avant nouvelle revue :**
- **Autorisation :** ce verdict technique n'est ni une fusion ni une approbation de mise en production.

## Résumé de pull request

- **Issue, objectif et point de reprise durable :**
- **Branche, SHA complet publié et base main vérifiée :**
- **Écritures distantes vérifiées, CI et liens :**
- **Changements / non-objectifs :**
- **Tests et preuves (y compris checks non exécutés) :**
- **Compatibilité / migrations :**
- **Risques / rollback :**
- **Comparaison quantitative si pertinente :**
- **Verdicts indépendants requis, SHA complet et liens ou justification si hors périmètre :**
- **Décision humaine attendue :**

## Point de reprise persistant

Copier [reprise.json](reprise.json) selon la [procédure](operations.md). Conserver le même identifiant tout au long de la mission. Les tableaux de travail, preuves et blocages contiennent des descriptions précises et des chemins ou URL vérifiables. Utiliser les objets ci-dessous dans les tableaux correspondants. Remplacer toutes les valeurs d’exemple.

### Entrée de validations

```json
{
  "commande_ou_revue": "commande exacte ou rôle et identité du réviseur indépendant",
  "date_utc": "AAAA-MM-JJTHH:MM:SSZ",
  "sha": "SHA complet du candidat",
  "base_sha": "SHA complet de la base",
  "perimetre": "critères, chemins et environnement",
  "resultat": "code de sortie, verdict ou non exécuté avec motif",
  "origine": "exécution, revue ou réutilisation avec SHA source et justification",
  "preuve": "chemin du manifeste ou URL vérifiée",
  "limites": "écarts, scénarios absents ou expiration"
}
```

### Entrée du tableau ecritures_distantes

```json
{
  "date_utc": "AAAA-MM-JJTHH:MM:SSZ",
  "operation": "action autorisée et identifiant de l’objet",
  "attendu": "SHA, contenu ou état prévu",
  "lecture": "commande de vérification ou requête indépendante",
  "observe": "valeur distante et lien",
  "suite": "confirmé ou bloqué avec motif"
}
```

### Signalement de blocage

- Mission, branche, SHA complet, étape concernée et lien du point de reprise.
- Résultat attendu, résultat observé, tentatives distinctes et preuves expurgées.
- Travail préservé, actions suspendues et activités indépendantes restantes.
- Décision ou information requise, responsable et première action après déblocage.
