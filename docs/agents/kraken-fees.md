# Disponibilité des frais Kraken après AET-001

Les lectures publiques de paires et de bougies utilisent l’origine HTTPS de Kraken sans demander d’identifiants. Le client de l’application ne dispose d’aucun transport privé. Cette restriction s’applique à tous les environnements, même si des identifiants sont configurés.

Pour une paire reconnue, la commande `retrieve-fees <pair> --exchange kraken` peut effectuer la recherche publique de la paire avant de s’arrêter avec `Kraken private access disabled`. Elle ne contacte pas TradeVolume et ne renvoie aucun taux. Un montant indisponible ne doit jamais être interprété comme des frais nuls. Ne pas fournir de clé pour tenter de réactiver la commande.

Les tests isolés utilisent des réponses simulées. Les taux de FakeExchange sont fictifs et ne décrivent pas le barème Kraken. Aucun calcul net réel ne peut être déduit de ces fixtures. Un éventuel accès privé nécessitera une décision distincte du Product Owner.

## Unités et rôles après AET-009

`Exchange.getFee(pair, role)` retourne un coefficient numérique appliqué au montant de la transaction. La CLI accepte `--role maker` ou `--role taker`. Le rôle par défaut est taker. Par exemple, la chaîne Kraken `0.1000` correspond au coefficient `0.001`, affiché `0,10 %`. FakeExchange utilise le même barème fictif pour les deux rôles.

Le champ `fees` donne le taux taker. Quand la réponse à la requête pour une seule paire ne comporte pas de champ `fees_maker`, le barème est commun. Si le champ est présent, le taux maker de la paire doit y figurer explicitement pour une demande maker. Une valeur négative dans ce barème désigne une remise, sans autoriser sa comptabilisation automatique. Une erreur ou une donnée absente ne produit aucun affichage de taux.

Sources vérifiées le 1er janvier 2027, [Kraken Trade Volume](https://docs.kraken.com/api-reference/account-data/get-trade-volume) et [barèmes Kraken Pro](https://www.kraken.com/pro/fees). La conversion est testée hors ligne. La restriction des accès privés reste intégrale.
