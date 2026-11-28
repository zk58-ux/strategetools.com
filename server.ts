import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const METHODS_FILE = path.join(DATA_DIR, 'methods.json');
const ALGOS_FILE = path.join(DATA_DIR, 'algorithms.json');
const ADVICE_FILE = path.join(DATA_DIR, 'advice.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DEFAULT_METHODS = [
  {
    id: 'm-ustech-option2-atr',
    title: 'US Tech 100 (M5) · Option 2 (Inversion + EMA 50) & Trailing 2 Phases',
    author: 'Méthode Validée M1/M5',
    category: 'Indices',
    instruments: ['US Tech 100', 'NAS100', 'Wall Street 30'],
    timeframe: 'M5',
    style: 'Scalping',
    level: 'Intermédiaire',
    summary:
      'Enchaîne les impulsions sur US Tech 100 M5 : inverse le sens après une perte, vérifie la pente et l’écart à l’EMA 50 après un gain, puis verrouille via un trailing stop ATR en 2 phases (0,7x / 0,8x ATR).',
    hypothesis:
      'Calibrée sur 15 000 bougies M1 avec stress-test de spread (1,4x). Laisser respirer la position à 1,5x ATR puis ne passer à Break-Even qu’à +0,7x ATR (avec suivi à 0,8x ATR) évite de couper les gains à +4 $ tout en protégeant le capital.',
    entryRules: [
      'Calculer l’ATR(14) et l’EMA(50) à la clôture M5.',
      'Si le dernier trade est perdant : inverser immédiatement le sens (ACHAT ↔ VENTE).',
      'Si le dernier trade est gagnant : suivre le sens de l’EMA 50 uniquement si |Prix − EMA50| > 0,3 × ATR et si la pente EMA50 confirme ; sinon conserver le sens précédent.',
      'Dimensionner le lot par paliers dans la fourchette stricte 1,0% à 1,5% de risque (cible 1,3%).'
    ],
    exitRules: [
      'Stop-Loss initial placé à 1,5 × ATR(14) sans Take-Profit fixe.',
      'Phase 1 (+0,7 × ATR de gain) : verrouillage Break-Even avec plancher garanti à Entrée ± 1,5 × Spread.',
      'Phase 2 : Trailing Stop dynamique à 0,8 × ATR derrière le cours pour laisser courir la tendance.'
    ],
    invalidationRules: [
      'Éviter d’abaisser le seuil de déclenchement sous 0,5 × ATR (provoque des sorties prématurées en tick-par-tick réel).',
      'Ne jamais dépasser le risque plafond 1,5% même si le volume minimum du broker est trop élevé.'
    ],
    riskPerTrade: '1,0% à 1,5% (cible 1,3%)',
    paperWinRate: 56,
    paperRR: 'Trailing 0,8x ATR',
    notes:
      'Testée sur compte démo Deriv MT5 : préférable à un trailing trop serré (0,35x ATR) qui étrangle les gagnants en temps réel.',
    likes: 64,
    createdAt: '2026-11-26T18:00:00.000Z',
    isCommunity: true
  },
  {
    id: 'm-zec-donchian-trailing',
    title: 'ZECUSD (M15) · Cassure Donchian 12 / 50-50 & Verrouillage ATR',
    author: 'Méthode Validée Crypto',
    category: 'Crypto',
    instruments: ['ZECUSD', 'BTCUSD', 'ETHUSD'],
    timeframe: 'M15',
    style: 'Intraday',
    level: 'Intermédiaire',
    summary:
      'Capte les vagues directionnelles de Zcash (ZECUSD) en M15 grâce au canal de Donchian 12 bougies (3 heures) ou en alternance 50/50 continue, couplé au trailing hybride 2 phases (0,7x / 0,8x ATR).',
    hypothesis:
      'Les cryptomonnaies alternent phases de compression et accélérations franches. Sur 5 000 bougies M15, le Donchian 12 filtre le bruit tout en laissant courir les grands mouvements sans Take-Profit plafonné.',
    entryRules: [
      'Mode Donchian : acheter si la bougie M15 clôture au-dessus du plus haut des 12 dernières bougies ; vendre sous le plus bas des 12 dernières.',
      'Mode 50/50 continu (variante sans pause) : alterner ACHAT / VENTE en continu dès qu’aucune position n’est ouverte.',
      'Vérifier que le coût du spread reste raisonnable par rapport à la distance SL (1,5 × ATR).'
    ],
    exitRules: [
      'Stop-Loss initial à 1,5 × ATR(14) avec risque cible 1,8% (fourchette 1,5% à 2,0%).',
      'Passage à Break-Even + marge spread dès +0,7 × ATR de gain latent.',
      'Suivi du cours à 0,8 × ATR (ou resserrement progressif de 1,5x vers 0,5x ATR selon volatilité).'
    ],
    invalidationRules: [
      'Spread élargi anormalement le week-end ou lors de faible liquidité (> 20% du SL).',
      'Refuser l’ordre si même le lot minimum du symbole dépasse 2,0% de risque.'
    ],
    riskPerTrade: '1,5% à 2,0% (cible 1,8%)',
    paperWinRate: 53,
    paperRR: 'Trailing asymétrique',
    notes:
      'En M15 sur ZECUSD, le ratio de Kaufman (KER) permet de vérifier si le marché est directionnel ou haché.',
    likes: 51,
    createdAt: '2026-11-25T15:30:00.000Z',
    isCommunity: true
  },
  {
    id: 'm-double-straddle-atr',
    title: 'Double Ordre Simultané (Buy + Sell Straddle) sur Heures Clés ATR',
    author: 'Méthode Expérimentale',
    category: 'Matières Premières',
    instruments: ['XAUUSD', 'US Tech 100', 'EURUSD'],
    timeframe: 'H1',
    style: 'Intraday',
    level: 'Avancé',
    summary:
      'Ouvre simultanément un Achat et une Vente au même instant sur une heure de forte expansion, avec Stop-Loss à 1,2 × ATR et Take-Profit à 2 × SL (ratio 1:2) pour encaisser la sortie directionnelle.',
    hypothesis:
      'Lorsqu’un actif sort violemment d’une compression sur des heures clés (ouvertures Londres / NY), un des deux ordres est stoppé (−1R) tandis que l’autre atteint le TP (+2R), soit +1R net avant spread.',
    entryRules: [
      'Intervenir uniquement sur les créneaux horaires à forte expansion statistique (ex : 10h, 11h, 19h, 21h heure serveur sur XAUUSD H1).',
      'Vérifier impérativement que (2 × Spread) reste inférieur à 12% de la distance SL.',
      'Ouvrir simultanément 1 ACHAT et 1 VENTE au prix du marché avec exactement le même volume de lot.'
    ],
    exitRules: [
      'Stop-Loss fixé à 1,2 × ATR(14) sur les deux positions.',
      'Take-Profit fixé à 2,4 × ATR(14) (ratio 1:2) sur les deux positions.'
    ],
    invalidationRules: [
      'Marché en range étroit ou en va-et-vient (whipsaw) : les deux Stop-Loss peuvent être touchés (−2R). Seuil d’équilibre = 66,7% de scénarios +1R hors spread.',
      'À éviter absolument sur les actifs où le spread pèse plus de 15% d’un ATR.'
    ],
    riskPerTrade: '0,5% par ordre (1% max exposé)',
    paperWinRate: 68,
    paperRR: '1 : 2.0 (Straddle)',
    notes:
      'Sur Deriv MT5, assurez-vous que votre compte autorise le hedging (deux ordres opposés ouverts simultanément sur le même symbole).',
    likes: 47,
    createdAt: '2026-11-22T10:15:00.000Z',
    isCommunity: true
  },
  {
    id: 'm-orb-nas100',
    title: 'Cassure du Range d’Ouverture US (ORB 15m)',
    author: 'Collectif Stratège',
    category: 'Indices',
    instruments: ['NAS100', 'US30', 'SPX500'],
    timeframe: 'M15',
    style: 'Intraday',
    level: 'Débutant',
    summary:
      'Exploite l’impulsion directionnelle des 15 premières minutes de la session américaine à 15h30 (heure de Paris) après cassure franche du range initial.',
    hypothesis:
      'À l’ouverture de Wall Street, les flux institutionnels créent une zone d’équilibre initiale. La sortie clôturée hors de cette zone indique souvent la direction dominante des 2 premières heures.',
    entryRules: [
      'Tracer le plus haut et le plus bas de la bougie M15 de 15h30 à 15h45 (heure de Paris).',
      'Attendre une clôture M5 ou M15 franche au-dessus (achat) ou en dessous (vente) du range.',
      'Vérifier que la cassure n’intervient pas juste avant une annonce macro majeure (CPI, NFP, FOMC).'
    ],
    exitRules: [
      'Stop-Loss placé de l’autre côté du range ou au milieu du range si celui-ci dépasse 80 points sur NAS100.',
      'Take-Profit 1 à 1,5x la taille du risque (sécurisation partielle), puis TP2 à 2,5x.',
      'Clôturer toute position ouverte avant 21h30 si aucun objectif n’est atteint.'
    ],
    invalidationRules: [
      'Range initial anormalement large (> 1,5% de variation) : l’impulsion est déjà épuisée.',
      'Fausse cassure suivie d’une réintégration immédiate dans le range avec mèche longue.'
    ],
    riskPerTrade: '0,5% à 1% du capital',
    paperWinRate: 54,
    paperRR: '1 : 2.0',
    notes:
      'Particulièrement adaptée aux indices US lors des séances à volume régulier. Éviter les jours fériés américains ou demi-journées.',
    likes: 42,
    createdAt: '2026-10-12T09:00:00.000Z',
    isCommunity: true
  },
  {
    id: 'm-pullback-ema-dax',
    title: 'Repli sur Moyenne Mobile 20 en Tendance',
    author: 'Léo M.',
    category: 'Indices',
    instruments: ['DAX40', 'CAC40', 'EUR/USD'],
    timeframe: 'H1',
    style: 'Intraday',
    level: 'Débutant',
    summary:
      'Méthode simple de suivi de tendance consistant à attendre un repli ordonné vers l’EMA 20 alignée avec l’EMA 50, puis un chandelier de reprise.',
    hypothesis:
      'Acheter en pleine extension coûte cher en Stop-Loss. Attendre le retour du prix vers sa moyenne dynamique réduit le risque et améliore le ratio R:R.',
    entryRules: [
      'Confirmer la tendance : EMA 20 nettement au-dessus de l’EMA 50 (ou inversement pour vendre).',
      'Attendre un repli de 2 à 5 bougies qui vient toucher ou frôler l’EMA 20 sans casser l’EMA 50.',
      'Entrer sur clôture d’une bougie de rejet (Pin Bar ou Avalement) dans le sens de la tendance.'
    ],
    exitRules: [
      'Stop-Loss sous le creux du repli (avec une marge de spread de 5 à 10 points).',
      'Take-Profit fixe à 2x le risque ou sous le dernier sommet structurel.'
    ],
    invalidationRules: [
      'Les deux moyennes mobiles sont plates et entrelacées (marché en range).',
      'Clôture franche au-delà de l’EMA 50.'
    ],
    riskPerTrade: '1% maximum',
    paperWinRate: 58,
    paperRR: '1 : 2.1',
    notes:
      'Idéale pour apprendre la patience en compte démo : on laisse le prix revenir à soi au lieu de courir après.',
    likes: 37,
    createdAt: '2026-10-19T14:20:00.000Z',
    isCommunity: true
  },
  {
    id: 'm-gold-london-sweep',
    title: 'Balayage de Liquidité Session Londres (Or)',
    author: 'Nadia K.',
    category: 'Matières Premières',
    instruments: ['XAU/USD'],
    timeframe: 'M15',
    style: 'Intraday',
    level: 'Intermédiaire',
    summary:
      'Repère les chasses aux stops au-dessus du haut ou du bas asiatique sur l’Or entre 08h30 et 10h30, puis trade le retour vers l’équilibre.',
    hypothesis:
      'La session asiatique construit un range étroit sur XAU/USD. À l’ouverture de Londres, le marché balaie souvent un extrême pour capter la liquidité avant de partir dans la direction opposée.',
    entryRules: [
      'Identifier le plus haut et le plus bas de la session asiatique (01h00 à 08h00 Paris).',
      'Observer un dépassement rapide d’un des deux extrêmes suivi d’une réintégration franche en M15.',
      'Prendre position dans le sens du retour vers le milieu du range asiatique.'
    ],
    exitRules: [
      'Stop-Loss au-dessus/en dessous de la mèche du balayage.',
      'Take-Profit à l’extrémité opposée du range asiatique (ou 2R minimum).'
    ],
    invalidationRules: [
      'Si le prix accepte et consolide hors du range asiatique pendant plus de 2 bougies M15, ne pas contrer le mouvement.'
    ],
    riskPerTrade: '0,5% (volatilité élevée sur XAU/USD)',
    paperWinRate: 49,
    paperRR: '1 : 2.6',
    notes:
      'Attention au spread et à la rapidité de l’Or sur MT5 : toujours calculer son lot précisément avant de cliquer.',
    likes: 29,
    createdAt: '2026-11-02T11:10:00.000Z',
    isCommunity: true
  },
  {
    id: 'm-btc-swing-rsi',
    title: 'Retournement H4 sur Divergence RSI & Support',
    author: 'Samir T.',
    category: 'Crypto',
    instruments: ['BTC/USDT', 'ETH/USDT', 'SOL/USDT'],
    timeframe: 'H4',
    style: 'Swing',
    level: 'Intermédiaire',
    summary:
      'Combine une zone de support hebdomadaire avec une divergence haussière sur le RSI (14) en H4 pour capter des rebonds multi-jours.',
    hypothesis:
      'Sur les cryptomonnaies majeures, l’essoufflement des vendeurs sur support journalier se manifeste fréquemment par un creux plus bas sur le prix mais plus haut sur le RSI.',
    entryRules: [
      'Tracer un niveau de support majeur visible en journalier (D1).',
      'Repérer sur H4 un second creux du prix accompagné d’un RSI(14) plus élevé (< 35).',
      'Attendre la cassure de la dernière petite résistance H4 ou un avalement haussier.'
    ],
    exitRules: [
      'Stop-Loss sous le dernier creux structurel H4.',
      'Take-Profit progressif : 50% à 2R et 50% sur la prochaine résistance D1.'
    ],
    invalidationRules: [
      'Clôture journalière sous le support majeur.',
      'Baisse généralisée liée à un choc macroéconomique soudain.'
    ],
    riskPerTrade: '1% maximum',
    paperWinRate: 52,
    paperRR: '1 : 2.4',
    notes:
      'Adaptée aux personnes qui ne veulent pas rester devant les écrans toute la journée : seulement 2 à 3 vérifications par jour.',
    likes: 31,
    createdAt: '2026-11-10T16:45:00.000Z',
    isCommunity: true
  }
];

const DEFAULT_ALGORITHMS = [
  {
    id: 'algo-ustech-option2',
    name: 'US Tech 100 (M5) · Option 2 (Inversion + EMA50) & Trailing 2 Phases',
    author: 'Robot Python MT5',
    description:
      'Inverse le sens après une perte, filtre avec la pente/écart EMA 50 après un gain, puis gère le SL en 2 phases (1,5x ATR → Break-Even à +0,7x ATR → Trailing 0,8x ATR).',
    linkedMethodTitle: 'US Tech 100 (M5) · Option 2 (Inversion + EMA 50) & Trailing 2 Phases',
    instrument: 'US Tech 100',
    timeframe: 'M5',
    direction: 'both',
    entrySignal: 'option2_inv_ema50',
    trendFilter: 'none',
    emaFast: 20,
    emaSlow: 50,
    rsiPeriod: 14,
    rsiThreshold: 35,
    breakoutLookback: 12,
    stopLossPct: 0.7,
    takeProfitRR: 2.0,
    riskPerTradePct: 1.3,
    initialCapital: 10000,
    trailingMode: 'trailing_2phases',
    atrPeriod: 14,
    atrSlMultiplier: 1.5,
    beTriggerAtr: 0.7,
    trailingAtrGap: 0.8,
    realisticIntrabar: true,
    spreadBps: 4,
    riskMinPct: 1.0,
    riskMaxPct: 1.5,
    createdAt: '2026-11-26T18:10:00.000Z'
  },
  {
    id: 'algo-zec-donchian',
    name: 'ZECUSD (M15) · Cassure Donchian 12 + Trailing 2 Phases ATR',
    author: 'Robot Python MT5',
    description:
      'Détecte les cassures du canal de Donchian sur 12 bougies M15 (3h) avec SL initial à 1,5x ATR et verrouillage 2 phases (BE à +0,7x ATR puis suivi à 0,8x ATR).',
    linkedMethodTitle: 'ZECUSD (M15) · Cassure Donchian 12 / 50-50 & Verrouillage ATR',
    instrument: 'ZECUSD',
    timeframe: 'M15',
    direction: 'both',
    entrySignal: 'donchian_breakout',
    trendFilter: 'none',
    emaFast: 12,
    emaSlow: 50,
    rsiPeriod: 14,
    rsiThreshold: 35,
    breakoutLookback: 12,
    stopLossPct: 1.2,
    takeProfitRR: 2.2,
    riskPerTradePct: 1.8,
    initialCapital: 10000,
    trailingMode: 'trailing_2phases',
    atrPeriod: 14,
    atrSlMultiplier: 1.5,
    beTriggerAtr: 0.7,
    trailingAtrGap: 0.8,
    realisticIntrabar: true,
    spreadBps: 12,
    riskMinPct: 1.5,
    riskMaxPct: 2.0,
    createdAt: '2026-11-25T16:00:00.000Z'
  },
  {
    id: 'algo-zec-5050',
    name: 'ZECUSD (M15) · Alternance 50/50 Continue + Trailing ATR',
    author: 'Robot Python MT5',
    description:
      'Enchaîne Achat / Vente sans filtre d’attente afin de capter chaque expansion, en s’appuyant sur l’asymétrie du trailing 2 phases (0,7x / 0,8x ATR).',
    linkedMethodTitle: 'ZECUSD (M15) · Cassure Donchian 12 / 50-50 & Verrouillage ATR',
    instrument: 'ZECUSD',
    timeframe: 'M15',
    direction: 'both',
    entrySignal: 'alternance_5050',
    trendFilter: 'none',
    emaFast: 12,
    emaSlow: 50,
    rsiPeriod: 14,
    rsiThreshold: 35,
    breakoutLookback: 12,
    stopLossPct: 1.2,
    takeProfitRR: 2.0,
    riskPerTradePct: 1.8,
    initialCapital: 10000,
    trailingMode: 'trailing_2phases',
    atrPeriod: 14,
    atrSlMultiplier: 1.5,
    beTriggerAtr: 0.7,
    trailingAtrGap: 0.8,
    realisticIntrabar: true,
    spreadBps: 12,
    riskMinPct: 1.5,
    riskMaxPct: 2.0,
    createdAt: '2026-11-24T14:00:00.000Z'
  },
  {
    id: 'algo-double-straddle',
    name: 'Double Ordre Simultané (Buy + Sell Straddle) 1,2x ATR',
    author: 'Stratège Lab',
    description:
      'Ouvre Achat + Vente simultanés avec SL = 1,2x ATR et TP = 1:2 pour exploiter les sorties directionnelles de forte volatilité (avec coût du double spread intégré).',
    linkedMethodTitle: 'Double Ordre Simultané (Buy + Sell Straddle) sur Heures Clés ATR',
    instrument: 'XAUUSD',
    timeframe: 'H1',
    direction: 'both',
    entrySignal: 'double_straddle',
    trendFilter: 'none',
    emaFast: 14,
    emaSlow: 50,
    rsiPeriod: 14,
    rsiThreshold: 35,
    breakoutLookback: 12,
    stopLossPct: 0.8,
    takeProfitRR: 2.0,
    riskPerTradePct: 0.5,
    initialCapital: 10000,
    trailingMode: 'fixed_rr',
    atrPeriod: 14,
    atrSlMultiplier: 1.2,
    beTriggerAtr: 0.7,
    trailingAtrGap: 0.8,
    realisticIntrabar: true,
    spreadBps: 6,
    riskMinPct: 0.4,
    riskMaxPct: 1.0,
    createdAt: '2026-11-22T10:30:00.000Z'
  },
  {
    id: 'algo-ema-cross',
    name: 'Croisement EMA 9 / 21 + Filtre Tendance',
    author: 'Stratège',
    description:
      'Suit les impulsions directionnelles lorsque la moyenne rapide EMA 9 croise au-dessus de l’EMA 21 au-dessus de l’EMA 50.',
    linkedMethodTitle: 'Repli sur Moyenne Mobile 20 en Tendance',
    instrument: 'NAS100',
    timeframe: 'M15',
    direction: 'both',
    entrySignal: 'ema_cross',
    trendFilter: 'ema_50',
    emaFast: 9,
    emaSlow: 21,
    rsiPeriod: 14,
    rsiThreshold: 35,
    breakoutLookback: 12,
    stopLossPct: 0.8,
    takeProfitRR: 2.0,
    riskPerTradePct: 1.0,
    initialCapital: 10000,
    trailingMode: 'fixed_rr',
    atrPeriod: 14,
    atrSlMultiplier: 1.5,
    beTriggerAtr: 0.7,
    trailingAtrGap: 0.8,
    realisticIntrabar: true,
    spreadBps: 3,
    riskMinPct: 0.5,
    riskMaxPct: 1.5,
    createdAt: '2026-10-15T10:00:00.000Z'
  },
  {
    id: 'algo-rsi-mean-reversion',
    name: 'Retour à la Moyenne RSI (Survente)',
    author: 'Stratège',
    description:
      'Achète les excès baissiers lorsque le RSI(14) passe sous 32 alors que le contexte long terme reste haussier.',
    linkedMethodTitle: 'Retournement H4 sur Divergence RSI & Support',
    instrument: 'BTC/USDT',
    timeframe: 'H4',
    direction: 'long',
    entrySignal: 'rsi_oversold',
    trendFilter: 'none',
    emaFast: 12,
    emaSlow: 26,
    rsiPeriod: 14,
    rsiThreshold: 32,
    breakoutLookback: 10,
    stopLossPct: 1.2,
    takeProfitRR: 2.2,
    riskPerTradePct: 1.0,
    initialCapital: 10000,
    trailingMode: 'fixed_rr',
    atrPeriod: 14,
    atrSlMultiplier: 1.5,
    beTriggerAtr: 0.7,
    trailingAtrGap: 0.8,
    realisticIntrabar: true,
    spreadBps: 6,
    riskMinPct: 0.5,
    riskMaxPct: 1.5,
    createdAt: '2026-10-20T12:00:00.000Z'
  }
];

const DEFAULT_ADVICE = [
  {
    id: 'adv-demo-first',
    title: 'Toujours commencer en compte démo (avec un solde réaliste)',
    category: 'Compte Démo',
    author: 'Guide Stratège',
    experienceLabel: 'Règle fondamentale',
    keyRule: '3 à 6 mois min · 100 à 200 trades · Solde réaliste',
    details:
      "Avant de déposer le moindre euro, entraînez-vous en compte démo pendant au moins 3 à 6 mois (et 100 à 200 trades documentés). Attention au piège classique : n'ouvrez pas une démo à 100 000 € si vous comptez démarrer avec 300 € ou 500 € en réel, car cela fausse votre perception des pertes. Réglez votre compte démo sur le montant exact que vous envisagez un jour de déposer, et ne passez au réel qu'après avoir respecté vos règles sur la durée.",
    isEssential: true,
    likes: 94,
    createdAt: '2026-11-28T08:00:00.000Z',
  },
  {
    id: 'adv-experience-prep',
    title: 'Se préparer avec un vrai temps d’expérience et un journal',
    category: 'Expérience & Discipline',
    author: 'Guide Stratège',
    experienceLabel: 'Apprentissage structuré',
    keyRule: 'Observation graphique + Backtest + Journal écrit',
    details:
      "Le trading demande du temps d'écran et de la régularité, exactement comme un métier technique. Observez comment réagit un seul actif (ex : NAS100 ou EUR/USD) sur plusieurs semaines, testez vos idées sur papier (backtest) et tenez un journal de trading notant pourquoi vous êtes entré, si vous avez respecté le plan et ce que vous ressentiez. Voir plusieurs phases de marché (tendance, range, annonces) évite de croire qu'une méthode fonctionne partout.",
    isEssential: true,
    likes: 78,
    createdAt: '2026-11-28T07:50:00.000Z',
  },
  {
    id: 'adv-min-loss-risk',
    title: 'Limiter sa perte au minimum à chaque trade (règle des 0,5% à 1%)',
    category: 'Gestion du Risque',
    author: 'Guide Stratège',
    experienceLabel: 'Protection du capital',
    keyRule: '0,5% (débutant) à 1% max de risque par position',
    details:
      "Ne confondez jamais la taille de la position et la perte maximale acceptée. En règle générale, un débutant devrait risquer au maximum 0,5% à 1% de son capital par trade (ex : sur un compte de 500 €, une perte maximale de 2,50 € à 5 € quand le Stop-Loss est touché). Avec 1% de risque, même 10 pertes d'affilée vous laissent plus de 90% de votre capital. Placez toujours votre Stop-Loss avant d'entrer, ne le déplacez jamais pour espérer, et fixez un plafond de perte journalier (ex : 2% max par jour).",
    isEssential: true,
    likes: 112,
    createdAt: '2026-11-28T07:40:00.000Z',
  },
  {
    id: 'adv-calm-volumes',
    title: 'Garder son calme et réduire ses volumes après des pertes',
    category: 'Psychologie & Volumes',
    author: 'Guide Stratège',
    experienceLabel: 'Contrôle émotionnel',
    keyRule: 'Diviser le lot par 2 après 3 pertes · Jamais de revanche',
    details:
      "Plus le volume (lot) est élevé par rapport à votre capital, plus l'anxiété augmente et pousse aux erreurs (couper les gains trop tôt, bouger le Stop-Loss, vouloir « se refaire »). Si vous enchaînez 3 pertes consécutives, appliquez la règle inverse du débutant : divisez immédiatement votre taille de lot par 2 (ou passez à 0,01 micro-lot) et faites une pause de 24h hors des écrans. C'est la distance du Stop-Loss qui doit dicter le volume, jamais l'envie de gagner vite.",
    isEssential: true,
    likes: 89,
    createdAt: '2026-11-28T07:30:00.000Z',
  },
  {
    id: 'adv-starting-balance',
    title: 'Avec quel solde commencer (et pourquoi démarrer petit)',
    category: 'Capital de Départ',
    author: 'Guide Stratège',
    experienceLabel: 'Budget réaliste',
    keyRule: '100 € à 500 € en micro-lots (0.01) · Capital non vital',
    details:
      "Une fois la phase démo validée, commencez avec un petit solde composé uniquement d'argent que vous pouvez vous permettre de perdre intégralement sans impacter votre vie quotidienne (souvent entre 100 € et 500 €, ou jusqu'à 1 000 € selon le courtier). Utilisez exclusivement des micro-lots (0.01 lot, soit environ 0,10 $/pip sur le Forex majeur) pour ressentir la psychologie de l'argent réel sans pression financière destructrice. N'utilisez jamais vos économies vitales, votre loyer ou un crédit.",
    isEssential: true,
    likes: 103,
    createdAt: '2026-11-28T07:20:00.000Z',
  },
  {
    id: 'adv-study-methods',
    title: 'Étudier et adapter chaque méthode sur papier avant de l’adopter',
    category: 'Expérience & Discipline',
    author: 'Collectif Stratège',
    experienceLabel: 'Méthodologie',
    keyRule: '30 trades de test minimum avant validation',
    details:
      "Une méthode partagée par un autre trader reflète son horaire, son spread et son sang-froid. Prenez le temps de vérifier ses règles d'invalidation, observez son schéma sur graphique et testez-la sur au moins 30 configurations en démo ou dans le simulateur d'algorithmes avant de décider si elle vous correspond.",
    linkedMethodId: 'm-orb-nas100',
    linkedMethodTitle: 'Cassure du Range d’Ouverture US (ORB 15m)',
    isEssential: true,
    likes: 67,
    createdAt: '2026-11-28T07:10:00.000Z',
  },
];

function readJsonFile<T extends { id?: string }>(filePath: string, fallback: T[]): T[] {
  try {
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2), 'utf-8');
      return fallback;
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;

    // Seed any newly added built-in items that are missing by ID
    const existingIds = new Set(parsed.map((item) => item?.id));
    const missingDefaults = fallback.filter((def) => def.id && !existingIds.has(def.id));
    if (missingDefaults.length > 0) {
      const merged = [...missingDefaults, ...parsed];
      fs.writeFileSync(filePath, JSON.stringify(merged, null, 2), 'utf-8');
      return merged;
    }
    return parsed;
  } catch {
    return fallback;
  }
}

function writeJsonFile<T>(filePath: string, data: T[]): void {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // --- Public Crypto Support Config (reads runtime Settings -> Secrets) ---
  app.get('/api/support-config', (_req: Request, res: Response) => {
    const fallbackGeneric = (process.env.VITE_SUPPORT_CRYPTO_ADDRESS || '').trim();
    const trc20 = (
      process.env.VITE_SUPPORT_CRYPTO_TRC20 ||
      process.env.SUPPORT_CRYPTO_TRC20 ||
      fallbackGeneric
    ).trim();
    const bep20 = (
      process.env.VITE_SUPPORT_CRYPTO_BEP20 ||
      process.env.SUPPORT_CRYPTO_BEP20 ||
      process.env.VITE_SUPPORT_CRYPTO_EVM ||
      ''
    ).trim();
    const btc = (
      process.env.VITE_SUPPORT_CRYPTO_BTC ||
      process.env.SUPPORT_CRYPTO_BTC ||
      ''
    ).trim();
    const sol = (
      process.env.VITE_SUPPORT_CRYPTO_SOL ||
      process.env.SUPPORT_CRYPTO_SOL ||
      ''
    ).trim();
    res.json({ trc20, bep20, btc, sol });
  });

  // --- Methods Persistence API ---
  app.get('/api/methods', (_req: Request, res: Response) => {
    const methods = readJsonFile(METHODS_FILE, DEFAULT_METHODS);
    res.json({ methods });
  });

  app.post('/api/methods', (req: Request, res: Response) => {
    const body = req.body;
    if (!body || typeof body.title !== 'string' || !body.title.trim()) {
      res.status(400).json({ error: 'Le titre de la méthode est requis.' });
      return;
    }
    const methods = readJsonFile(METHODS_FILE, DEFAULT_METHODS);
    const newMethod = {
      id: `m-${Date.now()}`,
      title: body.title.trim(),
      author: typeof body.author === 'string' && body.author.trim() ? body.author.trim() : 'Trader Anonyme',
      category: body.category || 'Indices',
      instruments: Array.isArray(body.instruments) && body.instruments.length > 0 ? body.instruments : ['NAS100'],
      timeframe: body.timeframe || 'M15',
      style: body.style || 'Intraday',
      level: body.level || 'Débutant',
      summary: typeof body.summary === 'string' ? body.summary.trim() : '',
      hypothesis: typeof body.hypothesis === 'string' ? body.hypothesis.trim() : '',
      entryRules: Array.isArray(body.entryRules) ? body.entryRules.filter(Boolean) : [],
      exitRules: Array.isArray(body.exitRules) ? body.exitRules.filter(Boolean) : [],
      invalidationRules: Array.isArray(body.invalidationRules) ? body.invalidationRules.filter(Boolean) : [],
      riskPerTrade: typeof body.riskPerTrade === 'string' ? body.riskPerTrade.trim() : '1% max',
      paperWinRate: Number(body.paperWinRate) || 50,
      paperRR: typeof body.paperRR === 'string' ? body.paperRR.trim() : '1 : 2.0',
      notes: typeof body.notes === 'string' ? body.notes.trim() : '',
      chartSchema:
        body.chartSchema && typeof body.chartSchema === 'object' ? body.chartSchema : undefined,
      likes: 0,
      createdAt: new Date().toISOString(),
      isCommunity: true,
    };
    const updated = [newMethod, ...methods];
    writeJsonFile(METHODS_FILE, updated);
    res.status(201).json({ method: newMethod });
  });

  app.patch('/api/methods/:id/like', (req: Request, res: Response) => {
    const { id } = req.params;
    const methods = readJsonFile<Record<string, unknown>>(METHODS_FILE, DEFAULT_METHODS);
    const idx = methods.findIndex((m) => m.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Méthode introuvable.' });
      return;
    }
    const currentLikes = Number(methods[idx].likes) || 0;
    methods[idx] = { ...methods[idx], likes: currentLikes + 1 };
    writeJsonFile(METHODS_FILE, methods);
    res.json({ method: methods[idx] });
  });

  app.delete('/api/methods/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const methods = readJsonFile<Record<string, unknown>>(METHODS_FILE, DEFAULT_METHODS);
    const filtered = methods.filter((m) => m.id !== id);
    writeJsonFile(METHODS_FILE, filtered);
    res.json({ ok: true });
  });

  // --- Algorithms Persistence API ---
  app.get('/api/algorithms', (_req: Request, res: Response) => {
    const algorithms = readJsonFile(ALGOS_FILE, DEFAULT_ALGORITHMS);
    res.json({ algorithms });
  });

  app.post('/api/algorithms', (req: Request, res: Response) => {
    const body = req.body;
    if (!body || typeof body.name !== 'string' || !body.name.trim()) {
      res.status(400).json({ error: 'Le nom de l’algorithme est requis.' });
      return;
    }
    const algorithms = readJsonFile(ALGOS_FILE, DEFAULT_ALGORITHMS);
    const newAlgo = {
      ...body,
      id: `algo-${Date.now()}`,
      name: body.name.trim(),
      author: typeof body.author === 'string' && body.author.trim() ? body.author.trim() : 'Trader',
      createdAt: new Date().toISOString(),
    };
    const updated = [newAlgo, ...algorithms];
    writeJsonFile(ALGOS_FILE, updated);
    res.status(201).json({ algorithm: newAlgo });
  });

  app.put('/api/algorithms/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const body = req.body;
    if (!body || typeof body.name !== 'string' || !body.name.trim()) {
      res.status(400).json({ error: 'Le nom de l’algorithme est requis.' });
      return;
    }
    const algorithms = readJsonFile<Record<string, unknown>>(ALGOS_FILE, DEFAULT_ALGORITHMS);
    const idx = algorithms.findIndex((a) => a.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Algorithme introuvable.' });
      return;
    }
    const updatedAlgo = {
      ...algorithms[idx],
      ...body,
      id,
      name: body.name.trim(),
    };
    algorithms[idx] = updatedAlgo;
    writeJsonFile(ALGOS_FILE, algorithms);
    res.json({ algorithm: updatedAlgo });
  });

  app.delete('/api/algorithms/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const algorithms = readJsonFile<Record<string, unknown>>(ALGOS_FILE, DEFAULT_ALGORITHMS);
    const filtered = algorithms.filter((a) => a.id !== id);
    writeJsonFile(ALGOS_FILE, filtered);
    res.json({ ok: true });
  });

  // --- Trader Advice Persistence API ---
  app.get('/api/advice', (_req: Request, res: Response) => {
    const advice = readJsonFile(ADVICE_FILE, DEFAULT_ADVICE);
    res.json({ advice });
  });

  app.post('/api/advice', (req: Request, res: Response) => {
    const body = req.body;
    if (!body || typeof body.title !== 'string' || !body.title.trim()) {
      res.status(400).json({ error: 'Le titre du conseil est requis.' });
      return;
    }
    if (!body.details || typeof body.details !== 'string' || !body.details.trim()) {
      res.status(400).json({ error: 'Le détail du conseil est requis.' });
      return;
    }

    const adviceList = readJsonFile(ADVICE_FILE, DEFAULT_ADVICE);
    const newAdvice = {
      id: `adv-${Date.now()}`,
      title: body.title.trim().slice(0, 140),
      category: body.category || 'Expérience & Discipline',
      author:
        typeof body.author === 'string' && body.author.trim()
          ? body.author.trim().slice(0, 60)
          : 'Trader Stratège',
      experienceLabel:
        typeof body.experienceLabel === 'string' && body.experienceLabel.trim()
          ? body.experienceLabel.trim().slice(0, 60)
          : 'Retour d’expérience',
      keyRule:
        typeof body.keyRule === 'string' && body.keyRule.trim()
          ? body.keyRule.trim().slice(0, 100)
          : 'Bonne pratique terrain',
      details: body.details.trim().slice(0, 1500),
      linkedMethodId:
        typeof body.linkedMethodId === 'string' && body.linkedMethodId.trim()
          ? body.linkedMethodId.trim()
          : undefined,
      linkedMethodTitle:
        typeof body.linkedMethodTitle === 'string' && body.linkedMethodTitle.trim()
          ? body.linkedMethodTitle.trim()
          : undefined,
      isEssential: false,
      likes: 0,
      createdAt: new Date().toISOString(),
    };

    const updated = [newAdvice, ...adviceList];
    writeJsonFile(ADVICE_FILE, updated);
    res.status(201).json({ advice: newAdvice });
  });

  app.patch('/api/advice/:id/like', (req: Request, res: Response) => {
    const { id } = req.params;
    const adviceList = readJsonFile<Record<string, unknown>>(ADVICE_FILE, DEFAULT_ADVICE);
    const idx = adviceList.findIndex((item) => item.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Conseil introuvable.' });
      return;
    }
    const currentLikes = Number(adviceList[idx].likes) || 0;
    adviceList[idx] = { ...adviceList[idx], likes: currentLikes + 1 };
    writeJsonFile(ADVICE_FILE, adviceList);
    res.json({ advice: adviceList[idx] });
  });

  app.delete('/api/advice/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const adviceList = readJsonFile<Record<string, unknown>>(ADVICE_FILE, DEFAULT_ADVICE);
    const target = adviceList.find((item) => item.id === id);
    if (!target) {
      res.status(404).json({ error: 'Conseil introuvable.' });
      return;
    }
    if (target.isEssential) {
      res.status(403).json({ error: 'Les conseils fondamentaux ne peuvent pas être supprimés.' });
      return;
    }
    const filtered = adviceList.filter((item) => item.id !== id);
    writeJsonFile(ADVICE_FILE, filtered);
    res.json({ ok: true });
  });

  // --- Gemini AI Assistant Route ---
  app.post('/api/ai/mentor', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Clé API Gemini non configurée sur le serveur. Veuillez vérifier GEMINI_API_KEY dans Settings > Secrets.",
      });
      return;
    }

    const { prompt, mode = 'mentor', history = [], language = 'fr' } = req.body || {};
    if (!prompt || typeof prompt !== 'string') {
      res.status(400).json({ error: 'La question ne peut pas être vide.' });
      return;
    }

    const langLabels: Record<string, string> = {
      fr: 'French (français)',
      en: 'English',
      es: 'Spanish (español)',
      pt: 'Portuguese (português)',
      tr: 'Turkish (Türkçe)',
      ar: 'Arabic (العربية)',
      zh: 'Simplified Chinese (简体中文)',
      ko: 'Korean (한국어)',
      ru: 'Russian (русский)',
    };
    const targetLang = langLabels[String(language)] || 'French (français)';

    const systemInstructions: Record<string, string> = {
      mentor:
        `Tu es un formateur de trading rigoureux, neutre et pédagogue. Tu DOIS répondre exclusivement en ${targetLang}. Tu t'adresses à un trader débutant ou intermédiaire (souvent en compte démo sur des marchés réels comme US Tech 100, XAUUSD, ZECUSD). Explique clairement les notions (gestion du risque, critère de Kelly, ATR, ratio de Kaufman, volumes en ticks + mèches de bougies, psychologie, figures chartistes) avec des exemples chiffrés concrets. Ne donne jamais de conseil financier personnalisé ni de promesse de gains ; rappelle la gestion du risque quand c'est pertinent. Structure tes réponses avec des titres courts et des listes claires.`,
      mt5:
        `Tu es un spécialiste de MetaTrader 5 (MT5), Deriv MT5, MQL5 et de la bibliothèque Python MetaTrader5. Tu DOIS répondre exclusivement en ${targetLang}. Explique étape par étape comment utiliser MT5 : passer des ordres, calculer les lots avec volume_step/trade_tick_value, comprendre les symboles exacts ('US Tech 100', 'Wall Street 30', 'ZECUSD', 'XAUUSD'), corriger l'erreur 10030 (Unsupported filling mode FOK/IOC/RETURN), afficher les Volumes en Ticks colorés (Insérer -> Indicateurs -> Volumes plutôt que F8), lire le DOM sur CFD, utiliser les raccourcis clavier. Sois très concret.`,
      news:
        `Tu es un analyste macroéconomique et crypto. Tu DOIS répondre exclusivement en ${targetLang}. Utilise les informations les plus récentes disponibles via la recherche pour résumer l'actualité crypto (Bitcoin, Ethereum, Zcash, régulation, flux) et macroéconomique (FED/BCE, CPI, NFP, taux, tech US) et expliquer leur impact potentiel sur la volatilité. Sois factuel, nuancé et sans prévision garantie.`
    };

    try {
      const recentHistory = Array.isArray(history)
        ? history.slice(-6).map((m: { role?: string; text?: string }) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: String(m.text || '') }],
          }))
        : [];

      const contents = [
        ...recentHistory,
        { role: 'user', parts: [{ text: prompt }] },
      ];

      const config: Record<string, unknown> = {
        systemInstruction: systemInstructions[mode] || systemInstructions.mentor,
      };

      if (mode === 'news') {
        config.tools = [{ googleSearch: {} }];
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config,
      });

      const groundingChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const sources = groundingChunks
        .map((chunk: { web?: { title?: string; uri?: string } }) => chunk.web)
        .filter((web): web is { title: string; uri: string } => Boolean(web?.uri))
        .map((web) => ({
          title: web.title || web.uri,
          uri: web.uri,
        }));

      res.json({
        text: response.text || 'Aucune réponse générée.',
        sources,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erreur Gemini API';
      console.error('Gemini /api/ai/mentor error:', message);
      res.status(500).json({
        error: `Impossible d'obtenir une réponse de l'assistant IA (${message}).`,
      });
    }
  });

  // --- Gemini Helper: Structure a raw trading idea into a formal method ---
  app.post('/api/ai/method-to-algo', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Clé API Gemini non configurée sur le serveur. Veuillez vérifier GEMINI_API_KEY dans Settings > Secrets.",
      });
      return;
    }

    const { idea } = req.body || {};
    if (!idea || typeof idea !== 'string' || !idea.trim()) {
      res.status(400).json({ error: 'Décrivez votre idée ou méthode de trading.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Transforme cette idée brute de trader en fiche méthode structurée en français (réaliste, rigoureuse, orientée gestion du risque) :\n\n${idea}`,
        config: {
          systemInstruction:
            'Tu aides un trader à formaliser sa méthode sur papier. Produis des règles vérifiables, mesurables et des cas d’invalidation clairs.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              category: { type: Type.STRING },
              instruments: { type: Type.ARRAY, items: { type: Type.STRING } },
              timeframe: { type: Type.STRING },
              style: { type: Type.STRING },
              summary: { type: Type.STRING },
              hypothesis: { type: Type.STRING },
              entryRules: { type: Type.ARRAY, items: { type: Type.STRING } },
              exitRules: { type: Type.ARRAY, items: { type: Type.STRING } },
              invalidationRules: { type: Type.ARRAY, items: { type: Type.STRING } },
              riskPerTrade: { type: Type.STRING },
              paperRR: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json({ structured: parsed });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erreur Gemini API';
      console.error('Gemini /api/ai/method-to-algo error:', message);
      res.status(500).json({
        error: `Erreur lors de la structuration IA (${message}).`,
      });
    }
  });

  // --- Gemini Index News Search & Potential Impact Analysis ---
  app.post('/api/ai/index-news', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Clé API Gemini non configurée sur le serveur. Veuillez vérifier GEMINI_API_KEY dans Settings > Secrets.",
      });
      return;
    }

    const { indexName, horizon = 'Séance du jour et semaine en cours', language = 'fr' } = req.body || {};
    if (!indexName || typeof indexName !== 'string' || !indexName.trim()) {
      res.status(400).json({ error: 'Veuillez préciser un indice ou un actif à rechercher.' });
      return;
    }

    const cleanIndex = indexName.trim().slice(0, 80);
    const cleanHorizon = String(horizon).trim().slice(0, 80);
    const langLabels: Record<string, string> = {
      fr: 'French (français)',
      en: 'English',
      es: 'Spanish (español)',
      pt: 'Portuguese (português)',
      tr: 'Turkish (Türkçe)',
      ar: 'Arabic (العربية)',
      zh: 'Simplified Chinese (简体中文)',
      ko: 'Korean (한국어)',
      ru: 'Russian (русский)',
    };
    const targetLang = langLabels[String(language)] || 'French (français)';

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Recherche les actualités récentes et événements majeurs concernant l'indice ou l'actif suivant : "${cleanIndex}" (horizon : ${cleanHorizon}).
Write ALL human-readable fields in ${targetLang}, while keeping the exact JSON keys below and keeping "potentialDirection" strictly as one of: "hausse" | "baisse" | "volatilite" | "neutre".
Pour chaque actualité trouvée, explique les faits puis l'impact qu'elle POURRAIT avoir (en utilisant systématiquement le conditionnel comme « pourrait » / "could" / "podría" selon la langue choisie, car rien n'est certain et ce ne sont pas des prévisions), ainsi que le scénario inverse possible et ce que le trader doit vérifier par lui-même.

Réponds uniquement avec un objet JSON valide respectant exactement cette structure :
{
  "overview": "Résumé global neutre en 2 à 3 phrases en ${targetLang} (sans promesse ni prévision).",
  "items": [
    {
      "title": "Titre concis de l'actualité en ${targetLang}",
      "dateContext": "Date ou période en ${targetLang}",
      "summary": "Faits précis observés dans l'actualité en ${targetLang}.",
      "potentialDirection": "hausse | baisse | volatilite | neutre",
      "potentialImpact": "Explication en ${targetLang} indiquant clairement que cela pourrait / could produire cet effet (jamais une certitude).",
      "counterScenario": "Scénario inverse possible en ${targetLang}.",
      "whatToVerify": "Élément concret à vérifier par le trader en ${targetLang}."
    }
  ]
}
Fournis entre 4 et 6 actualités pertinentes et récentes.`,
        config: {
          systemInstruction:
            `Tu es un analyste de marché pédagogue. Tu DOIS rédiger tous les textes du JSON en ${targetLang}. Utilise la recherche Google pour trouver les actualités réelles et récentes sur l'indice demandé. Tu soulignes toujours l'incertitude : tu n'es PAS conseiller financier et tu ne fais AUCUNE prévision certaine.`,
          tools: [{ googleSearch: {} }],
        },
      });

      const groundingChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const sources = groundingChunks
        .map((chunk: { web?: { title?: string; uri?: string } }) => chunk.web)
        .filter((web): web is { title: string; uri: string } => Boolean(web?.uri))
        .map((web) => ({
          title: web.title || web.uri,
          uri: web.uri,
        }));

      const rawText = (response.text || '').trim();
      let overview = '';
      let items: Array<{
        title: string;
        dateContext: string;
        summary: string;
        potentialDirection: 'hausse' | 'baisse' | 'volatilite' | 'neutre';
        potentialImpact: string;
        counterScenario: string;
        whatToVerify: string;
      }> = [];
      let rawFallbackText: string | undefined;

      try {
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawText);
        overview = typeof parsed.overview === 'string' ? parsed.overview : '';
        if (Array.isArray(parsed.items)) {
          items = parsed.items
            .filter((it: unknown) => Boolean(it && typeof it === 'object'))
            .map((it: Record<string, unknown>) => {
              const dir = String(it.potentialDirection || 'volatilite').toLowerCase();
              const validDir =
                dir === 'hausse' || dir === 'baisse' || dir === 'neutre' ? dir : 'volatilite';
              return {
                title: String(it.title || 'Actualité de marché'),
                dateContext: String(it.dateContext || 'Récent'),
                summary: String(it.summary || ''),
                potentialDirection: validDir as 'hausse' | 'baisse' | 'volatilite' | 'neutre',
                potentialImpact: String(it.potentialImpact || ''),
                counterScenario: String(it.counterScenario || ''),
                whatToVerify: String(it.whatToVerify || ''),
              };
            });
        }
      } catch {
        rawFallbackText = rawText || 'Aucune actualité trouvée pour cet indice.';
      }

      if (!overview && items.length === 0 && !rawFallbackText) {
        rawFallbackText = rawText || 'Aucune actualité trouvée pour cet indice.';
      }

      res.json({
        analysis: {
          indexName: cleanIndex,
          overview,
          items,
          rawFallbackText,
          sources,
          generatedAt: new Date().toISOString(),
        },
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erreur Gemini API';
      console.error('Gemini /api/ai/index-news error:', message);
      res.status(500).json({
        error: `Impossible de rechercher les actualités pour cet indice (${message}).`,
      });
    }
  });

  // --- Gemini AI Algorithm Creator / Modifier ---
  app.post('/api/ai/generate-algo', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Clé API Gemini non configurée sur le serveur. Veuillez vérifier GEMINI_API_KEY dans Settings > Secrets.",
      });
      return;
    }

    const { prompt, currentConfig, language = 'fr' } = req.body || {};
    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: "Décrivez l'algorithme à créer ou les modifications souhaitées." });
      return;
    }

    const langLabels: Record<string, string> = {
      fr: 'French (français)',
      en: 'English',
      es: 'Spanish (español)',
      pt: 'Portuguese (português)',
      tr: 'Turkish (Türkçe)',
      ar: 'Arabic (العربية)',
      zh: 'Simplified Chinese (简体中文)',
      ko: 'Korean (한국어)',
      ru: 'Russian (русский)',
    };
    const targetLang = langLabels[String(language)] || 'French (français)';

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Instruction du trader : "${prompt.trim()}"

Configuration actuelle (à modifier si l'utilisateur demande d'ajuster l'algo existant, ou à remplacer s'il demande un nouvel algorithme) :
${JSON.stringify(currentConfig || {}, null, 2)}

Valeurs autorisées strictes :
- entrySignal: "option2_inv_ema50" | "donchian_breakout" | "alternance_5050" | "double_straddle" | "ema_cross" | "price_above_ema" | "rsi_oversold" | "rsi_overbought" | "breakout_high" | "macd_bull"
- trailingMode: "fixed_rr" | "trailing_2phases" | "trailing_continu"
- direction: "both" | "long" | "short"
- trendFilter: "none" | "ema_50" | "ema_200"`,
        config: {
          systemInstruction:
            `Tu configures des algorithmes de trading pédagogiques testables sur le simulateur Stratège (et exportables en Python MT5, MQL5, Pine Script). Produis des paramètres réalistes, prudents (risque entre 0.5% et 2.0%), avec un nom et une description clairs en ${targetLang}. Respecte strictement les valeurs autorisées pour entrySignal, trailingMode, direction et trendFilter.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              description: { type: Type.STRING },
              instrument: { type: Type.STRING },
              timeframe: { type: Type.STRING },
              direction: { type: Type.STRING },
              entrySignal: { type: Type.STRING },
              trendFilter: { type: Type.STRING },
              emaFast: { type: Type.NUMBER },
              emaSlow: { type: Type.NUMBER },
              rsiPeriod: { type: Type.NUMBER },
              rsiThreshold: { type: Type.NUMBER },
              breakoutLookback: { type: Type.NUMBER },
              takeProfitRR: { type: Type.NUMBER },
              riskPerTradePct: { type: Type.NUMBER },
              riskMinPct: { type: Type.NUMBER },
              riskMaxPct: { type: Type.NUMBER },
              trailingMode: { type: Type.STRING },
              atrPeriod: { type: Type.NUMBER },
              atrSlMultiplier: { type: Type.NUMBER },
              beTriggerAtr: { type: Type.NUMBER },
              trailingAtrGap: { type: Type.NUMBER },
              spreadBps: { type: Type.NUMBER },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json({ algoPatch: parsed });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erreur Gemini API';
      console.error('Gemini /api/ai/generate-algo error:', message);
      res.status(500).json({
        error: `Impossible de générer ou modifier l'algorithme avec l'IA (${message}).`,
      });
    }
  });

  // --- SEO Crawl Endpoints: robots.txt & sitemap.xml ---
  const resolveBaseUrl = (req: Request): string => {
    const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    if (envUrl) return envUrl;
    const protoHeader = req.headers['x-forwarded-proto'];
    const proto = Array.isArray(protoHeader)
      ? protoHeader[0]
      : (protoHeader || req.protocol || 'https').split(',')[0].trim();
    const host = req.get('host') || `localhost:${PORT}`;
    return `${proto}://${host}`;
  };

  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = resolveBaseUrl(req);
    res.type('text/plain; charset=utf-8');
    res.send(`User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl = resolveBaseUrl(req);
    const today = new Date().toISOString().split('T')[0];
    const urls = [
      { loc: `${baseUrl}/`, changefreq: 'weekly', priority: '1.0' },
      { loc: `${baseUrl}/calculateurs-trading`, changefreq: 'monthly', priority: '0.9' },
      { loc: `${baseUrl}/figures-chartistes`, changefreq: 'monthly', priority: '0.9' },
      { loc: `${baseUrl}/methodes-trading`, changefreq: 'daily', priority: '0.9' },
      { loc: `${baseUrl}/algorithmes-trading`, changefreq: 'weekly', priority: '0.9' },
      { loc: `${baseUrl}/actualites-trading`, changefreq: 'daily', priority: '0.8' },
      { loc: `${baseUrl}/assistant-ia-trading`, changefreq: 'weekly', priority: '0.8' },
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${u.loc.replace(/&/g, '&amp;')}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
    res.type('application/xml; charset=utf-8');
    res.send(xml);
  });

  const ROUTE_SEO: Record<string, { title: string; description: string }> = {
    '/': {
      title: 'Stratège — Outils de Trading Gratuits, Calculs & Méthodes',
      description:
        'Outils de trading gratuits pour débutants et confirmés : calculateur de lot MT5, figures chartistes, méthodes démo, algorithmes, actualités et IA.',
    },
    '/outils-de-trading': {
      title: 'Stratège — Outils de Trading Gratuits, Calculs & Méthodes',
      description:
        'Outils de trading gratuits pour débutants et confirmés : calculateur de lot MT5, figures chartistes, méthodes démo, algorithmes, actualités et IA.',
    },
    '/calculateurs-trading': {
      title: 'Calculateurs de Trading & Taille de Lot MT5 — Stratège',
      description:
        'Calculez gratuitement votre taille de lot MT5, marge requise, ratio Risk/Reward, critère de Kelly et risque par trade avant chaque prise de position.',
    },
    '/figures-chartistes': {
      title: 'Atlas des Figures Chartistes & Chandeliers — Stratège',
      description:
        'Apprenez les figures chartistes et chandeliers japonais avec points d’entrée, invalidation, Stop-Loss et notes pédagogiques en compte démo.',
    },
    '/methodes-trading': {
      title: 'Méthodes & Conseils de Trading sur Papier — Stratège',
      description:
        'Explorez et partagez des méthodes de trading avec éditeur graphique, règles d’entrée/sortie et conseils essentiels pour débuter en compte démo.',
    },
    '/algorithmes-trading': {
      title: 'Simulateur & Créateur d’Algorithmes Trading — Stratège',
      description:
        'Créez, modifiez avec l’IA et testez vos algorithmes de trading sur plusieurs scénarios, puis exportez en Python MT5, MQL5 ou Pine Script.',
    },
    '/actualites-trading': {
      title: 'Actualités Bourse & Crypto par Indice — Stratège',
      description:
        'Recherchez les actualités récentes sur votre indice ou crypto (NAS100, XAUUSD, BTC) et analysez l’impact potentiel sans prévision garantie.',
    },
    '/assistant-ia-trading': {
      title: 'Assistant IA Trading & Guide MetaTrader 5 — Stratège',
      description:
        'Posez vos questions de trading débutant, gestion du risque ou configuration MetaTrader 5 (MT5) à l’assistant pédagogique IA.',
    },
  };

  // --- Vite middleware in dev / static files in prod ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, { index: false }));
    app.get('/{*splat}', (req: Request, res: Response) => {
      const htmlPath = path.join(distPath, 'index.html');
      try {
        const baseUrl = resolveBaseUrl(req);
        const cleanPath = (req.path || '/').replace(/\/+$/, '') || '/';
        const meta = ROUTE_SEO[cleanPath] || ROUTE_SEO['/'];
        const canonicalUrl = `${baseUrl}${cleanPath === '/' ? '/' : cleanPath}`;
        const ogImageUrl = `${baseUrl}/og-card.png`;
        const escAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

        let html = fs.readFileSync(htmlPath, 'utf-8');
        html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escAttr(meta.title)}</title>`);
        html = html.replace(
          /<meta\s+name="description"[\s\S]*?\/>/,
          `<meta name="description" content="${escAttr(meta.description)}" />`
        );
        html = html.replace(
          /<meta\s+property="og:title"[\s\S]*?\/>/,
          `<meta property="og:title" content="${escAttr(meta.title)}" />`
        );
        html = html.replace(
          /<meta\s+property="og:description"[\s\S]*?\/>/,
          `<meta property="og:description" content="${escAttr(meta.description)}" />`
        );
        html = html.replace(
          /<meta\s+id="og-url-meta"\s+property="og:url"\s+content=""\s*\/>/,
          `<meta id="og-url-meta" property="og:url" content="${escAttr(canonicalUrl)}" />\n    <link rel="canonical" href="${escAttr(canonicalUrl)}" />`
        );
        html = html.replace(
          /<meta\s+id="og-image-meta"\s+property="og:image"\s+content="\/og-card\.png"\s*\/>/,
          `<meta id="og-image-meta" property="og:image" content="${escAttr(ogImageUrl)}" />`
        );
        html = html.replace(
          /<meta\s+name="twitter:title"[\s\S]*?\/>/,
          `<meta name="twitter:title" content="${escAttr(meta.title)}" />`
        );
        html = html.replace(
          /<meta\s+name="twitter:description"[\s\S]*?\/>/,
          `<meta name="twitter:description" content="${escAttr(meta.description)}" />`
        );
        html = html.replace(
          /<meta\s+id="twitter-image-meta"\s+name="twitter:image"\s+content="\/og-card\.png"\s*\/>/,
          `<meta id="twitter-image-meta" name="twitter:image" content="${escAttr(ogImageUrl)}" />`
        );
        res.type('text/html; charset=utf-8').send(html);
      } catch {
        res.sendFile(htmlPath);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Stratège server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
