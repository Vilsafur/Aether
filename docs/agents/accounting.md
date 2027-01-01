# Unités des ordres et transactions en phase 0

Pour une paire BASE/COTATION, chaque montant Money contient un entier sûr en unités atomiques et un facteur positif qui donne le nombre d’atomes par unité entière. Une opération entre deux montants de même devise exige le même facteur.

- Order.amount plafonne le débit individuel. À l’achat, il s’exprime en cotation, frais compris. À la vente, il s’exprime en base.
- Trade.quantity est un Money strictement positif en base. Les appelants qui fournissaient un nombre doivent fournir sa devise et son facteur. Le prix est un Money positif en cotation par unité entière de base.
- Trade.fee est le montant des frais déjà établi en cotation, à la même échelle que le prix. Les montants négatifs, y compris les éventuelles remises maker, sont refusés. Le coefficient fourni par Exchange.getFee ne peut pas être passé directement à Trade. Aucun taux ni politique d’arrondi ne sont choisis ici.

Le montant brut en atomes de cotation est le produit des atomes de prix et des atomes de quantité, divisé par le facteur de base. Le calcul intermédiaire utilise BigInt. Un reste non nul ou un résultat hors des entiers sûrs provoque un refus. Le net retourné par getTotalPrice est exprimé en atomes de cotation. Pour 1,25 unité à 20,00 EUR et 0,03 EUR de frais, le débit d’achat vaut 2 503 centimes et le crédit de vente 2 497 centimes. Une vente exige un net positif.

Les champs debit et credit conservent leurs devises et échelles. Ces contrôles s’appliquent à une seule transaction. Les réservations, le cumul des exécutions partielles et la déduplication persistante relèvent de la phase 1.

## Écriture dans le portefeuille

Portfolio copie ses soldes initiaux. Chaque clé doit correspondre à la devise du solde, qui peut être nul mais jamais négatif. Les dépôts s’additionnent à échelle constante. Les méthodes canBuy et canSell vérifient la disponibilité du montant à débiter, frais inclus pour un achat.

Pour une exécution validée, le portefeuille vérifie la provision pour le débit effectif puis prépare le nouveau solde débité et le nouveau solde crédité avant toute écriture. Si un calcul échoue, tous les soldes restent inchangés. Cette atomicité concerne uniquement la mémoire du processus. Chaque appel applique une exécution et un rejeu n’est pas protégé contre les doublons en phase 0.
