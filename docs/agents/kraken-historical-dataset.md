# AET-039 — Dataset historique Kraken

[Mission #53](https://github.com/Vilsafur/Aether/issues/53) · [Jalon de phase 2](https://github.com/Vilsafur/Aether/milestone/3) · P0 · Planifiée

**Source du relevé** — Audit préliminaire communiqué par le Product Owner (PO) au 2 janvier 2027. Le Lead a transcrit les résultats sans consulter l’instance ni la base et sans rejouer les contrôles SQL. La qualification indépendante reste à faire. La collecte continue, donc ces effectifs ne constituent pas le manifeste d’un export figé.

## Provenance et structure déclarées

L’instance historique d’Aether fonctionne depuis environ six mois sur le [commit 47c7b21](https://github.com/Vilsafur/Aether/commit/47c7b21af78f653867d5d22269cc13cec3386e41) et collecte des données publiques Kraken. Certaines séries commencent avant cette durée d’exploitation. L’ancienneté des bougies ne prouve pas leur date de collecte.

La base SQLite contient une seule table. Les timestamps sont exprimés en millisecondes Unix. Leur rôle exact et la disponibilité des valeurs à chaque instant de décision restent à établir.

```sql
CREATE TABLE candles (
  exchange TEXT NOT NULL,
  pair TEXT NOT NULL,
  interval TEXT NOT NULL,
  timestamp INTEGER NOT NULL,
  open REAL NOT NULL,
  high REAL NOT NULL,
  low REAL NOT NULL,
  close REAL NOT NULL,
  volume REAL NOT NULL,
  vwap REAL NOT NULL,
  PRIMARY KEY (exchange, pair, interval, timestamp)
);

CREATE INDEX idx_candles_pair_timestamp
ON candles (pair, timestamp);
```

## Inventaire du PO

| Paire source | Intervalle | Bougies | Premier horodatage UTC | Dernier horodatage UTC |
|---|---|---:|---|---|
| ETH/EUR | 1d | 866 | 2024-08-19 00:00 | 2027-01-01 00:00 |
| ETH/EUR | 1h | 4 226 | 2026-07-10 15:00 | 2027-01-02 16:00 |
| ETH/EUR | 4h | 1 597 | 2026-04-11 12:00 | 2027-01-02 12:00 |
| XBT/EUR | 1d | 891 | 2024-07-25 00:00 | 2027-01-01 00:00 |
| XBT/EUR | 1h | 4 827 | 2026-06-15 14:00 | 2027-01-02 16:00 |
| XBT/EUR | 4h | 1 747 | 2026-03-17 12:00 | 2027-01-02 12:00 |

**Total communiqué de 14 154 bougies.** L’intersection brute des six plages d’horodatage s’étend du 10 juillet 2026 à 15 h UTC au 1er janvier 2027 à 00 h UTC, soit 174,38 jours. La période exploitable dépendra de la clôture effective, des données antérieures nécessaires au préchauffage et des règles de disponibilité. Aucun découpage expérimental n’est arrêté.

## Résultats rapportés

Le PO signale une intégrité SQLite correcte et une unicité garantie par la clé primaire composite. Il n’a détecté ni interruption interne des six séries, ni défaut d’alignement temporel, ni incohérence OHLCV. Pour les volumes positifs, il n’a détecté aucune incohérence individuelle du VWAP.

| Agrégation | Bougies comparées | Écarts OHLCV supérieurs à 0,000001 |
|---|---:|---:|
| 1h vers 4h | 2 262 | 0 |
| 4h vers 1d | 555 | 0 |

### VWAP journalier et agrégation des bougies 4h

| Indicateur | ETH/EUR | XBT/EUR |
|---|---:|---:|
| Écart absolu moyen (EUR) | 0,00266789 | 0,02668365 |
| Écart absolu maximal (EUR) | 0,00806543 | 0,07816743 |
| Écart relatif moyen (%) | 0,00015004 | 0,00004499 |
| Écart relatif maximal (%) | 0,00057175 | 0,00014293 |
| Écart maximal (points de base) | 0,05717499 | 0,01429257 |

Ces écarts sont compatibles avec un arrondi des données sources. L’origine reste indémontrée. Le seuil de comparaison OHLCV ci-dessus ne vaut pas seuil d’acceptation du VWAP. Aucune correction rétroactive des valeurs brutes n’est demandée.

## Qualification future, après autorisation de la phase 2

Le Data Analyst pilotera la mission avec assistance Core Developer et Quant Researcher si nécessaire. Un QA Engineer indépendant rendra un verdict par version et usage.

1. Reprendre les preuves du PO et documenter leur portée. Examiner le collecteur historique, l’unité, l’ouverture ou la clôture des bougies, la gestion des lignes provisoires et la date de disponibilité. Signaler toute garantie impossible à établir.
2. Définir avec le PO une sauvegarde cohérente et restaurable de la base en collecte. L’équipe travaillera uniquement sur une copie autorisée hors ligne. Préserver l’original immuable hors Git, sans accès direct à l’instance ni accès privé Kraken.
3. Appliquer le cadre de [#21](https://github.com/Vilsafur/Aether/issues/21). Comparer les contrats de séries, unités, intervalles, bornes et conventions de paire, notamment XBT/EUR et BTC/EUR. Documenter les correspondances et exclusions sans écraser les données sources.
4. Figer une version reproductible. Joindre un manifeste avec provenance, révisions, schéma, date d’extraction, fuseau, périodes par série, effectifs et volumes, contrôles et écarts, règles de transformation, exclusions et empreintes SHA-256 de la copie et des fichiers dérivés. Distinguer les résultats du PO des contrôles propres à l’export.
5. Justifier les plages chronologiques de préchauffage, développement, validation et test final réservé selon le [protocole](research-protocol.md). Vérifier que les observations utilisées étaient disponibles à la décision. Si la profondeur est insuffisante, limiter les usages et conserver le test final intact.
6. Documenter les limites des simulations sur OHLCV, dont le chemin des prix dans la bougie, le spread, la profondeur, la latence et la liquidité réellement exécutable. Faire vérifier indépendamment le manifeste, la relecture hors ligne, l’absence de fuite temporelle et les usages admissibles avant exploitation.

Voir les [dépendances et usages prévus](backlog.md). Cette inscription au backlog ne lance aucun travail de qualification.
