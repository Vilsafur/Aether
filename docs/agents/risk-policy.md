# AET-013 — Politique de risque de la simulation

**Projet soumis au Product Owner (PO). Aucun profil, seuil D08 à D13 ni mode de calcul proposé ci-dessous n’est approuvé.** La fusion du document ne vaut pas accord sur les paramètres. Sans décision explicite et versionnée du PO, le moteur devra refuser toute exécution. Cette [mission](https://github.com/Vilsafur/Aether/issues/13) spécifie des comportements et des essais futurs. Elle ne configure aucun moteur.

## Périmètre validé

- D01 à D07. Un portefeuille par simulation, en EUR, capital fictif configurable. Paires initiales BTC/EUR et ETH/EUR définies dans le scénario, sans liste fixe dans le code. Comptant, sans levier ni vente à découvert. Une règle de dimensionnement déterministe et configurable, indépendante de la stratégie, transforme un signal en intention. Une attente ne crée aucun ordre.
- D14 à D19. Tout état ou paramètre nécessaire inconnu entraîne un refus. La réactivation après arrêt d’urgence est explicite et suit la réconciliation. Seuls les ordres au marché simulés sont admis. Le scénario donne les prix et les règles de liquidité, dont les exécutions partielles.
- D20 à D24. Frais simulés configurables et versionnés, sans remise négative. Aucun arrondi implicite. Latence et glissement de prix déterministes et configurables. Toute exécution incertaine impose blocage et réconciliation.
- Le chemin de simulation charge uniquement les données locales du scénario et un exécuteur simulé. Il ne contient aucun transport réel, accès Kraken, secret ou identifiant de compte. Les identifiants internes sont reproductibles et propres à la simulation.

## Conventions proposées pour arbitrage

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

| Décision | Grandeur contrôlée | Condition d’admission proposée |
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

Cette mesure inclut pertes réalisées et latentes, frais et glissement borné. Elle ne mesure pas la baisse depuis un sommet et ne garantit aucune protection contre un saut de prix. Un candidat qui seul ferait atteindre la limite est refusé. Si la limite est déjà atteinte sans le candidat, déclencher l’arrêt d’urgence. Aucun ordre de liquidation automatique. Une limite d’exposition franchie par variation de prix suspend également les nouvelles exécutions, même les ventes, jusqu’au retour à un état conforme. Les annulations et la réconciliation restent possibles.

## Trois profils fictifs à départager

Les pourcentages portent sur `C`, D11 est un nombre d’ordres. Le PO doit choisir ou amender les six valeurs, les formules, la référence de perte et les règles de blocage. Aucun profil par défaut. Les paramètres doivent être approuvés ensemble avec les conventions ci-dessus et une référence de décision PO. Exiger `0 < D08 <= D09 <= D10 <= 100 %`, `D11 >= 1` entier, `0 < D12 < 100 %` et `0 <= D13 < 100 %`. Refuser une configuration incomplète ou incohérente.

| Profil proposé | D08 | D09 | D10 | D11 | D12 | D13 |
|---|---:|---:|---:|---:|---:|---:|
| A — Séquentiel | 5 % | 10 % | 15 % | 1 | 1 % | 84,5 % |
| B — Concurrence | 10 % | 25 % | 40 % | 2 | 3 % | 58,5 % |
| C — Tension de liquidité | 20 % | 40 % | 70 % | 4 | 10 % | 35 % |

### Justifications et essais attendus

Fixtures indépendantes avec `C = 1 000 EUR`, centimes pour l’EUR et hypothèse de prix constants, sans frais ni glissement sauf mention contraire. Les essais suivants supposent une politique de test explicitement validée. Ils décrivent les résultats attendus, sans exécution à ce stade.

- **A.** Deux achats successifs de 50 EUR atteignent 100 EUR sur le premier actif. Un achat de 50 EUR sur le second atteint 150 EUR au total. Un seul ordre actif isole les transitions et une perte de 10 EUR teste un arrêt précoce. Le plancher de 845 EUR laisse 5 EUR de marge au seuil global, soit la moitié du budget de perte. Avantage, les refus sont faciles à attribuer. Limite, ce profil ne teste pas les ordres actifs concurrents. Essai, refuser le second ordre tant que le premier est partiel, puis l’admettre après confirmation si les autres contrôles passent.
- **B.** Deux ordres de 100 EUR peuvent coexister. Le plafond de 250 EUR par actif impose une troisième tranche de 50 EUR au plus après deux achats complets. Le total de 400 EUR permet de vérifier la limite globale avant deux plafonds individuels de 250 EUR. Le plancher de 585 EUR laisse 15 EUR de marge, soit la moitié du budget de perte de 30 EUR, pour plusieurs tranches avec coûts. Avantage, séparer concurrence et cumul. Limite, le plancher est rarement déterminant. Essai, réserver deux fois 100 EUR sur des ordres distincts, refuser un troisième, puis vérifier que l’annulation d’un reliquat libère exactement sa valeur.
- **C.** Quatre intentions de 200 EUR peuvent solliciter 800 EUR. Deux par actif suffisent à atteindre chacune des limites de 400 EUR. Le plafond global de 700 EUR et le plancher de 350 EUR exercent deux contraintes distinctes. À prix constants, le plancher limite en premier à 650 EUR. Une perte de 100 EUR déclenche l’arrêt et permet de tester une dérive plus grande que dans A ou B. Avantage, solliciter des réservations concurrentes. Limite, D10 peut être masqué sans variation de prix. Essai, après trois engagements de 200 EUR répartis 400/200, admettre 50 EUR supplémentaires sur le second actif, refuser 50,01 EUR. Avec 650 EUR de positions et 350 EUR disponibles, une hausse de valorisation à 701 EUR répartis 390/311 franchit D10 seul.

Pour isoler D13 dans A et B, prévoir des instantanés synthétiques avec pertes réalisées et prix stables. Dans A, partir de 100 EUR sur le premier actif, 49 EUR sur le second et 846 EUR en espèces. Un achat de 1 EUR sur le second atteint D10 et laisse 845 EUR, donc passe. Avec 845,99 EUR au départ, le même achat échoue uniquement sur D13, la perte de 5,01 EUR restant sous 10 EUR. Dans B, partir de 250 EUR et 149 EUR sur les actifs, puis répéter cet essai avec 586 EUR et 585,99 EUR en espèces. Le plancher de 585 EUR est respecté dans le premier cas et franchi d’un centime dans le second, avec une perte de 15,01 EUR sous 30 EUR.

Pour isoler D09, tenter de dépasser de 0,01 EUR le plafond du premier actif seul, sans autre position. Pour D10, répartir entre les deux actifs à 90/60 EUR pour A, 210/190 EUR pour B et 390/310 EUR pour C, puis augmenter la marque du second actif de façon à ajouter 0,01 EUR de valorisation, avec réserves d’espèces suffisantes. Pour D11, soumettre des ordres distincts de 1 EUR sans remplissage jusqu’à la première intention excédentaire, refusée dans A, B et C respectivement au deuxième, troisième et cinquième ordre.

Exemple de B avec frais. Pour une cible de 1 unité, `Pmax = 90 EUR`, référence de 90 EUR et `rmax = 100 pb`, réserver 90,90 EUR. Une tranche de 0,4 à 90 EUR avec 100 pb coûte 36,36 EUR. Il reste 54,54 EUR réservés, soit 909,10 EUR disponibles avant annulation et 963,64 EUR après confirmation d’annulation. Le portefeuille détient 0,4 unité. Avant annulation, `W = 999,64 EUR` et `L = 0,90 EUR`. Après annulation, `L = 0,36 EUR`.

## Matrice de décision et preuves attendues

Appliquer les contrôles dans l’ordre indiqué. Un seul refus suffit. Toute décision doit porter son motif et l’état mesuré. Les résultats « autoriser » supposent que tous les autres contrôles ont réussi.

| Situation | Résultat requis |
|---|---|
| Mode inconnu, transport réel disponible sur le chemin, politique non approuvée, version absente ou paramètre manquant | Refuser le démarrage ou l’intention. Aucun appel à l’exécuteur. |
| Arrêt d’urgence actif ou état du verrou illisible, reprise incomplète, divergence mémoire et journal, ordre incertain | Bloquer la simulation, conserver les engagements et réconcilier. |
| Prix absent, périmé ou futur, bougie ouverte, fenêtre invalide, paire non configurée, horloge ou version d’état inconnue | Refuser avec le motif précis. |
| Quantité, prix, frais, liquidité ou latence invalides, remise négative, montant non représentable, solde ou réservation inconnu | Refuser sans mutation comptable. |
| Solde disponible insuffisant, vente sans provision, levier ou double engagement | Refuser. Vérifier le débit avec frais à l’achat et les unités de base à la vente. |
| D08 à D13 non respectés | Refuser avec la limite, le calcul et la valeur observée. Appliquer le verrou D12 si nécessaire. |
| État conforme et version inchangée | Autoriser uniquement après réservation et création de l’ordre atomiques. |
| Autorisation absente, périmée, consommée, réutilisée pour une autre intention ou un autre ordre, ou état modifié depuis validation | Aucun envoi. Réévaluer sur l’état courant sans dupliquer la réservation. |
| Exécution simulée dans les bornes, identifiant nouveau et transition permise | Appliquer une fois, contrôler les cumuls et conserver les fonds correspondant au reliquat. |
| Événement déjà appliqué et contenu identique | Aucun second effet. |
| Identifiant réutilisé avec contenu différent, réponse tardive contradictoire ou écriture incertaine | Bloquer et réconcilier sans libérer les fonds concernés. |

### Autorisation et reprise

L’autorisation lie simulation, intention, ordre, paire, sens, version de politique et de scénario, état validé, échéance UTC prévue, quantité, bornes de prix, plafond de débit et frais. À l’échéance prévue uniquement, vérifier à nouveau les limites et le verrou avant tout envoi. Une autorisation consommée ne permet aucun deuxième envoi. Les tranches restent attachées à cet ordre. Chaque tranche exige une vérification des cumuls et des limites avant exécution. Une réponse déjà produite doit être réconciliée même pendant un arrêt.

Pour les simulations persistantes, la base durable fait foi. Dans une transaction, vérifier la version et les mesures puis enregistrer l’engagement avec l’ordre. En concurrence, le perdant relit et réévalue. Pour chaque règlement, conserver en une transaction le changement d’état, les écritures, l’identifiant d’exécution et le journal. Ne publier en mémoire qu’après validation. Reconstruire et comparer le portefeuille au redémarrage avant toute autorisation. Toute impossibilité d’écrire empêche de poursuivre. Conserver les décisions, y compris les refus, avec horodatage, séquence, versions et identifiants liés. Signaler séparément un défaut de journalisation sans prétendre que l’événement est durable.

L’arrêt normal du processus interrompt le travail en cours sans lever ni créer implicitement un arrêt d’urgence. L’arrêt d’urgence est un verrou métier durable par simulation. Sur demande explicite ou franchissement de D12, suspendre immédiatement, enregistrer le verrou et son motif, interdire les nouveaux envois et tranches. Si sa persistance échoue, traiter l’état comme inconnu et exiger une vérification explicite avant reprise. Un redémarrage ne vaut jamais réactivation. Après réconciliation complète et retour à toutes les limites, exiger une commande explicite et journalisée de réactivation. Tant que D12 reste franchie, la simulation demeure bloquée.

### Plan de tests transversal

- Pour chaque profil, contrôler D08, D09, D10, D12 et D13 juste en dessous, à égalité et juste au-dessus avec un écart de 0,01 EUR si représentable. Pour D11, utiliser un ordre d’écart. Isoler les prédicats si une autre limite masque la frontière, puis vérifier la combinaison en intégration. Pour B, `L = 29,99 EUR` satisfait D12 et `L = 30 EUR` échoue. Vérifier que minuit UTC et un redémarrage ne changent pas la référence.
- Tester l’âge exact admis et son dépassement d’une milliseconde. Omettre chaque entrée nécessaire à tour de rôle. Vérifier zéro appel à l’exécuteur, un refus traçable et aucun nouveau débit. Tester une vente de quantité disponible exacte puis d’un atome de trop, un produit net nul et une fraction de centime de frais.
- Injecter concurrence, tranches successives, doublon, autorisation croisée entre ordres, dépassement du cumul, changement de prix pendant la latence, annulation et exécution incertaine. Comparer les soldes et réservations après chaque transition.
- Déclencher le verrou entre autorisation et envoi puis entre deux tranches. Interrompre avant et après validation durable, rouvrir, reconstruire et vérifier le blocage, la réconciliation et la réactivation explicite. Rejouer avec le même scénario et comparer les événements métier, motifs et montants.
