# Protocole de recherche et de validation

## Objectif

Mesurer si une modification du bot améliore un comportement défini par rapport à une référence, sans masquer les coûts, le risque ou l'incertitude. Les agents n'exécutent pas de transactions réelles.

## 1. Prédéfinir l'expérience

- Identifier le commit, la stratégie, la paire, les paramètres, la source/version des données, la version du moteur et la période.
- Formuler une hypothèse falsifiable et fixer les métriques/critères d'acceptation avant l'optimisation. Les seuils de risque financier doivent venir du PO.
- Fixer les comparateurs appropriés : version en place, absence de trading, ou benchmark passif si pertinent.
- Enregistrer les essais réussis et échoués. Ne pas sélectionner après coup uniquement les actifs, périodes ou paramètres rentables.

## 2. Données et exécution

- Utiliser des données légitimes publiques, simulées ou des exports autorisés. Documenter source, empreinte/version, couverture, fuseau UTC, trous, doublons et incohérences.
- Isoler les données d'optimisation, validation et test hors échantillon par périodes chronologiques; utiliser des fenêtres walk-forward si pertinent.
- En simulation, ne présenter à la stratégie que les données effectivement disponibles au temps de décision, jamais les bougies futures ou non clôturées. Gérer les latences et le moment d'exécution. Conserver un jeu de test non utilisé pour régler les paramètres.
- Modéliser commissions maker/taker, spread, slippage, liquidité, quantité/précision, tailles minimales, latence, ordres rejetés, exécutions partielles et réservations. Documenter les approximations.
- Utiliser une horloge et des fixtures reproductibles; conserver le même protocole pour référence et candidate. Ne pas supposer qu'un prix historique était forcément exécutable.
- Ne jamais utiliser un compte ou un endpoint privé réel pour valider un backtest.

## 3. Métriques

Calculer et afficher les unités, périodes, tailles d'échantillon et conventions de calcul :

| Axe | Mesures proposées |
| --- | --- |
| Performance | PnL réalisé/non réalisé et net en devise de référence; rendement incluant valorisation du portefeuille; comparatif baseline |
| Risque | Drawdown maximal (sur courbe de valeur), exposition, volatilité; ratio risque/rendement si échantillon adapté |
| Exécution | Nombre d'ordres, exécutions, rejets, annulations, doublons, écarts de réconciliation |
| Coût | Frais, spread/slippage estimé ou observé, turnover |
| Robustesse | Performances par paire/période/régime et sous hypothèses de coûts défavorables |
| Qualité | Données manquantes/périmées, erreurs de récupération, violations des invariants |

Ne pas inventer les métriques absentes, ni confondre rentabilité brute, nette et capital déposé/retiré. Indiquer tout apport ou retrait dans le calcul (sans diffuser de données privées). Un score agrégé seul n'est pas une validation.

## 4. Données nécessaires aux futures analyses

Contrat de télémétrie proposé, à faire valider avec le cœur du bot avant implémentation :

- Métadonnées : `runId`, mode (simulation/paper/live), commit, version stratégie, identifiant de configuration non sensible, paire, exchange, timestamps UTC.
- Décisions : action, raison, confiance, références des données utilisées.
- Risque : intention évaluée, décision/raison, état des limites pertinentes et blocages.
- Ordres / exécutions : identifiants techniques pseudonymisés, état, côté, quantité, prix, frais, horodatage et indicateur de réconciliation.
- Portefeuille : snapshots cohérents, valeurs agrégées et devise de référence, sans identifiant de compte.
- Qualité opérationnelle : erreurs classifiées, délai, fraîcheur et données manquantes.

Les exports réels restent privés et en lecture seule; les comptes, soldes privés, clés, URLs authentifiées et payloads sensibles ne doivent pas être exposés à un agent ni publiés sur GitHub. Pour analyser une performance, privilégier les mesures agrégées ou normalisées et ne transmettre que ce qui est autorisé. Ne pas interroger directement la base de prod.

## 5. Décision

Le Quant Researcher fournit un rapport d'expérience (voir templates); le Data Analyst vérifie les mesures. QA et Risk rendent des verdicts indépendants. Si un critère manque, la PR propose une nouvelle expérience ou une correction plutôt qu'un déploiement. La validation hors échantillon et le paper trading ne prédisent pas les performances futures. Le Product Owner prend les décisions de fusion, de risque et d'activation réelle, séparément.
