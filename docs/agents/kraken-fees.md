# Disponibilité des frais Kraken après AET-001

Les lectures publiques de paires et de bougies utilisent l’origine HTTPS de Kraken sans demander d’identifiants. Le client de l’application ne dispose d’aucun transport privé. Cette restriction s’applique à tous les environnements, même si des identifiants sont configurés.

Pour une paire reconnue, la commande `retrieve-fees <pair> --exchange kraken` peut effectuer la recherche publique de la paire avant de s’arrêter avec `Kraken private access disabled`. Elle ne contacte pas TradeVolume et ne renvoie aucun taux. Un montant indisponible ne doit jamais être interprété comme des frais nuls. Ne pas fournir de clé pour tenter de réactiver la commande.

Les tests isolés utilisent des réponses simulées. Les taux de FakeExchange sont fictifs et ne décrivent pas le barème Kraken. Aucun calcul net réel ne peut être déduit de ces fixtures. AET-009 couvre séparément les unités et les barèmes maker et taker. Un éventuel accès privé nécessitera une décision distincte du Product Owner.
