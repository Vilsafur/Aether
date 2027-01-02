# AET-013 — Politique de risque de la simulation

**Le Product Owner (PO) a approuvé les profils A, B et C et les conventions D08 à D13 exclusivement pour la simulation et la validation.** B sert de référence aux tests d’intégration. Chaque simulation doit désigner son profil explicitement, y compris B. Aucune valeur par défaut, aucune autorisation de trading réel. Cette [mission](https://github.com/Vilsafur/Aether/issues/13) spécifie des comportements et des essais futurs. Elle ne configure aucun moteur.

## Périmètre validé

- D01 à D07. Un portefeuille par simulation, en EUR, capital fictif configurable. Paires initiales BTC/EUR et ETH/EUR définies dans le scénario, sans liste fixe dans le code. Comptant, sans levier ni vente à découvert. Une règle de dimensionnement déterministe et configurable, indépendante de la stratégie, transforme un signal en intention. Une attente ne crée aucun ordre.
- D14 à D19. Tout état ou paramètre nécessaire inconnu entraîne un refus. La réactivation après arrêt d’urgence est explicite et suit la réconciliation. Seuls les ordres au marché simulés sont admis. Le scénario donne les prix et les règles de liquidité, dont les exécutions partielles.
- D20 à D24. Frais simulés configurables et versionnés, sans remise négative. Aucun arrondi implicite. Latence et glissement de prix déterministes et configurables. Toute exécution incertaine impose blocage et réconciliation.
- Le chemin de simulation charge uniquement les données locales du scénario et un exécuteur simulé. Il ne contient aucun transport réel, accès Kraken, secret ou identifiant de compte. Les identifiants internes sont reproductibles et propres à la simulation.

## Conventions approuvées pour la simulation

L’objectif des profils est de rendre observables des frontières différentes avec des scénarios synthétiques. Les paramètres ne sont ni calibrés sur des marchés ni destinés à des fonds réels.

### Horloge, unités et entrées

Le scénario fixe le capital initial en EUR seul, strictement positif, noté `C`. Les quantités initiales d’actifs sont nulles. Aucun flux externe pendant la simulation. Une modification du capital, du profil ou de sa version nécessite une nouvelle simulation. La période va de l’initialisation à la fin de la simulation, sans remise à zéro à minuit ni au redémarrage.

Les instants sont des millisecondes UTC injectées. Un numéro de séquence strictement croissant ordonne les événements simultanés. À l’instant `t`, chaque actif détenu, engagé ou demandé exige un prix de référence `p_i(t) > 0` en EUR par unité de base, fourni par le scénario, avec date de disponibilité `u <= t` et âge `t - u <= âge_max`. Utiliser le dernier prix disponible selon cette séquence. La durée maximale en ms doit être explicite, entière et positive. Une marque future ne peut pas servir de référence. Les fenêtres de décision doivent également satisfaire les contrôles de phase 0.

Appliquer les [unités comptables](accounting.md). Les formules se lisent en EUR et unités entières de base, les calculs utilisent des rapports d’entiers exacts et des montants en atomes. Pour une quantité de `q` atomes de base, un facteur de base `F` et un prix de `p` atomes EUR par unité, le brut vaut `q × p / F` atomes EUR. Frais et glissement s’expriment en points de base entiers (pb), 100 pb valant 1 %. Comparer toute limite de `b` pb par produit croisé avec `C`, sans arrondir le seuil. Conserver les rapports exacts pour la valorisation. Refuser toute écriture monétaire, quantité ou prix d’exécution non représentable exactement, tout dépassement de capacité ou toute échelle incohérente.

### Enveloppe d’un ordre au marché

Une intention porte une quantité cible positive en base, le sens et la paire. Le scénario versionné fixe avant l’ordre des bornes de prix positives `Pmin <= Pmax`, un taux maximal de frais `0 <= rmax < 10 000` pb et une latence entière en ms non négative. Les bornes sont des contraintes de simulation déclarées, jamais déduites d’observations futures. Pour une tranche à échéance, le prix est le prix explicite du scénario à cet instant multiplié par `1 + g/10 000` à l’achat ou `1 - g/10 000` à la vente, avec `0 <= g < 10 000` pb de glissement défavorable. Le prix doit rester dans les bornes. Pour un brut `B`, les frais valent `B × r/10 000` en EUR avec `0 <= r <= rmax`. Réappliquer les contrôles après la latence. Une liquidité insuffisante produit selon le scénario un rejet avant toute exécution, une tranche partielle ou l’annulation confirmée du reliquat.

Pour une quantité restante `Q`, définir le débit maximal d’achat `A(Q) = Q × Pmax × (1 + rmax/10 000)` en EUR et le produit minimal de vente `V(Q) = Q × Pmin × (1 - rmax/10 000)` en EUR. Réserver `A(Q)` à l’achat ou `Q` en base à la vente. Le débit réel d’achat comprend les frais. Le crédit réel de vente les déduit et doit rester strictement positif. Les montants conservés dans le portefeuille et les réservations doivent être représentables exactement.

Après chaque tranche confirmée, diminuer `Q` de la quantité exécutée et recalculer la réservation du reliquat. Vérifier cumul des quantités, des débits et des frais par ordre, y compris les tranches antérieures. Exiger que la quantité cumulée reste dans la cible, que le débit cumulé plus la réservation restante ne dépasse pas le débit initial autorisé et que les frais cumulés respectent le taux maximal sur le brut cumulé. Refuser les doublons sans second effet. Ne libérer le reliquat final qu’après confirmation de la fin de l’ordre. Une incertitude maintient la réservation.

### Calcul des six limites

Pour chaque décision, inclure une seule fois les ordres actifs de la simulation et la proposition candidate. Pour une tranche, remplacer l’ordre courant par son état projeté après tranche. Les soldes comptables incluent les fonds réservés. Les montants disponibles retranchent ces réservations. Les ordres confirmés terminaux ne comptent plus. Un ordre incertain reste actif et bloque les nouvelles autorisations.

| Décision | Grandeur contrôlée | Condition d’admission en NORMAL |
|---|---|---|
| D08 — ordre | À l’entrée, débit maximal d’achat `A(Q)` ou valeur maximale brute de vente `Q × Pmax`. La limite de vente en EUR complète le plafond de débit en base. Conserver le plafond initial sur tout le cumul. | Montant strictement positif et au plus égal au plafond par ordre |
| D09 — actif | `E_i = p_i(t) × (quantité comptable i + somme des Q des achats actifs de i)`. Ne pas déduire les ventes en attente. | Chaque `E_i` au plus égal au plafond par actif |
| D10 — total | `E = somme des E_i` hors EUR. Une position réservée pour vente est déjà dans le solde comptable. | `E` au plus égal au plafond global |
| D11 — concurrence | Nombre d’ordres actifs distincts, y compris ceux réservés, soumis, partiels et incertains. Un ordre partiel compte une fois. | Nombre au plus égal au maximum entier |
| D12 — perte | Perte nette projetée depuis le début de la simulation selon la formule ci-dessous. | Perte strictement inférieure au seuil. L’égalité bloque. |
| D13 — liquidité | `EUR disponibles = EUR comptables - somme des A(Q) des achats actifs`. Aucun produit de vente anticipé. | Disponibles supérieurs ou égaux au plancher |

Pour D12, calculer la valeur courante `W = EUR comptables + somme des (quantités comptables i × p_i(t))`. Les frais déjà payés figurent dans les soldes. Ne pas les déduire à nouveau. Pour chaque ordre restant, retenir seulement son effet défavorable aux prix de référence courants.

- Achat de i, coût défavorable `max(0, A(Q) - Q × p_i(t))`.
- Vente de i, coût défavorable `max(0, Q × p_i(t) - V(Q))`.
- Perte projetée `L = max(0, C - W + somme des coûts défavorables)`.

Cette mesure inclut pertes réalisées et latentes, frais et glissement borné. Elle ne mesure pas la baisse depuis un sommet et ne garantit aucune protection contre un saut de prix. Un candidat qui seul ferait atteindre la limite est refusé. Si la limite est déjà atteinte sans le candidat, déclencher l’arrêt d’urgence. Aucune liquidation automatique, quel que soit le mode. Un dépassement de D09 ou D10 par variation de prix relève des trois modes définis ci-dessous.

## Profils de simulation

Les pourcentages portent sur `C`, D11 est un nombre d’ordres. Chaque scénario référence une politique par identifiant et version immuables. Conserver la définition complète résolue avec la simulation, y compris les unités, seuils et conventions. Au rejeu, vérifier la concordance avec cette définition. Toute divergence critique bloque la reprise.

La personnalisation se fait par configuration versionnée sans modification du moteur. Une variante constitue une nouvelle politique à approuver explicitement avant usage et à employer dans une nouvelle simulation. L’approbation de A, B et C ne s’étend pas à leurs variantes. Exiger six seuils explicites, des pourcentages exprimables en pb entiers, `0 < D08 <= D09 <= D10 <= 100 %`, `D11 >= 1` entier, `0 < D12 < 100 %` et `0 <= D13 < 100 %`. Refuser tout champ absent, invalide ou inconnu, toute version non reconnue ou toute politique sans référence d’approbation. Ne compléter aucune valeur et ne jamais se rabattre sur un autre profil.

| Profil approuvé | D08 | D09 | D10 | D11 | D12 | D13 |
|---|---:|---:|---:|---:|---:|---:|
| A — Séquentiel | 5 % | 10 % | 15 % | 1 | 1 % | 84,5 % |
| B — Concurrence | 10 % | 25 % | 40 % | 2 | 3 % | 58,5 % |
| C — Tension de liquidité | 20 % | 40 % | 70 % | 4 | 10 % | 35 % |

### Justifications et essais attendus

Fixtures indépendantes avec `C = 1 000 EUR`, centimes pour l’EUR et hypothèse de prix constants, sans frais ni glissement sauf mention contraire. Les essais suivants décrivent les résultats attendus, sans exécution à ce stade.

- **A.** Deux achats successifs de 50 EUR atteignent 100 EUR sur le premier actif. Un achat de 50 EUR sur le second atteint 150 EUR au total. Un seul ordre actif isole les transitions et une perte de 10 EUR teste un arrêt précoce. Le plancher de 845 EUR laisse 5 EUR de marge au seuil global, soit la moitié du budget de perte. Avantage, les refus sont faciles à attribuer. Limite, ce profil ne teste pas les ordres actifs concurrents. Essai, refuser le second ordre tant que le premier est partiel, puis l’admettre après confirmation si les autres contrôles passent.
- **B.** Deux ordres de 100 EUR peuvent coexister. Le plafond de 250 EUR par actif impose une troisième tranche de 50 EUR au plus après deux achats complets. Le total de 400 EUR permet de vérifier la limite globale avant deux plafonds individuels de 250 EUR. Le plancher de 585 EUR laisse 15 EUR de marge, soit la moitié du budget de perte de 30 EUR, pour plusieurs tranches avec coûts. Avantage, séparer concurrence et cumul. Limite, le plancher est rarement déterminant. Essai, réserver deux fois 100 EUR sur des ordres distincts, refuser un troisième, puis vérifier que l’annulation d’un reliquat libère exactement sa valeur.
- **C.** Quatre intentions de 200 EUR peuvent solliciter 800 EUR. Deux par actif suffisent à atteindre chacune des limites de 400 EUR. Le plafond global de 700 EUR et le plancher de 350 EUR exercent deux contraintes distinctes. À prix constants, le plancher limite en premier à 650 EUR. Une perte de 100 EUR déclenche l’arrêt et permet de tester une dérive plus grande que dans A ou B. Avantage, solliciter des réservations concurrentes. Limite, D10 peut être masqué sans variation de prix. Essai, après trois engagements de 200 EUR répartis 400/200, admettre 50 EUR supplémentaires sur le second actif, refuser 50,01 EUR. Avec 650 EUR de positions et 350 EUR disponibles, une hausse de valorisation à 701 EUR répartis 390/311 franchit D10 seul.

Pour isoler D13 dans A et B, prévoir des instantanés synthétiques avec pertes réalisées et prix stables. Dans A, partir de 100 EUR sur le premier actif, 49 EUR sur le second et 846 EUR en espèces. Un achat de 1 EUR sur le second atteint D10 et laisse 845 EUR, donc passe. Avec 845,99 EUR au départ, le même achat échoue uniquement sur D13, la perte de 5,01 EUR restant sous 10 EUR. Dans B, partir de 250 EUR et 149 EUR sur les actifs, puis répéter cet essai avec 586 EUR et 585,99 EUR en espèces. Le plancher de 585 EUR est respecté dans le premier cas et franchi d’un centime dans le second, avec une perte de 15,01 EUR sous 30 EUR.

Pour isoler D09, tenter de dépasser de 0,01 EUR le plafond du premier actif seul, sans autre position. Pour D10, répartir entre les deux actifs à 90/60 EUR pour A, 210/190 EUR pour B et 390/310 EUR pour C, puis augmenter la marque du second actif de façon à ajouter 0,01 EUR de valorisation, avec réserves d’espèces suffisantes. Pour D11, soumettre des ordres distincts de 1 EUR sans remplissage jusqu’à la première intention excédentaire, refusée dans A, B et C respectivement au deuxième, troisième et cinquième ordre.

Exemple de B avec frais. Pour une cible de 1 unité, `Pmax = 90 EUR`, référence de 90 EUR et `rmax = 100 pb`, réserver 90,90 EUR. Une tranche de 0,4 à 90 EUR avec 100 pb coûte 36,36 EUR. Il reste 54,54 EUR réservés, soit 909,10 EUR disponibles avant annulation et 963,64 EUR après confirmation d’annulation. Le portefeuille détient 0,4 unité. Avant annulation, `W = 999,64 EUR` et `L = 0,90 EUR`. Après annulation, `L = 0,36 EUR`.

### Cas isolés pour le profil B

Chaque ligne repart d’un état indépendant et réconcilié. Les montants sont en EUR pour `C = 1 000 EUR`. Prix de référence et prix d’exécution identiques, frais, latence et glissement nuls. Les ordres antérieurs nécessaires à la constitution des positions sont soldés, sauf mention contraire. Utiliser des unités permettant les variations au centime. Tous les contrôles autres que celui visé restent satisfaits.

| Limite | État de départ et variation | Verdict attendu |
|---|---|---|
| D08 | 1 000 en espèces. Demander un achat de 99,99 puis, dans deux autres essais, 100 et 100,01. | Accepter les deux premiers, refuser le dernier pour taille. |
| D09 | 249 sur le premier actif, 751 en espèces. Acheter sur ce même actif pour 0,99, 1 ou 1,01. | Exposition de 249,99 ou 250 admise. Refuser 250,01. |
| D10 | 210 et 189 sur les deux actifs, 601 en espèces. Acheter le second pour 0,99, 1 ou 1,01. | Total de 399,99 ou 400 admis. Refuser 400,01. |
| D11 | 1 000 en espèces. Proposer trois ordres de 1 chacun sans exécuter les précédents. | Un puis deux engagements admis. Refuser le troisième sans réservation supplémentaire. |
| D12 | Aucune position ni ordre. Après pertes réalisées, espèces de 970,01, 970 ou 969,99 selon l’essai. | Perte de 29,99 admise. À 30 ou 30,01, passer en HALTED. |
| D13 | Positions de 220 et 175. Espèces de 586,01, 586 ou 585,99 après pertes réalisées. Réserver 1 pour le second actif. | Disponible de 585,01 ou 585 admis. Refuser 584,99. Le total projeté vaut 396 et la perte reste sous 30. |

## Modes de risque de la simulation

Évaluer le mode sur les faits et engagements actuels, avant d’ajouter une candidature, puis à chaque changement de prix, de verrou, d’ordre ou de portefeuille. Réévaluer également juste avant tout envoi et chaque tranche, après latence. Sérialiser cette vérification avec l’état utilisé pour l’effet simulé. Si seule la candidature ferait franchir une limite, refuser sans changer le mode, les engagements ou les soldes. Aucun dépassement projeté par la seule candidature ne donne accès à REDUCE_ONLY. Toute donnée indispensable inconnue interdit l’action. Si elle empêche de prouver l’intégrité de l’état engagé, appliquer HALTED.

| Mode par priorité décroissante | Conditions d’entrée | Nouvelles opérations et ordres actifs | Condition de sortie |
|---|---|---|---|
| HALTED | Verrou déjà actif, arrêt d’urgence, D12 atteinte sur l’état courant, exécution incertaine ou incohérence critique. Inclut divergence du journal, double engagement, perte de l’état durable, violation constatée de D08, D11 ou D13 ou dépassement d’exposition d’origine inexpliquée. | Interdire tout nouvel engagement, envoi ou tranche, même une vente. Invalider les autorisations en attente. Conserver les réservations tant que leur sort reste incertain. | Verrou durable. Réconciliation complète et réactivation explicite journalisée vers NORMAL ou REDUCE_ONLY selon les conditions ci-dessous. |
| REDUCE_ONLY | Aucun motif HALTED. Les seules limites dépassées sont D09 ou D10, ou les deux, par variation prouvée du prix de référence sur des quantités et engagements auparavant conformes. | Interdire tous les achats, y compris les reliquats déjà engagés. Seules les ventes réduisant effectivement l’exposition selon la preuve ci-dessous sont admissibles. | Retour à NORMAL après constat sur l’état effectif que toutes les limites sont respectées. Passer immédiatement à HALTED si un motif prioritaire survient. |
| NORMAL | État connu, cohérent, déverrouillé et conforme. | Achats et ventes sous réserve de tous les contrôles, y compris les projections et les réservations. | REDUCE_ONLY pour le dépassement de prix défini ci-dessus. HALTED pour toute cause prioritaire. |

Une hausse du prix suivie d’une réduction partielle prouvée peut laisser un dépassement résiduel. Maintenir REDUCE_ONLY tant que celui-ci persiste et que la chaîne des faits reste justifiée. Toute transition de mode invalide les autorisations antérieures. Un ordre encore actif ne retrouve jamais automatiquement un droit d’exécution. Réévaluer son reliquat, sans créer de seconde réservation ni répéter un envoi déjà consommé. Les modes contraignent les opérations permises, sans produire de signal de vente.

### Preuve de réduction

À l’admission d’une vente en REDUCE_ONLY, projeter les quantités après exécution avec les mêmes prix de référence que juste avant. Toute tranche positive autorisée doit diminuer strictement l’exposition totale `E`, sans augmenter aucun `E_i` ni créer un nouveau dépassement. Si D09 est dépassée, la vente doit réduire un actif en dépassement. Si D09 et D10 sont dépassées ensemble, prouver simultanément la réduction stricte de cet actif et du total. Les autres actifs en excès ne doivent pas augmenter. Si D10 seule est dépassée, toute vente répondant aux autres conditions et réduisant le total est admissible. Vérifier la disponibilité de la base sans compter deux fois la réservation existante, D08, D11, D12, D13, les frais et tous les autres invariants. Seul un dépassement D09 ou D10 déjà présent et non aggravé est toléré. Le prix d’exécution, glissement inclus, sert aux écritures et au contrôle de perte. Une variation de prix seule ne prouve aucune réduction.

Répéter la preuve sur la quantité exacte avant chaque tranche puis vérifier le résultat confirmé. Pour une vente de quantité `q > 0` de l’actif i, à engagements d’achat inchangés, la diminution attendue vaut `q × p_i(t)`. Aucune réduction ne peut être créditée pour une demande de vente, une réservation ou un reliquat non exécuté. Si la preuve manque, interdire l’effet prévu. Si un fait observé contredit la preuve, bloquer et réconcilier.

### Annulation et faits acquis

Dans tous les modes, permettre la réconciliation et les annulations sûres, sans nouvel engagement. Une demande d’annulation ne libère rien. Seule une confirmation cohérente permet de libérer le reliquat. Conserver les tranches déjà exécutées. En cas d’incertitude, maintenir HALTED et les engagements concernés jusqu’à résolution.

Distinguer une nouvelle exécution d’un fait antérieur confirmé reçu tardivement. Même en HALTED, journaliser et comptabiliser une fois les faits vérifiés, sans autoriser de tranche supplémentaire. Mettre les faits contradictoires en attente de réconciliation sans écriture comptable spéculative. La future persistance impose l’unicité de `(simulation_id, execution_id)` pour tous les ordres d’une simulation. Un rejeu identique est sans effet. Un identifiant réutilisé pour un autre ordre ou un contenu différent est une incohérence critique. Deux simulations isolées peuvent réutiliser le même identifiant d’exécution.

## Matrice de décision et preuves attendues

Déterminer les motifs de HALTED en priorité, même si d’autres contrôles échouent. Un seul refus suffit. Toute décision doit porter son motif et l’état mesuré. Les résultats « autoriser » supposent que tous les autres contrôles ont réussi.

| Situation | Résultat requis |
|---|---|
| Mode inconnu, transport réel disponible sur le chemin, politique non approuvée, version absente ou paramètre manquant | Refuser le démarrage ou l’intention. Aucun appel à l’exécuteur. |
| Arrêt d’urgence actif ou état du verrou illisible, reprise incomplète, divergence mémoire et journal, ordre incertain | Bloquer la simulation, conserver les engagements et réconcilier. |
| Prix absent, périmé ou futur, bougie ouverte, fenêtre invalide, paire non configurée, horloge ou version d’état inconnue | Refuser avec le motif précis. |
| Quantité, prix, frais, liquidité ou latence invalides, remise négative, montant non représentable, solde ou réservation inconnu | Refuser sans mutation comptable. |
| Solde disponible insuffisant, vente sans provision, levier ou double engagement | Refuser. Vérifier le débit avec frais à l’achat et les unités de base à la vente. |
| D08 à D13 non respectés hors dérogation de réduction prouvée | Refuser avec la limite, le calcul et la valeur observée. Appliquer le verrou D12 si nécessaire. |
| État conforme et version inchangée | Autoriser uniquement après réservation et création de l’ordre atomiques. |
| Autorisation absente, périmée, consommée, réutilisée pour une autre intention ou un autre ordre, ou état modifié depuis validation | Aucun envoi. Réévaluer sur l’état courant sans dupliquer la réservation. |
| Exécution simulée dans les bornes, identifiant nouveau et transition permise | Appliquer une fois, contrôler les cumuls et conserver les fonds correspondant au reliquat. |
| Événement déjà appliqué et contenu identique | Aucun second effet. |
| Identifiant réutilisé avec contenu différent, réponse tardive contradictoire ou écriture incertaine | Bloquer et réconcilier sans libérer les fonds concernés. |

### Autorisation et reprise

L’autorisation lie simulation, intention, ordre, paire, sens, version de politique et de scénario, mode et version d’état validés, échéance UTC prévue, quantité, bornes de prix, plafond de débit et frais. À l’échéance prévue uniquement, vérifier à nouveau les limites et le verrou avant tout envoi. Une autorisation consommée ne permet aucun deuxième envoi. Les tranches restent attachées à cet ordre. Chaque tranche exige une vérification des cumuls et des limites avant exécution. Une réponse déjà produite doit être réconciliée même pendant un arrêt.

Pour les simulations persistantes, la base durable fait foi. Dans une transaction, vérifier la version et les mesures puis enregistrer l’engagement avec l’ordre. En concurrence, le perdant relit et réévalue. Pour chaque règlement, conserver en une transaction le changement d’état, les écritures, l’identifiant d’exécution et le journal. Ne publier en mémoire qu’après validation. Reconstruire et comparer le portefeuille au redémarrage avant toute autorisation. Toute impossibilité d’écrire empêche de poursuivre. Conserver les décisions, y compris les refus, avec horodatage, séquence, versions et identifiants liés. Signaler séparément un défaut de journalisation sans prétendre que l’événement est durable.

L’arrêt normal du processus interrompt le travail en cours sans lever ni créer implicitement un arrêt d’urgence. L’arrêt d’urgence est un verrou métier durable par simulation. Pour toute cause de HALTED, suspendre immédiatement, enregistrer le verrou et son motif, interdire les nouveaux envois et tranches.

Un échec d’écriture du verrou impose le maintien immédiat de HALTED en mémoire et un signalement hors du journal défaillant. Ne pas supposer que le verrou est enregistré. Avant toute première opération, conserver un marqueur durable de session ouverte, levé seulement après clôture propre et enregistrement de l’état final. Refuser de démarrer si ce marquage échoue. En cas d’arrêt non confirmé, de marqueur résiduel au redémarrage ou de persistance incertaine, traiter la simulation comme HALTED. Rétablir l’écriture et confirmer le verrou avant d’envisager une réactivation.

Un redémarrage ne vaut jamais réactivation. Après réconciliation complète et levée de toutes les causes critiques, exiger une commande explicite validée et journalisée atomiquement avec la sortie de HALTED. Si toutes les limites sont respectées, passer en NORMAL. Si les seuls dépassements résiduels sont D09 ou D10 par variation de prix prouvée, passer exclusivement en REDUCE_ONLY. Sinon, ou si cette écriture échoue, rester en HALTED. Tant que D12 est atteinte ou dépassée, toute réactivation reste interdite.

### Scénarios de transition des modes

Avec B, en EUR, sans frais ni glissement sauf mention contraire, utiliser ces états indépendants.

1. **NORMAL.** Départ à 1 000 EUR. Un achat de 100 EUR satisfait les limites. Un ordre de 100,01 est refusé pour D08, sans changement de mode. Un candidat qui seul amènerait la perte à 30 est également refusé sans verrouiller la simulation.
2. **NORMAL vers REDUCE_ONLY par D09.** Détenir 20 unités du premier actif à 12 EUR, 100 EUR du second et 660 EUR en espèces. La référence du premier monte à 13. Son exposition passe de 240 à 260. Interdire tout achat et la vente du seul second actif. Avec un prix maximal de 13 EUR, refuser aussi la vente de 8 unités du premier actif. Elle réduirait son exposition de 104 EUR mais dépasserait le plafond D08 de 100 EUR. Vérifier zéro envoi et aucune réservation. Une intention de vendre une unité du premier actif en deux tranches de 0,5 à 13 EUR satisfait la preuve. À la réservation, conserver 260. À la première confirmation, obtenir 253,50 et rester en REDUCE_ONLY. À la seconde, obtenir 247 et revenir à NORMAL. Sans intention, aucune liquidation.
3. **D10 seul.** Détenir 240 et 160 avec 600 en espèces. La seconde position monte à 170. Le total atteint 410. Une vente confirmée de 10 EUR sur le second actif ramène le total à 400 et permet NORMAL. Dans un essai distinct, détenir 240 et 150 avec 610 en espèces, dont 10 réservés pour un achat du premier actif à prix inchangé. Les expositions valent 250 et 150, soit 400 au total. La seconde position monte à 160. Le total de 410 impose REDUCE_ONLY. Invalider l’autorisation d’achat et conserver les 10 réservés pendant la demande d’annulation. À la confirmation, libérer les 10, retrouver 610 disponibles et un total exposé de 400, puis revenir à NORMAL.
4. **D09 et D10 simultanées.** Partir de 240 et 160, avec 600 en espèces. Après hausse du premier à 260, atteindre 420 au total. Refuser la vente du second seul. La vente confirmée de 10 EUR du premier ramène D09 à 250 mais laisse 410 au total. Maintenir REDUCE_ONLY. Une vente supplémentaire de 10 EUR du second ramène le total à 400 et permet NORMAL.
5. **Priorité de HALTED.** Avec 20 unités à 12 EUR, 100 EUR du second actif et 660 en espèces, déclencher un arrêt d’urgence en même temps que la hausse à 13. Même la vente réductrice est bloquée. Après redémarrage et réconciliation, exiger une réactivation explicite vers REDUCE_ONLY si le prix reste à 13, ou NORMAL si le prix revient à 12. Rejouer avec un état comptable divergent. Pour isoler la priorité de D12 sur D09, partir de 240 et 150 avec 610 en espèces, sans ordre actif. Une variation simultanée des prix porte les positions à 260 et 100. La valeur passe de 1 000 à 970 et la perte atteint 30. D09 est dépassée et D13 reste respectée. Exiger HALTED, y compris pour une vente réductrice. Tant que l’anomalie ou la perte persiste, même la commande explicite échoue.
6. **Échec du verrou.** Simuler un défaut d’écriture lors de l’arrêt d’urgence puis une coupure. Rouvrir avec le marqueur de session résiduel. Attendre HALTED et zéro envoi, même si le dernier mode enregistré était NORMAL.
7. **Incident pendant une tranche.** Recevoir après arrêt une confirmation antérieure valide, puis sa copie, puis le même identifiant pour un autre ordre. Un seul effet comptable, conservation du verrou et trace de la divergence. Vérifier que l’arrêt normal seul n’imite pas un arrêt d’urgence.

### Plan de tests transversal

- Démarrer sans politique puis avec une version inconnue. Vérifier un refus explicite dans les deux cas, sans sélection automatique de B. Modifier un seuil sous le même identifiant et la même version entre sauvegarde et reprise. Exiger HALTED pour divergence avec la définition conservée. Dans les trois cas, vérifier zéro appel à l’exécuteur.
- Pour chaque profil, contrôler D08, D09, D10, D12 et D13 juste en dessous, à égalité et juste au-dessus avec un écart de 0,01 EUR si représentable. Pour D11, utiliser un ordre d’écart. Isoler les prédicats si une autre limite masque la frontière, puis vérifier la combinaison en intégration. Pour B, `L = 29,99 EUR` satisfait D12 et `L = 30 EUR` échoue. Vérifier que minuit UTC et un redémarrage ne changent pas la référence.
- Tester l’âge exact admis et son dépassement d’une milliseconde. Omettre chaque entrée nécessaire à tour de rôle. Vérifier zéro appel à l’exécuteur, un refus traçable et aucun nouveau débit. Tester une vente de quantité disponible exacte puis d’un atome de trop, un produit net nul et une fraction de centime de frais.
- Injecter concurrence, tranches successives, doublon, autorisation croisée entre ordres, dépassement du cumul, changement de prix pendant la latence, annulation et exécution incertaine. Comparer les soldes et réservations après chaque transition.
- Déclencher le verrou entre autorisation et envoi puis entre deux tranches. Interrompre avant et après validation durable, rouvrir, reconstruire et vérifier le blocage, la réconciliation et la réactivation explicite. Rejouer avec le même scénario et comparer les événements métier, motifs et montants.
