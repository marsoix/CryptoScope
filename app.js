/* ==========================================================================
   CryptoScope — static crypto market intelligence terminal
   Data: CoinLore API v2 (public, no key) with local demo fallback snapshots.
   Architecture: vanilla JS SPA synced with ?tool= and &coin= query params.
   ========================================================================== */

(function () {
  'use strict';

  /* ========================================================================
     Constants
     ======================================================================== */

  const API_BASE = 'https://api.coinlore.net/api/v2/';
  const API_TIMEOUT = 6500;
  const CACHE_PREFIX = 'cryptoscope:v1:';
  const DEFAULT_COIN = '90';
  const DEFAULT_TOOL = 'screener';
  const DIRECTORY_TTL = 90000;
  const TTL = {
    tickers: 90000,
    global: 90000,
    ticker: 90000,
    ohlcv: 120000,
    technicals: 120000,
    forecast: 120000,
    markets: 90000,
    exchanges: 120000
  };

  const COLORS = {
    canvas: '#0b0b0f',
    surface: '#16161d',
    surfaceStrong: '#212128',
    hairline: '#2b2b33',
    hairlineStrong: '#57575e',
    primary: '#7c5cff',
    ink: '#f5f5f5',
    inkSecondary: '#cdcdd0',
    muted: '#9b9ba3',
    accent: '#a692fc',
    success: '#4ade80',
    warning: '#fbbf24',
    danger: '#f87171'
  };

  const TOOLS = {
    screener: {
      index: '01',
      name: 'Market Screener',
      nav: 'Screener',
      kicker: 'MARKET SCREENER',
      docTitle: 'CryptoScope — Crypto Market Intelligence Terminal',
      description: 'Scan the top 100 crypto assets by market capitalisation. Search by name or symbol, isolate gainers and losers, sort by any metric, and send a coin straight into charts, signals, or scenarios.',
      paletteSub: 'Global KPIs + filterable top 100 assets'
    },
    ohlcv: {
      index: '02',
      name: 'OHLCV Historical Charts',
      nav: 'OHLCV Charts',
      kicker: 'OHLCV HISTORY',
      docTitle: 'OHLCV Historical Charts',
      description: 'Inspect up to 365 daily UTC candles for any tracked asset. Switch timeframes, read candlestick or line structure, inspect volume, and export the exact working dataset as CSV.',
      paletteSub: 'Canvas candlesticks, line view, volume + CSV'
    },
    signals: {
      index: '03',
      name: 'Technical Analysis & Signals',
      nav: 'Signals',
      kicker: 'TECHNICAL SIGNALS',
      docTitle: 'Technical Analysis & Signals',
      description: 'A coin-level read on trend bias, momentum, moving averages, support and resistance, and the risks that matter before you act on a setup.',
      paletteSub: 'RSI, MACD, moving averages, levels + risk notes'
    },
    forecasts: {
      index: '04',
      name: 'Price Forecasts & Scenarios',
      nav: 'Forecasts',
      kicker: 'SCENARIO ENGINE',
      docTitle: 'Price Forecasts & Scenarios',
      description: 'Compare Conservative, Base, and Bullish projections for the selected asset, translate every target into implied market cap, and see where the assumptions break.',
      paletteSub: 'Conservative / Base / Bullish + implied market cap'
    },
    exchanges: {
      index: '05',
      name: 'Exchange & Markets Comparator',
      nav: 'Exchanges',
      kicker: 'LIQUIDITY & VENUES',
      docTitle: 'Exchange & Markets Comparator',
      description: 'Compare trading pairs, USD price variance against the reference spot, 24-hour volume, and volume share across the venues CoinLore tracks for your selected coin.',
      paletteSub: 'Trading pairs, spreads vs reference + volume share'
    }
  };

  const PRIMARY_ICON = {
    screener: 'pulse',
    ohlcv: 'download',
    signals: 'pulse',
    forecasts: 'sparkles',
    exchanges: 'layers'
  };

  const SHOW_REFRESH = {
    screener: true,
    ohlcv: true,
    signals: false,
    forecasts: false,
    exchanges: false
  };

  const TIMEFRAMES = {
    '7d': { label: '7D', days: 7, title: '7-day view', phrase: '7 days' },
    '30d': { label: '30D', days: 30, title: '30-day view', phrase: '30 days' },
    '90d': { label: '90D', days: 90, title: '90-day view', phrase: '90 days' },
    '1y': { label: '1Y', days: 365, title: '1-year view', phrase: '1 year' }
  };

  const RATING_META = {
    strong_buy: { bias: 'Bullish', label: 'Strong buy' },
    buy: { bias: 'Bullish', label: 'Buy' },
    neutral: { bias: 'Neutral', label: 'Neutral' },
    sell: { bias: 'Bearish', label: 'Sell' },
    strong_sell: { bias: 'Bearish', label: 'Strong sell' }
  };

  const SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  const ICONS = {
    search: SVG_OPEN + '<circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4.5 4.5"/></svg>',
    menu: SVG_OPEN + '<path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    close: SVG_OPEN + '<path d="m6 6 12 12M18 6 6 18"/></svg>',
    chevronDown: SVG_OPEN + '<path d="m6 9 6 6 6-6"/></svg>',
    arrowRight: SVG_OPEN + '<path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    arrowUpRight: SVG_OPEN + '<path d="M7 17 17 7M8 7h9v9"/></svg>',
    arrowDown: SVG_OPEN + '<path d="M12 5v14M6 13l6 6 6-6"/></svg>',
    refresh: SVG_OPEN + '<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg>',
    download: SVG_OPEN + '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
    chart: SVG_OPEN + '<path d="M7 4v3M7 17v3M17 3v3M17 16v5"/><rect x="5" y="7" width="4" height="10" rx="1"/><rect x="15" y="6" width="4" height="10" rx="1"/><path d="M3 21h18"/></svg>',
    pulse: SVG_OPEN + '<path d="M3 12h4l2.2-6 4.2 12 2.2-6H21"/></svg>',
    sparkles: SVG_OPEN + '<path d="m12 3 1.8 4.8L18.6 9.6l-4.8 1.8L12 16.2l-1.8-4.8L5.4 9.6l4.8-1.8L12 3Z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/></svg>',
    layers: SVG_OPEN + '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/></svg>',
    exchange: SVG_OPEN + '<path d="M4 7h15l-3-3M20 17H5l3 3"/></svg>',
    shield: SVG_OPEN + '<path d="M12 3 5 6v5c0 4.4 2.9 7.7 7 10 4.1-2.3 7-5.6 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>',
    info: SVG_OPEN + '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>',
    warning: SVG_OPEN + '<path d="M12 4 3 20h18L12 4Z"/><path d="M12 10v4M12 17h.01"/></svg>',
    check: SVG_OPEN + '<path d="m5 12 4 4L19 6"/></svg>',
    book: SVG_OPEN + '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5Z"/></svg>',
    help: SVG_OPEN + '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 1 1 4 2.2c-.9.6-1.5 1.1-1.5 2.3M12 17h.01"/></svg>',
    sort: SVG_OPEN + '<path d="m8 9 4-4 4 4M16 15l-4 4-4-4"/></svg>',
    sortAsc: SVG_OPEN + '<path d="m8 14 4-4 4 4"/></svg>',
    sortDesc: SVG_OPEN + '<path d="m8 10 4 4 4-4"/></svg>',
    target: SVG_OPEN + '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>'
  };

  function iconSvg(name) {
    return ICONS[name] || ICONS.info;
  }

  function icon(name) {
    return '<span class="icon" aria-hidden="true">' + iconSvg(name) + '</span>';
  }

  /* ========================================================================
     Demo snapshot data (illustrative, deterministic fallback)
     ======================================================================== */

  const DEMO_COINS_RAW = [
    { id: '90', symbol: 'BTC', name: 'Bitcoin', nameid: 'bitcoin', rank: 1, price: 46712.702631579, change1h: -0.21180869807268715, change24h: -0.14140892883637224, change7d: -3.4462375894075996, marketCap: 932892470775.27, volume24h: 12445809213.364952, circulatingSupply: 19970852, totalSupply: 19970852, maxSupply: 21000000 },
    { id: '80', symbol: 'ETH', name: 'Ethereum', nameid: 'ethereum', rank: 2, price: 1547.6136842105, change1h: 0.11627735253138183, change24h: 0.4627386722276873, change7d: 3.958310132026536, marketCap: 189388706154.68, volume24h: 4895060859.611366, circulatingSupply: 122374665.71823, totalSupply: 122374665.71823, maxSupply: null },
    { id: '518', symbol: 'USDT', name: 'Tether', nameid: 'tether', rank: 3, price: 0.99958871110396, change1h: -0.012963023034133334, change24h: 0.09400464343726608, change7d: -0.24171655741759543, marketCap: 173626241470.37, volume24h: 23181416960.161327, circulatingSupply: 173697681398.94968, totalSupply: 179164630051.1762, maxSupply: null },
    { id: '33285', symbol: 'USDC', name: 'USD Coin', nameid: 'usd-coin', rank: 4, price: 1.0005865056205, change1h: 0.0020500739919244587, change24h: 0.006067010104144589, change7d: 0.013683756883587144, marketCap: 74022716453.183, volume24h: 2983900742.301564, circulatingSupply: 73979327162.301, totalSupply: 73979327162.301, maxSupply: null },
    { id: '2710', symbol: 'BNB', name: 'Binance Coin', nameid: 'binance-coin', rank: 5, price: 451.55019473684, change1h: -0.1812392088343324, change24h: 0.26700770839326543, change7d: -0.9653459330130507, marketCap: 62849658216.575, volume24h: 241232713.32064664, circulatingSupply: 139186427.32, totalSupply: 139186427.32, maxSupply: 200000000 },
    { id: '58', symbol: 'XRP', name: 'XRP', nameid: 'ripple', rank: 6, price: 0.78582277777778, change1h: -0.01671088252241008, change24h: -0.05007435295338199, change7d: -0.631164739968344, marketCap: 46974317946.921, volume24h: 714538281.4720722, circulatingSupply: 59777241479, totalSupply: 99986586496, maxSupply: 100000000000 },
    { id: '48543', symbol: 'SOL', name: 'Solana', nameid: 'solana', rank: 7, price: 60.025461538462, change1h: -0.34711893850187514, change24h: 0.7987982482931179, change7d: 3.3440610825815704, marketCap: 32603148770.071, volume24h: 1203631295.956916, circulatingSupply: 543155320.57915, totalSupply: 543155320.57915, maxSupply: null },
    { id: '2713', symbol: 'TRX', name: 'TRON', nameid: 'tron', rank: 8, price: 0.28062466607428, change1h: -0.08639602395769831, change24h: -0.9521509596543554, change7d: 2.05443186358307, marketCap: 26565652493.452, volume24h: 223959886.72741088, circulatingSupply: 94666134895.323, totalSupply: 100000000000, maxSupply: null },
    { id: '148109', symbol: 'HYPE', name: 'Hyperliquid', nameid: 'hyperliquid', rank: 9, price: 66.604416666667, change1h: 0.731997807031373, change24h: 1.4944329068043924, change7d: 7.939014719356121, marketCap: 22241091637.462, volume24h: 380677113.56297857, circulatingSupply: 333928180, totalSupply: 999993930, maxSupply: 1000000000 },
    { id: '158405', symbol: 'USDe', name: 'Ethena USDe', nameid: 'ethena-usde', rank: 10, price: 1.0003712726081, change1h: -0.004115949440454364, change24h: -0.005181980889566464, change7d: 0.03594748376223477, marketCap: 14081178026.415, volume24h: 6457248.1970774, circulatingSupply: 14075952011.93, totalSupply: 14075952011.93, maxSupply: null },
    { id: '46971', symbol: 'STETH', name: 'Staked Ether', nameid: 'staked-ether', rank: 11, price: 1546.0149688178, change1h: 0.10330148805261768, change24h: 0.42905821489864804, change7d: 4.0168396726545295, marketCap: 13221048478.764, volume24h: 5336167.455412546, circulatingSupply: 8551695.1641996, totalSupply: 9106705, maxSupply: 9901295 },
    { id: '134', symbol: 'ZEC', name: 'Zcash', nameid: 'zcash', rank: 12, price: 663.75216315789, change1h: -0.8983061396068649, change24h: -0.7861721757829688, change7d: -9.28954117063096, marketCap: 10770274248.905, volume24h: 391406652.1546153, circulatingSupply: 16226349.415545, totalSupply: 16226349.415545, maxSupply: 21000000 },
    { id: '28', symbol: 'XMR', name: 'Monero', nameid: 'monero', rank: 13, price: 379.27875, change1h: -0.3631514022656631, change24h: 1.0968924098917583, change7d: 11.324099371182502, marketCap: 6996458005.89, volume24h: 33305772.53723975, circulatingSupply: 18446744.07371, totalSupply: 18446744.07371, maxSupply: null },
    { id: '65945', symbol: 'WSTETH', name: 'Wrapped stETH', nameid: 'wrapped-steth', rank: 14, price: 1936.7874541481, change1h: 0.12988929527237292, change24h: 0.46109618597536833, change7d: 3.9973670786598943, marketCap: 6073052718.4252, volume24h: 10650284.69775592, circulatingSupply: 3135632.464684, totalSupply: 3394611, maxSupply: 3458217 },
    { id: '33422', symbol: 'WBTC', name: 'Wrapped Bitcoin', nameid: 'wrapped-bitcoin', rank: 15, price: 46392.537387536, change1h: 0.030541359860842856, change24h: 0.17081400037777172, change7d: -2.3142384665555467, marketCap: 5910594833.3216, volume24h: 32043819.705598827, circulatingSupply: 127404.59964837, totalSupply: 127404.59964837, maxSupply: null },
    { id: '96901', symbol: 'WBETH', name: 'Wrapped Beacon ETH', nameid: 'wrapped-beacon-eth', rank: 16, price: 1720.2079062105, change1h: 0.10389778058657236, change24h: 0.4654187245202603, change7d: 3.945416423798524, marketCap: 5615092326.205, volume24h: 1614713.7480710722, circulatingSupply: 3264194.3137504, totalSupply: 3264194.3137504, maxSupply: 3264194.3137504 },
    { id: '2751', symbol: 'LINK', name: 'ChainLink', nameid: 'chainlink', rank: 17, price: 7.9372020402749, change1h: 0.14695106853634868, change24h: 0.7750394753908265, change7d: 9.007214476806592, marketCap: 5382216465.3944, volume24h: 91628740.8506936, circulatingSupply: 678099970.45279, totalSupply: 1000000000, maxSupply: 1000000000 },
    { id: '32417', symbol: 'DAI', name: 'Dai', nameid: 'dai', rank: 18, price: 1.0000234305615, change1h: -0.02052475584389181, change24h: -0.01971697307221629, change7d: -0.01429805435474325, marketCap: 5365508415.9293, volume24h: 20743247.845640764, circulatingSupply: 5365382702.6649, totalSupply: 5365382702.6649, maxSupply: null },
    { id: '32610', symbol: 'WETH', name: 'WETH', nameid: 'weth', rank: 19, price: 1555.677180334, change1h: 0.10839821406854722, change24h: -0.12235334201101397, change7d: 4.713928705939377, marketCap: 5250903633.2936, volume24h: 46301755.835156105, circulatingSupply: 3375317.5926469, totalSupply: 3375317.5926469, maxSupply: null },
    { id: '257', symbol: 'ADA', name: 'Cardano', nameid: 'cardano', rank: 20, price: 0.13332883333333, change1h: 0.3278322562308786, change24h: 0.5767755062393635, change7d: 6.443084292462423, marketCap: 4773232696.626, volume24h: 144246563.9555515, circulatingSupply: 35800453490.388, totalSupply: 35983607755.528, maxSupply: 45000000000 },
    { id: '89', symbol: 'XLM', name: 'Stellar', nameid: 'stellar', rank: 21, price: 0.11776111111111, change1h: -0.056319190082509726, change24h: -0.8457153398168928, change7d: -5.409469852144645, marketCap: 3814370328.5295, volume24h: 67544365.50578108, circulatingSupply: 32390746763, totalSupply: 50001786886.696, maxSupply: 50001806812 },
    { id: '2321', symbol: 'BCH', name: 'Bitcoin Cash', nameid: 'bitcoin-cash', rank: 22, price: 184.54160874627, change1h: -0.18269970093329, change24h: 1.5796943466546671, change7d: -2.064503177278602, marketCap: 3686399670.0249, volume24h: 77432278.3036637, circulatingSupply: 19975981, totalSupply: 19975981, maxSupply: 21000000 },
    { id: '1', symbol: 'LTC', name: 'Litecoin', nameid: 'litecoin', rank: 23, price: 44.052055555556, change1h: 0.28228641277819627, change24h: 2.2857629744613654, change7d: 9.460604855854115, marketCap: 3362241554.9539, volume24h: 181641203.60245806, circulatingSupply: 76324283.233471, totalSupply: 84000000, maxSupply: 84000000 },
    { id: '48563', symbol: 'NEAR', name: 'NEAR Protocol', nameid: 'near-protocol', rank: 24, price: 2.3290833333333, change1h: 0.2700272179772524, change24h: -1.0649099047350483, change7d: -8.088501279244698, marketCap: 2910974507.4507, volume24h: 191248755.58130544, circulatingSupply: 1249836992, totalSupply: 1249836992, maxSupply: 1249836992 }
  ];

  const DEMO_COINS = DEMO_COINS_RAW.map((coin) => Object.freeze(Object.assign({}, coin)));
  const DEMO_COINS_BY_ID = new Map(DEMO_COINS.map((coin) => [coin.id, coin]));

  const DEMO_EXCHANGES = [
    { id: '5', name: 'Binance', volumeUsd: 3022774314.9426203, activePairs: 911, country: 'Japan' },
    { id: '739', name: 'Websea', volumeUsd: 2346837190.4613824, activePairs: 18, country: '' },
    { id: '769', name: 'OrangeX', volumeUsd: 1887640274.0562794, activePairs: 223, country: 'Czech Republic' },
    { id: '636', name: 'Bitget', volumeUsd: 1358698902.8246002, activePairs: 351, country: '' },
    { id: '675', name: 'Bybit', volumeUsd: 1221870617.3505533, activePairs: 399, country: '' },
    { id: '725', name: 'Tapbit', volumeUsd: 1209093620.8995306, activePairs: 52, country: '' },
    { id: '721', name: 'Pionex', volumeUsd: 1184511935.9293778, activePairs: 223, country: '' },
    { id: '100', name: 'Gate', volumeUsd: 1093088863.1921322, activePairs: 1208, country: 'Global' },
    { id: '96', name: 'Kucoin', volumeUsd: 1079272171.6403663, activePairs: 699, country: 'Hong Kong' },
    { id: '504', name: 'Whitebit', volumeUsd: 819855092.4873497, activePairs: 566, country: 'Estonia' },
    { id: '723', name: 'Biconomy Exchange', volumeUsd: 800018817.6332408, activePairs: 399, country: '' },
    { id: '66', name: 'OKEX', volumeUsd: 779826485.3471017, activePairs: 507, country: 'Hong Kong' },
    { id: '763', name: 'Weex', volumeUsd: 767022170.3681273, activePairs: 249, country: 'Taiwan' },
    { id: '741', name: 'Toobit', volumeUsd: 698771568.9710025, activePairs: 504, country: '' },
    { id: '719', name: 'Hotcoin Global', volumeUsd: 698032881.8395299, activePairs: 109, country: 'Australia' },
    { id: '187', name: 'Coinbase', volumeUsd: 692340514.0303762, activePairs: 384, country: 'San Francisco, California, United States' },
    { id: '765', name: 'UZX', volumeUsd: 618130973.3558421, activePairs: 43, country: 'Cayman' },
    { id: '779', name: 'ZKE', volumeUsd: 617386972.1653659, activePairs: 175, country: 'Bahamas' },
    { id: '783', name: 'Ourbit', volumeUsd: 565404768.7043718, activePairs: 316, country: 'British Virgin Islands' },
    { id: '260', name: 'MEXC Global', volumeUsd: 552201299.9863843, activePairs: 915, country: '' },
    { id: '190', name: 'DigiFinex', volumeUsd: 549495062.0013598, activePairs: 298, country: 'Seychelles' },
    { id: '501', name: 'XT', volumeUsd: 488448664.7773514, activePairs: 437, country: 'Seychelles' }
  ];

  const DEMO_GLOBAL = {
    coins_count: 15045,
    active_markets: 23452,
    total_mcap: '1700222263225.8113',
    total_volume: '51687226942.0738',
    btc_d: '54.872642371966826',
    eth_d: '11.140082372937052',
    mcap_change: '-0.802026958589732',
    volume_change: '-27.405755042244955',
    avg_change_percent: '-0.0578866328694172'
  };

  const PALETTE_RESEARCH = [
    { id: 'guide-workflow', label: 'Inside CryptoScope: Five Modules, One Research Workflow', sub: 'Field guide · research workflow', icon: 'book', keywords: 'workflow overview methodology modules research' },
    { id: 'guide-ohlcv', label: 'How to Read OHLCV Candlesticks, Volume, and Market Cap Dominance', sub: 'Field guide · charts & market structure', icon: 'chart', keywords: 'ohlcv candles volume dominance market cap candlestick' },
    { id: 'guide-signals', label: 'Technical Indicators Explained: RSI, Moving Averages, and Support/Resistance', sub: 'Field guide · technical signals', icon: 'pulse', keywords: 'rsi macd moving average support resistance adx signals indicators' },
    { id: 'guide-forecasts', label: 'Understanding Crypto Price Forecasts and Implied Market Cap Sanity Checks', sub: 'Field guide · scenarios & valuation', icon: 'sparkles', keywords: 'forecast scenarios implied market cap conservative base bullish valuation' },
    { id: 'guide-exchanges', label: 'Evaluating Exchange Liquidity, Trading Pairs, and Spreads Before Executing', sub: 'Field guide · liquidity & execution', icon: 'exchange', keywords: 'exchange liquidity spread trading pair volume execution slippage' },
    { id: 'faq', label: 'Frequently asked questions', sub: 'FAQ · data, Demo Snapshots, disclaimers', icon: 'help', keywords: 'faq help demo snapshot api advice privacy' }
  ];

  /* ========================================================================
     State
     ======================================================================== */

  const state = {
    tool: DEFAULT_TOOL,
    coinId: DEFAULT_COIN,
    coinsById: new Map(),
    directory: null,
    directoryLive: false,
    directoryAt: 0,
    directoryPending: false,
    directoryLoading: null,
    pickerOpen: false,
    pickerQuery: '',
    paletteOpen: false,
    mobileNavOpen: false,
    seq: { screener: 0, ohlcv: 0, signals: 0, forecasts: 0, exchanges: 0 },
    screener: {
      status: 'idle', error: null, source: null, coins: [], global: null,
      syncedAt: null, fetchedAt: 0, cached: false,
      query: '', perf: 'all', tier: 'all', sortKey: 'rank', sortDir: 'asc', focusId: null
    },
    ohlcv: {
      status: 'idle', error: null, source: null, coinId: null, meta: null, candles: [],
      timeframe: '90d', chartType: 'candles', showAllRows: false, hoverIndex: null,
      fetchedAt: 0, cached: false, syncedAt: null
    },
    signals: {
      status: 'idle', error: null, source: null, coinId: null, meta: null, tech: null,
      candles: [], levels: null, stats: null, summary: null, hasCandles: false,
      fetchedAt: 0, cached: false, syncedAt: null
    },
    forecasts: {
      status: 'idle', error: null, source: null, coinId: null, meta: null, forecast: null,
      horizon: '7d', fetchedAt: 0, cached: false, syncedAt: null
    },
    exchanges: {
      status: 'idle', error: null, source: null, coinId: null, meta: null, markets: [],
      reference: NaN, directory: [], dirLive: false, dirTotal: 0, dirError: null,
      dirCached: false, dirFetchedAt: 0, view: 'markets', quote: 'all', query: '',
      sortKey: 'volume', sortDir: 'desc', dirQuery: '', dirSortKey: 'volume', dirSortDir: 'desc',
      showAllMarkets: false, showAllDir: false, fetchedAt: 0, cached: false, syncedAt: null
    }
  };

  DEMO_COINS.forEach((coin) => state.coinsById.set(coin.id, Object.assign({}, coin)));

  /* ========================================================================
     Utilities: escaping, numbers, dates, randomness
     ======================================================================== */

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function num(value, fallback) {
    const n = typeof value === 'number' ? value : parseFloat(value);
    return Number.isFinite(n) ? n : (fallback === undefined ? NaN : fallback);
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function average(values) {
    if (!values.length) return NaN;
    let sum = 0;
    for (let i = 0; i < values.length; i += 1) sum += values[i];
    return sum / values.length;
  }

  function userError(message) {
    const err = new Error(message);
    err.userMessage = true;
    return err;
  }

  function friendlyError(err) {
    if (err && err.userMessage) return err.message;
    const msg = String((err && err.message) || err || '');
    if (/abort|timeout/i.test(msg)) return 'The live request timed out before CoinLore responded.';
    if (/HTTP 429/.test(msg)) return 'The live API rate limit was reached.';
    if (/HTTP 404/.test(msg)) return 'The live API has no data for this asset.';
    if (/HTTP 5\d\d/.test(msg)) return 'The live API is temporarily unavailable.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return 'The live request could not be completed — the network or CORS policy blocked it.';
    if (/^No |^The model |empty|unavailable/i.test(msg)) return msg;
    return 'The live API did not return usable data.';
  }

  function fmtPrice(value) {
    const v = Number(value);
    if (!Number.isFinite(v)) return '—';
    const a = Math.abs(v);
    if (a === 0) return '$0.00';
    if (a >= 1000) return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (a >= 1) return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
    if (a >= 0.01) return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 6 });
    if (a >= 1e-8) return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 8, maximumFractionDigits: 10 });
    return '$' + v.toExponential(3);
  }

  function fmtSignedPrice(value) {
    const v = Number(value);
    if (!Number.isFinite(v)) return '—';
    if (v < 0) return '-' + fmtPrice(Math.abs(v));
    if (v > 0) return '+' + fmtPrice(v);
    return fmtPrice(0);
  }

  function fmtAxisPrice(value) {
    const v = Number(value);
    if (!Number.isFinite(v)) return '';
    const a = Math.abs(v);
    if (a >= 1000) return v.toLocaleString('en-US', { maximumFractionDigits: 0 });
    if (a >= 100) return v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    if (a >= 1) return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (a >= 0.01) return v.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
    if (a >= 0.0001) return v.toLocaleString('en-US', { minimumFractionDigits: 6, maximumFractionDigits: 6 });
    return v.toFixed(8);
  }

  function fmtCompactUsd(value) {
    const v = Number(value);
    if (!Number.isFinite(v)) return '—';
    const a = Math.abs(v);
    const sign = v < 0 ? '-' : '';
    if (a >= 1e12) return sign + '$' + (a / 1e12).toFixed(2) + 'T';
    if (a >= 1e9) return sign + '$' + (a / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return sign + '$' + (a / 1e6).toFixed(2) + 'M';
    if (a >= 1e3) return sign + '$' + (a / 1e3).toFixed(1) + 'K';
    return sign + '$' + a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fmtNumber(value, digits) {
    const v = Number(value);
    if (!Number.isFinite(v)) return '—';
    return v.toLocaleString('en-US', { minimumFractionDigits: digits || 0, maximumFractionDigits: digits === undefined ? 0 : digits });
  }

  function fmtSupply(value) {
    const v = Number(value);
    if (!Number.isFinite(v) || v <= 0) return '—';
    if (v >= 1e12) return (v / 1e12).toFixed(2) + 'T';
    if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B';
    if (v >= 1e6) return (v / 1e6).toFixed(2) + 'M';
    if (v >= 1e3) return (v / 1e3).toFixed(2) + 'K';
    return v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  function fmtPct(value, digits, signed) {
    const v = Number(value);
    if (!Number.isFinite(v)) return '—';
    const d = digits === undefined ? 2 : digits;
    const abs = Math.abs(v);
    let text = abs.toFixed(d);
    if (abs !== 0 && abs < Math.pow(10, -d)) text = abs.toFixed(d + 2);
    const sign = (signed === false) ? '' : (v > 0 ? '+' : v < 0 ? '-' : '');
    return sign + text + '%';
  }

  function changeDigits(v) {
    return Math.abs(v) < 0.01 && v !== 0 ? 4 : 2;
  }

  function deltaBadge(value) {
    const v = Number(value);
    if (!Number.isFinite(v)) return '<span class="delta-badge flat">—</span>';
    const cls = v > 0 ? 'up' : v < 0 ? 'down' : 'flat';
    const arrow = cls === 'up' ? '▲' : cls === 'down' ? '▼' : '•';
    return '<span class="delta-badge ' + cls + '"><span class="delta-arrow" aria-hidden="true">' + arrow + '</span>' + fmtPct(v, changeDigits(v)) + '</span>';
  }

  function fmtBps(bps, signed) {
    const v = Number(bps);
    if (!Number.isFinite(v)) return '—';
    const abs = Math.abs(v);
    const text = abs >= 1000 ? abs.toLocaleString('en-US', { maximumFractionDigits: 0 }) : abs.toFixed(1);
    const sign = signed === false ? '' : (v > 0 ? '+' : v < 0 ? '-' : '');
    return sign + text + ' bps';
  }

  function fmtSpreadPct(value) {
    const v = Number(value);
    if (!Number.isFinite(v)) return '—';
    const abs = Math.abs(v);
    const digits = abs >= 0.01 ? 3 : abs >= 0.0001 ? 4 : 5;
    return fmtPct(v, digits);
  }

  function fmtRr(value) {
    const v = Number(value);
    if (!Number.isFinite(v)) return '—';
    return (v >= 10 ? v.toFixed(1) : v.toFixed(2)) + ' : 1';
  }

  const DATE_SHORT_FMT = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const TIME_UTC_FMT = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' });
  const MONTH_SHORT_FMT = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' });

  function toDate(value) {
    if (value instanceof Date) return value;
    if (typeof value === 'number') return new Date(value < 1e12 ? value * 1000 : value);
    const d = new Date(value);
    return d;
  }

  function fmtDateShort(value) {
    const d = toDate(value);
    if (!d || !Number.isFinite(d.getTime())) return '—';
    return DATE_SHORT_FMT.format(d);
  }

  function fmtTimeUTC(value) {
    const d = toDate(value);
    if (!d || !Number.isFinite(d.getTime())) return '—';
    return TIME_UTC_FMT.format(d) + ' UTC';
  }

  function fmtDateTimeUTC(value) {
    const d = toDate(value);
    if (!d || !Number.isFinite(d.getTime())) return '—';
    return DATE_SHORT_FMT.format(d) + ' · ' + TIME_UTC_FMT.format(d) + ' UTC';
  }

  function fmtChartDate(ms, longRange) {
    const d = new Date(ms);
    if (!Number.isFinite(d.getTime())) return '';
    if (longRange) {
      const month = d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' });
      return month + ' ’' + String(d.getUTCFullYear()).slice(-2);
    }
    return MONTH_SHORT_FMT.format(d);
  }

  function fmtIsoDate(ms) {
    const d = new Date(ms);
    if (!Number.isFinite(d.getTime())) return '';
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }

  function timeAgo(ts) {
    const diff = Math.max(0, Math.round((Date.now() - Number(ts)) / 1000));
    if (!Number.isFinite(diff)) return '';
    if (diff < 5) return 'just now';
    if (diff < 60) return diff + 's ago';
    if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
    if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
    return Math.floor(diff / 86400) + 'd ago';
  }

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function gaussian(rng) {
    let u = 0;
    let v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function coinAvatar(symbol, size) {
    const raw = String(symbol == null ? '?' : symbol).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const text = raw.length > 4 ? raw.slice(0, 3) + '…' : (raw || '?');
    const cls = size === 'sm' ? ' coin-avatar-sm' : size === 'lg' ? ' coin-avatar-lg' : size === 'xs' ? ' coin-avatar-xs' : '';
    return '<span class="coin-avatar' + cls + '" aria-hidden="true">' + esc(text) + '</span>';
  }

  function venueMonogram(name) {
    const clean = String(name || '?').replace(/[^A-Za-z0-9 ]/g, ' ').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    let text = '';
    if (parts.length >= 2) text = parts[0][0] + parts[1][0];
    else text = (parts[0] || '?').slice(0, 2);
    return text.toUpperCase();
  }

  function joinWithAnd(parts) {
    if (!parts.length) return '';
    if (parts.length === 1) return parts[0];
    if (parts.length === 2) return parts[0] + ' and ' + parts[1];
    return parts.slice(0, -1).join(', ') + ', and ' + parts[parts.length - 1];
  }

  function setHtml(el, html) {
    if (el) el.innerHTML = html;
  }

  /* ========================================================================
     Cache & API access
     ======================================================================== */

  const memoryCache = new Map();

  function cacheGet(key) {
    let entry = memoryCache.get(key);
    if (!entry) {
      try {
        const raw = window.localStorage.getItem(CACHE_PREFIX + key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.savedAt === 'number' && parsed.value) {
            entry = parsed;
            memoryCache.set(key, entry);
          }
        }
      } catch (err) {
        entry = null;
      }
    }
    return entry || null;
  }

  function cacheSet(key, value) {
    const entry = { savedAt: Date.now(), value };
    memoryCache.set(key, entry);
    try {
      window.localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
    } catch (err) {
      /* Storage may be full or blocked; memory cache still works. */
    }
  }

  async function apiGet(path, options) {
    const opts = options || {};
    const key = opts.key;
    const ttl = opts.ttl || 90000;
    const force = !!opts.force;
    if (!force && key) {
      const cached = cacheGet(key);
      if (cached && Date.now() - cached.savedAt <= ttl) {
        return { json: cached.value, fetchedAt: cached.savedAt, cacheHit: true };
      }
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), API_TIMEOUT);
    try {
      const response = await fetch(API_BASE + path, {
        method: 'GET',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      if (!response.ok) {
        const err = new Error('HTTP ' + response.status);
        err.status = response.status;
        throw err;
      }
      const json = await response.json();
      if (key) cacheSet(key, json);
      return { json, fetchedAt: Date.now(), cacheHit: false };
    } finally {
      window.clearTimeout(timer);
    }
  }

  /* ========================================================================
     Normalizers & coin registry
     ======================================================================== */

  function normalizeCoin(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = raw.id == null ? '' : String(raw.id);
    const symbol = String(raw.symbol || '').toUpperCase();
    if (!id || !symbol) return null;
    const price = num(raw.price_usd !== undefined ? raw.price_usd : raw.price, NaN);
    const supply = num(raw.circulating_supply !== undefined ? raw.circulating_supply : raw.csupply, NaN);
    const marketCap = num(raw.market_cap_usd !== undefined ? raw.market_cap_usd : raw.marketCap, NaN);
    const volume = raw.volume_24h_usd !== undefined ? raw.volume_24h_usd : (raw.volume24h !== undefined ? raw.volume24h : raw.volume24h_usd);
    return {
      id,
      symbol,
      name: String(raw.name || symbol),
      nameid: String(raw.nameid || ''),
      rank: num(raw.rank, 9999),
      price,
      change1h: num(raw.percent_change_1h !== undefined ? raw.percent_change_1h : raw.change1h, 0),
      change24h: num(raw.percent_change_24h !== undefined ? raw.percent_change_24h : raw.change24h, 0),
      change7d: num(raw.percent_change_7d !== undefined ? raw.percent_change_7d : raw.change7d, 0),
      marketCap: Number.isFinite(marketCap) && marketCap > 0 ? marketCap : (Number.isFinite(price) && Number.isFinite(supply) && supply > 0 ? price * supply : 0),
      volume24h: num(volume, 0),
      circulatingSupply: Number.isFinite(supply) && supply > 0 ? supply : NaN,
      totalSupply: num(raw.total_supply !== undefined ? raw.total_supply : raw.totalSupply, NaN),
      maxSupply: num(raw.max_supply !== undefined ? raw.max_supply : raw.maxSupply, NaN)
    };
  }

  function normalizeGlobal(raw) {
    if (!raw || typeof raw !== 'object') return null;
    return {
      coinsCount: num(raw.coins_count, 0),
      activeMarkets: num(raw.active_markets, 0),
      totalMcap: num(raw.total_mcap, 0),
      totalVolume: num(raw.total_volume, 0),
      btcDominance: num(raw.btc_d, 0),
      ethDominance: num(raw.eth_d, 0),
      mcapChange: num(raw.mcap_change, 0),
      volumeChange: num(raw.volume_change, 0),
      avgChangePercent: num(raw.avg_change_percent, 0)
    };
  }

  function normalizeExchanges(data) {
    if (!Array.isArray(data)) return [];
    return data.map((item) => {
      if (!item || !item.name) return null;
      return {
        id: item.id == null ? '' : String(item.id),
        name: String(item.name),
        volumeUsd: num(item.volume_usd !== undefined ? item.volume_usd : item.volumeUsd, 0),
        activePairs: num(item.active_pairs !== undefined ? item.active_pairs : item.activePairs, 0),
        country: String(item.country || '')
      };
    }).filter(Boolean).sort((a, b) => b.volumeUsd - a.volumeUsd);
  }

  function normalizeMarkets(data) {
    if (!Array.isArray(data)) return [];
    return data.map((item) => {
      if (!item) return null;
      const priceUsd = num(item.price_usd, NaN);
      const volumeUsd = num(item.volume_usd !== undefined ? item.volume_usd : item.volume, 0);
      if (!item.name || !(priceUsd > 0)) return null;
      const base = String(item.base || '');
      const quote = String(item.quote || '');
      return {
        exchange: String(item.name),
        base,
        quote,
        pair: base && quote ? base + '/' + quote : (base || quote || '—'),
        price: num(item.price, NaN),
        priceUsd,
        volume: num(item.volume, 0),
        volumeUsd: Number.isFinite(volumeUsd) && volumeUsd > 0 ? volumeUsd : 0,
        time: item.time || null
      };
    }).filter(Boolean).sort((a, b) => b.volumeUsd - a.volumeUsd);
  }

  function normalizeCandles(data) {
    if (!Array.isArray(data)) return [];
    return data.map((raw) => {
      if (!raw) return null;
      const t = Date.parse(raw.time);
      let open = num(raw.open, NaN);
      let high = num(raw.high, NaN);
      let low = num(raw.low, NaN);
      let close = num(raw.close, NaN);
      const volume = num(raw.volume, 0);
      if (!Number.isFinite(t) || !(open > 0) || !(high > 0) || !(low > 0) || !(close > 0)) return null;
      high = Math.max(high, open, close);
      low = Math.min(low, open, close);
      if (!(low > 0)) return null;
      return {
        t,
        time: raw.time,
        open,
        high,
        low,
        close,
        volume: Number.isFinite(volume) && volume >= 0 ? volume : 0,
        rawOpen: raw.open !== undefined ? String(raw.open) : String(open),
        rawHigh: raw.high !== undefined ? String(raw.high) : String(high),
        rawLow: raw.low !== undefined ? String(raw.low) : String(low),
        rawClose: raw.close !== undefined ? String(raw.close) : String(close),
        rawVolume: raw.volume !== undefined ? String(raw.volume) : String(volume)
      };
    }).filter(Boolean).sort((a, b) => a.t - b.t);
  }

  function parseApiTimestamp(value) {
    const n = num(value, NaN);
    if (!Number.isFinite(n) || n <= 0) {
      if (typeof value === 'string') {
        const parsed = Date.parse(value);
        return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
      }
      return null;
    }
    return new Date(n < 1e12 ? n * 1000 : n).toISOString();
  }

  function normalizeTechnicals(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const root = raw.data && !raw.rating ? raw.data : raw;
    const ind = root.indicators || {};
    const sig = root.signals || {};
    return {
      id: root.id == null ? '' : String(root.id),
      interval: root.interval || '1d',
      rating: String(root.rating || '').toLowerCase().trim().replace(/[\s-]+/g, '_'),
      signals: {
        bullish: num(sig.bullish, 0),
        neutral: num(sig.neutral, 0),
        bearish: num(sig.bearish, 0)
      },
      indicators: {
        rsi14: num(ind.rsi_14, NaN),
        macd: num(ind.macd, NaN),
        macdSignal: num(ind.macd_signal, NaN),
        sma50: num(ind.sma_50, NaN),
        sma200: num(ind.sma_200, NaN),
        ema20: num(ind.ema_20, NaN),
        adx14: num(ind.adx_14, NaN)
      },
      updatedAt: parseApiTimestamp(root.updated_at),
      computed: false
    };
  }

  function registerCoin(coin) {
    if (!coin || !coin.id || !coin.symbol) return;
    state.coinsById.set(String(coin.id), Object.assign({}, coin));
  }

  function registerCoins(list) {
    if (!Array.isArray(list)) return;
    list.forEach(registerCoin);
  }

  function getCoinMeta(id) {
    const key = String(id);
    const found = state.coinsById.get(key);
    if (found) return Object.assign({}, found);
    return {
      id: key, symbol: 'COIN', name: 'Asset #' + key, nameid: '', rank: 0,
      price: NaN, change1h: 0, change24h: 0, change7d: 0, marketCap: 0, volume24h: 0,
      circulatingSupply: NaN, totalSupply: NaN, maxSupply: NaN
    };
  }

  /* ========================================================================
     Lazy directory loading
     ======================================================================== */

  async function loadDirectory(force) {
    if (!force && state.directory && Date.now() - state.directoryAt < DIRECTORY_TTL) return state.directory;
    if (state.directoryLoading) return state.directoryLoading;
    state.directoryPending = true;
    state.directoryLoading = (async () => {
      try {
        const res = await apiGet('tickers/?start=0&limit=100', { key: 'tickers100', ttl: TTL.tickers, force: !!force });
        const list = (res.json && Array.isArray(res.json.data) ? res.json.data : []).map(normalizeCoin).filter((c) => c && c.price > 0);
        if (!list.length) throw new Error('Empty directory');
        state.directory = list;
        state.directoryLive = true;
        state.directoryAt = Date.now();
        registerCoins(list);
      } catch (err) {
        state.directory = DEMO_COINS.map((coin) => Object.assign({}, coin));
        state.directoryLive = false;
        state.directoryAt = Date.now();
      } finally {
        state.directoryPending = false;
        state.directoryLoading = null;
      }
      return state.directory;
    })();
    return state.directoryLoading;
  }

  function getPickerCoins() {
    const current = getCoinMeta(state.coinId);
    const source = (state.directory && state.directory.length) ? state.directory : DEMO_COINS;
    const map = new Map();
    if (current && current.id) map.set(current.id, current);
    source.forEach((coin) => {
      if (!map.has(coin.id)) map.set(coin.id, coin);
    });
    return Array.from(map.values());
  }

  /* ========================================================================
     Source metadata helpers
     ======================================================================== */

  function liveSourceNote(snap) {
    const parts = [];
    parts.push(snap.cached ? 'Cached ' + timeAgo(snap.fetchedAt) : 'CoinLore v2');
    if (snap.syncedAt) parts.push('Synced ' + fmtTimeUTC(snap.syncedAt));
    return parts.join(' · ');
  }

  function sourcePillHTML(status, note) {
    const labels = { live: 'Live API', demo: 'Demo Snapshot', loading: 'Syncing live feed' };
    const cls = status === 'demo' ? 'demo' : status === 'loading' ? 'loading' : 'live';
    return '<span class="status-pill status-' + cls + '"><span class="status-dot" aria-hidden="true"></span>' + (labels[status] || labels.loading) + '</span>' +
      (note ? '<span class="source-note">' + esc(note) + '</span>' : '');
  }

  function feedAlertHTML(snap) {
    if (!snap || !snap.error || snap.source !== 'demo') return '';
    return '<div class="feed-alert" role="status">' + icon('warning') +
      '<div><strong>Live feed unavailable.</strong> ' + esc(snap.error) +
      ' Showing a clearly labelled demo snapshot so every screen stays usable — these figures are illustrative, not live.</div></div>';
  }

  function currentSupply(meta) {
    if (meta && Number.isFinite(meta.circulatingSupply) && meta.circulatingSupply > 0) return meta.circulatingSupply;
    if (meta && Number.isFinite(meta.marketCap) && meta.marketCap > 0 && Number.isFinite(meta.price) && meta.price > 0) return meta.marketCap / meta.price;
    return NaN;
  }

  /* ========================================================================
     DEMO dataset builders (deterministic when live endpoints are unavailable)
     ======================================================================== */

  const demoCandleCache = new Map();

  function roundToPrecision(value, digits) {
    return Number(Number(value).toPrecision(digits || 10));
  }

  function buildDemoCandles(meta) {
    const key = String(meta.id) + ':' + (Number.isFinite(meta.price) ? meta.price : 'na');
    if (demoCandleCache.has(key)) return demoCandleCache.get(key).map((c) => Object.assign({}, c));

    const rng = mulberry32(hashString('cryptoscope-candles-' + meta.id + '-' + meta.symbol));
    const days = 365;
    const basePrice = Number.isFinite(meta.price) && meta.price > 0 ? meta.price : 100;
    const dailyVol = clamp(0.018 + Math.abs(meta.change7d || 0) / 100 * 0.24 + (meta.rank > 20 ? 0.012 : 0.004) + (meta.rank > 50 ? 0.01 : 0), 0.02, 0.062);

    const rawReturns = [];
    let regimeDrift = 0;
    for (let i = 0; i < days; i += 1) {
      if (i % 42 === 0) regimeDrift = (rng() - 0.48) * 0.0034;
      rawReturns.push(clamp(regimeDrift + gaussian(rng) * dailyVol * 0.86, -0.16, 0.16));
    }
    const rawSum = rawReturns.reduce((sum, r) => sum + r, 0);
    const targetLog = (rng() - 0.44) * 1.3;
    const adjust = (targetLog - rawSum) / days;
    const path = [1];
    for (let i = 0; i < days; i += 1) {
      path.push(path[path.length - 1] * Math.exp(rawReturns[i] + adjust));
    }
    const scale = basePrice / path[days];
    const baseVolume = Number.isFinite(meta.volume24h) && meta.volume24h > 0 ? meta.volume24h : basePrice * 1e6;
    const end = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()) - 86400000;
    const start = end - (days - 1) * 86400000;

    const candles = [];
    for (let i = 0; i < days; i += 1) {
      const open = path[i] * scale * (1 + gaussian(rng) * dailyVol * 0.14);
      const close = path[i + 1] * scale;
      const hi = Math.max(open, close) * (1 + Math.abs(gaussian(rng)) * dailyVol * 0.46);
      const lo = Math.min(open, close) * (1 - Math.abs(gaussian(rng)) * dailyVol * 0.46);
      const move = Math.abs(close / open - 1);
      const volume = Math.round(baseVolume * Math.exp(gaussian(rng) * 0.22 + move * 10 - 0.1));
      const t = start + i * 86400000;
      const o = roundToPrecision(open, 10);
      const h = roundToPrecision(Math.max(hi, open, close), 10);
      const l = roundToPrecision(Math.max(Math.min(lo, open, close), 1e-12), 10);
      const c = roundToPrecision(close, 10);
      const v = Math.max(1, volume);
      candles.push({
        t, time: new Date(t).toISOString(), open: o, high: h, low: l, close: c, volume: v,
        rawOpen: String(o), rawHigh: String(h), rawLow: String(l), rawClose: String(c), rawVolume: String(v)
      });
    }
    demoCandleCache.set(key, candles);
    return candles.map((c) => Object.assign({}, c));
  }

  function buildDemoMarkets(meta) {
    const rng = mulberry32(hashString('cryptoscope-markets-' + meta.id + '-' + meta.symbol));
    const price = Number.isFinite(meta.price) && meta.price > 0 ? meta.price : 100;
    const baseVolume = Number.isFinite(meta.volume24h) && meta.volume24h > 0 ? meta.volume24h : 1e8;
    const venues = DEMO_EXCHANGES.slice(0, 20);
    const quotes = ['USDT', 'USDT', 'USDT', 'USDT', 'USDC', 'USD', 'USDT', 'USDT', 'USDC', 'USD', 'USDT', 'USDT', 'USDT', 'USDT', 'USDT', 'USDT', 'USDT', 'USDT', 'USDT', 'USDT'];
    const rawWeights = venues.map((v, i) => (1 / (i + 1.4)) * (0.85 + rng() * 0.3));
    const weightSum = rawWeights.reduce((s, w) => s + w, 0);
    const nowIso = new Date().toISOString();
    return venues.map((venue, i) => {
      const quote = quotes[i % quotes.length];
      const quoteBias = quote === 'USD' ? -2.2 : quote === 'USDC' ? 1.4 : 0;
      const devBps = clamp(gaussian(rng) * 5.5 + quoteBias, -45, 45);
      const priceUsd = roundToPrecision(price * (1 + devBps / 10000), 10);
      const fiatFactor = quote === 'USD' ? 1 : quote === 'USDC' ? 0.9998 : 1.0004;
      const volumeUsd = Math.round(baseVolume * (rawWeights[i] / weightSum) * (0.9 + rng() * 0.2));
      return {
        exchange: venue.name, base: meta.symbol, quote, pair: meta.symbol + '/' + quote,
        price: roundToPrecision(priceUsd * fiatFactor, 10), priceUsd, volume: baseVolume > 0 ? volumeUsd / priceUsd : 0,
        volumeUsd, time: nowIso
      };
    }).sort((a, b) => b.volumeUsd - a.volumeUsd);
  }

  function buildDemoForecast(meta, candles) {
    const series = candles && candles.length ? candles : buildDemoCandles(meta);
    const closes = series.map((c) => c.close);
    const price = Number.isFinite(meta.price) && meta.price > 0 ? meta.price : closes[closes.length - 1];
    const tech = computeTechnicalsFromCandles(series);
    const ind = tech.indicators;
    const rng = mulberry32(hashString('cryptoscope-forecast-' + meta.id + '-' + meta.symbol));
    const atr14 = atrCalc(series, 14);
    const sigmaDaily = clamp((Number.isFinite(atr14) ? atr14 / price : 0.03) * 0.95, 0.015, 0.06);
    const sigma7 = sigmaDaily * Math.sqrt(7);
    const trendBias = (price > (ind.sma50 || price) ? 0.018 : -0.018) + ((50 - (Number.isFinite(ind.rsi14) ? ind.rsi14 : 50)) / 100) * 0.045;
    const drift7 = clamp(trendBias + (rng() - 0.5) * 0.035, -0.14, 0.16);
    const sevenDay = price * (1 + drift7);
    const low = Math.min(price * (1 - 1.05 * sigma7), sevenDay * (1 - 0.8 * sigma7));
    const high = Math.max(price * (1 + 1.38 * sigma7), sevenDay * (1 + 0.9 * sigma7));
    const tomorrow = price * (1 + drift7 / 7 + (rng() - 0.5) * sigmaDaily * 0.25);
    const currentYear = new Date().getUTCFullYear();
    const baseGrowth = clamp((meta.rank <= 5 ? 1.15 : meta.rank <= 20 ? 1.17 : 1.19) + (rng() - 0.5) * 0.03, 1.08, 1.26);
    const phase = rng() * Math.PI * 2;
    const longTerm = {};
    for (let y = currentYear + 1; y <= currentYear + 15; y += 1) {
      const years = y - currentYear;
      const cycle = 1 + 0.16 * Math.sin(years * 1.05 + phase);
      longTerm[String(y)] = roundToPrecision(price * Math.pow(baseGrowth, years) * cycle, 8);
    }
    return {
      coinId: String(meta.id), symbol: meta.symbol, currency: 'USD',
      tomorrow: roundToPrecision(tomorrow, 10), sevenDay: roundToPrecision(sevenDay, 10),
      low: roundToPrecision(Math.max(low, price * 0.05), 10), high: roundToPrecision(high, 10),
      longTerm, modelVersion: 'CryptoScope demo model', generatedAt: null, disclaimer: 'Illustrative demo scenarios — not live model output.'
    };
  }

  /* ========================================================================
     Technical analytics (used for demo fallback, levels, volatility, risk)
     ======================================================================== */

  function sma(values, period) {
    if (!Array.isArray(values) || values.length < period) return NaN;
    return average(values.slice(values.length - period));
  }

  function emaFull(values, period) {
    const out = new Array(values.length).fill(NaN);
    if (values.length < period) return out;
    const k = 2 / (period + 1);
    let prev = average(values.slice(0, period));
    out[period - 1] = prev;
    for (let i = period; i < values.length; i += 1) {
      prev = values[i] * k + prev * (1 - k);
      out[i] = prev;
    }
    return out;
  }

  function ema(values, period) {
    const out = emaFull(values, period);
    return out[out.length - 1];
  }

  function rsiCalc(closes, period) {
    const p = period || 14;
    if (!Array.isArray(closes) || closes.length <= p) return NaN;
    let gain = 0;
    let loss = 0;
    for (let i = 1; i <= p; i += 1) {
      const d = closes[i] - closes[i - 1];
      if (d >= 0) gain += d; else loss -= d;
    }
    let avgGain = gain / p;
    let avgLoss = loss / p;
    for (let i = p + 1; i < closes.length; i += 1) {
      const d = closes[i] - closes[i - 1];
      const g = d > 0 ? d : 0;
      const l = d < 0 ? -d : 0;
      avgGain = (avgGain * (p - 1) + g) / p;
      avgLoss = (avgLoss * (p - 1) + l) / p;
    }
    if (avgLoss === 0) return 100;
    if (avgGain === 0) return 0;
    const rs = avgGain / avgLoss;
    return 100 - 100 / (1 + rs);
  }

  function macdCalc(closes) {
    const e12 = emaFull(closes, 12);
    const e26 = emaFull(closes, 26);
    const macdSeries = closes.map((_, i) => (Number.isFinite(e12[i]) && Number.isFinite(e26[i]) ? e12[i] - e26[i] : NaN));
    const firstIdx = macdSeries.findIndex((v) => Number.isFinite(v));
    if (firstIdx < 0) return { macd: NaN, signal: NaN };
    const dense = macdSeries.slice(firstIdx);
    const sigDense = emaFull(dense, 9);
    const macd = dense[dense.length - 1];
    const signal = sigDense[sigDense.length - 1];
    return { macd, signal };
  }

  function atrCalc(candles, period) {
    const p = period || 14;
    if (!Array.isArray(candles) || candles.length < 2) return NaN;
    const start = Math.max(1, candles.length - p);
    const trs = [];
    for (let i = start; i < candles.length; i += 1) {
      const c = candles[i];
      const prev = candles[i - 1];
      trs.push(Math.max(c.high - c.low, Math.abs(c.high - prev.close), Math.abs(c.low - prev.close)));
    }
    return trs.length ? average(trs) : NaN;
  }

  function adxCalc(candles, period) {
    const p = period || 14;
    if (!Array.isArray(candles) || candles.length < p * 2 + 2) return NaN;
    const tr = [];
    const plusDM = [];
    const minusDM = [];
    for (let i = 1; i < candles.length; i += 1) {
      const c = candles[i];
      const prev = candles[i - 1];
      const up = c.high - prev.high;
      const down = prev.low - c.low;
      plusDM.push(up > down && up > 0 ? up : 0);
      minusDM.push(down > up && down > 0 ? down : 0);
      tr.push(Math.max(c.high - c.low, Math.abs(c.high - prev.close), Math.abs(c.low - prev.close)));
    }
    let atrS = average(tr.slice(0, p));
    let plusS = average(plusDM.slice(0, p));
    let minusS = average(minusDM.slice(0, p));
    const dxs = [];
    for (let i = p; i < tr.length; i += 1) {
      atrS = (atrS * (p - 1) + tr[i]) / p;
      plusS = (plusS * (p - 1) + plusDM[i]) / p;
      minusS = (minusS * (p - 1) + minusDM[i]) / p;
      const pdi = atrS > 0 ? (100 * plusS) / atrS : 0;
      const mdi = atrS > 0 ? (100 * minusS) / atrS : 0;
      dxs.push((pdi + mdi) === 0 ? 0 : (100 * Math.abs(pdi - mdi)) / (pdi + mdi));
    }
    if (dxs.length < p) return NaN;
    let adxVal = average(dxs.slice(0, p));
    for (let i = p; i < dxs.length; i += 1) {
      adxVal = (adxVal * (p - 1) + dxs[i]) / p;
    }
    return adxVal;
  }

  function realizedVol(candles, lookback) {
    const lb = lookback || 30;
    if (!Array.isArray(candles) || candles.length < 8) return NaN;
    const slice = candles.slice(Math.max(0, candles.length - lb - 1));
    const returns = [];
    for (let i = 1; i < slice.length; i += 1) {
      if (slice[i - 1].close > 0 && slice[i].close > 0) returns.push(Math.log(slice[i].close / slice[i - 1].close));
    }
    if (returns.length < 5) return NaN;
    const mean = average(returns);
    let variance = 0;
    for (let i = 0; i < returns.length; i += 1) variance += Math.pow(returns[i] - mean, 2);
    variance /= (returns.length - 1);
    return Math.sqrt(variance) * Math.sqrt(365) * 100;
  }

  function ratingKey(rating) {
    const r = String(rating || '').toLowerCase().trim().replace(/[\s-]+/g, '_');
    if (RATING_META[r]) return r;
    if (r.indexOf('strong') >= 0 && r.indexOf('buy') >= 0) return 'strong_buy';
    if (r.indexOf('buy') >= 0) return 'buy';
    if (r.indexOf('strong') >= 0 && r.indexOf('sell') >= 0) return 'strong_sell';
    if (r.indexOf('sell') >= 0) return 'sell';
    return 'neutral';
  }

  function computeTechnicalsFromCandles(candles) {
    const closes = candles.map((c) => c.close);
    const price = closes[closes.length - 1];
    const rsi14 = rsiCalc(closes, 14);
    const sma50 = sma(closes, 50);
    const sma200 = sma(closes, 200);
    const ema20 = ema(closes, 20);
    const macdInfo = macdCalc(closes);
    const adx14 = adxCalc(candles, 14);
    const macd = macdInfo.macd;
    const macdSignal = macdInfo.signal;

    const votes = [];
    function vote(diff, neutralBand) {
      if (!Number.isFinite(diff)) return 'neutral';
      if (Math.abs(diff) <= neutralBand) return 'neutral';
      return diff > 0 ? 'bullish' : 'bearish';
    }
    votes.push(Number.isFinite(ema20) ? vote(price - ema20, price * 0.004) : 'neutral');
    votes.push(Number.isFinite(sma50) ? vote(price - sma50, price * 0.004) : 'neutral');
    votes.push(Number.isFinite(sma200) ? vote(price - sma200, price * 0.004) : 'neutral');
    votes.push((Number.isFinite(macd) && Number.isFinite(macdSignal)) ? vote(macd - macdSignal, price * 0.0006) : 'neutral');
    votes.push(Number.isFinite(macd) ? vote(macd, price * 0.0012) : 'neutral');
    votes.push(Number.isFinite(rsi14) ? (rsi14 > 53 ? 'bullish' : rsi14 < 47 ? 'bearish' : 'neutral') : 'neutral');
    votes.push((Number.isFinite(sma50) && Number.isFinite(sma200)) ? vote(sma50 - sma200, price * 0.004) : 'neutral');

    const counts = { bullish: 0, neutral: 0, bearish: 0 };
    let score = 0;
    votes.forEach((v) => {
      counts[v] += 1;
      if (v === 'bullish') score += 1;
      else if (v === 'bearish') score -= 1;
    });
    let rating = 'neutral';
    if (score >= 5) rating = 'strong_buy';
    else if (score >= 2) rating = 'buy';
    else if (score <= -5) rating = 'strong_sell';
    else if (score <= -2) rating = 'sell';

    return {
      id: null, interval: '1d', rating, signals: counts,
      indicators: { rsi14, macd, macdSignal, sma50, sma200, ema20, adx14 },
      updatedAt: null, computed: true
    };
  }

  function computeLevels(candles, price) {
    const n = candles.length;
    const atrVal = Number.isFinite(atrCalc(candles, 14)) ? atrCalc(candles, 14) : price * 0.025;
    const lows = [];
    const highs = [];
    [14, 30, 60, 90, 180, 365].forEach((w) => {
      if (n < w) return;
      const seg = candles.slice(-w);
      let lo = Infinity;
      let hi = -Infinity;
      seg.forEach((c) => {
        if (c.low < lo) lo = c.low;
        if (c.high > hi) hi = c.high;
      });
      lows.push({ price: lo, label: w + '-day low' });
      highs.push({ price: hi, label: w + '-day high' });
    });

    function pick(candidates, side) {
      const isSupport = side === 'support';
      const sorted = candidates
        .filter((c) => (isSupport ? c.price < price * 0.997 : c.price > price * 1.003) && c.price > 0)
        .sort((a, b) => (isSupport ? b.price - a.price : a.price - b.price));
      const out = [];
      sorted.forEach((c) => {
        if (out.length >= 2) return;
        if (out.every((o) => Math.abs(o.price - c.price) / price > 0.015)) out.push({ price: c.price, label: c.label });
      });
      let step = 1;
      while (out.length < 2 && step < 12) {
        const raw = isSupport ? price - atrVal * (step + out.length) : price + atrVal * (step + out.length);
        const levelPrice = isSupport ? Math.max(raw, price * 0.05) : raw;
        if (out.every((o) => Math.abs(o.price - levelPrice) / price > 0.012)) {
          out.push({ price: levelPrice, label: 'ATR(14) band' });
        }
        step += 1;
      }
      while (out.length < 2) {
        out.push({ price: isSupport ? price * (0.94 - out.length * 0.04) : price * (1.06 + out.length * 0.05), label: 'Volatility band' });
      }
      return out;
    }

    return {
      supports: pick(lows, 'support'),
      resistances: pick(highs, 'resistance'),
      source: 'candles',
      atr14: atrVal
    };
  }

  function deriveLevelsFromTech(tech, price) {
    const ind = (tech && tech.indicators) || {};
    const candidates = [
      { price: ind.ema20, label: '20-day EMA' },
      { price: ind.sma50, label: '50-day SMA' },
      { price: ind.sma200, label: '200-day SMA' }
    ].filter((c) => Number.isFinite(c.price) && c.price > 0);

    function pick(side) {
      const isSupport = side === 'support';
      const sorted = candidates
        .filter((c) => (isSupport ? c.price < price * 0.997 : c.price > price * 1.003))
        .sort((a, b) => (isSupport ? b.price - a.price : a.price - b.price));
      const out = [];
      sorted.forEach((c) => {
        if (out.length < 2 && out.every((o) => Math.abs(o.price - c.price) / price > 0.015)) out.push({ price: c.price, label: c.label });
      });
      let step = 1;
      while (out.length < 2 && step < 8) {
        const p = isSupport ? price * (1 - 0.035 * step) : price * (1 + 0.035 * step);
        if (out.every((o) => Math.abs(o.price - p) / price > 0.012)) out.push({ price: p, label: 'Volatility band' });
        step += 1;
      }
      return out;
    }

    return {
      supports: pick('support'),
      resistances: pick('resistance'),
      source: 'technicals',
      atr14: NaN
    };
  }

  function computeRiskStats(candles, price, levels) {
    const atr14 = levels && Number.isFinite(levels.atr14) ? levels.atr14 : atrCalc(candles, 14);
    const atrPct = Number.isFinite(atr14) ? (atr14 / price) * 100 : NaN;
    const vol = realizedVol(candles, 30);
    const s1 = levels && levels.supports && levels.supports[0] ? levels.supports[0] : null;
    const r1 = levels && levels.resistances && levels.resistances[0] ? levels.resistances[0] : null;
    const down = s1 ? (price - s1.price) / price : NaN;
    const up = r1 ? (r1.price - price) / price : NaN;
    const rr = (Number.isFinite(down) && Number.isFinite(up) && down > 0) ? up / down : NaN;
    return {
      hasCandles: true, atr14, atrPct, realizedVol30: vol,
      downPct: Number.isFinite(down) ? down * 100 : NaN,
      upPct: Number.isFinite(up) ? up * 100 : NaN,
      rr
    };
  }

  function computeRiskStatsNoCandles(tech, price, levels) {
    const s1 = levels && levels.supports && levels.supports[0] ? levels.supports[0] : null;
    const r1 = levels && levels.resistances && levels.resistances[0] ? levels.resistances[0] : null;
    const down = s1 ? (price - s1.price) / price : NaN;
    const up = r1 ? (r1.price - price) / price : NaN;
    const rr = (Number.isFinite(down) && Number.isFinite(up) && down > 0) ? up / down : NaN;
    return {
      hasCandles: false, atr14: NaN, atrPct: NaN, realizedVol30: NaN,
      downPct: Number.isFinite(down) ? down * 100 : NaN,
      upPct: Number.isFinite(up) ? up * 100 : NaN,
      rr
    };
  }

  /* ========================================================================
     Shared UI: module head, loading shells, picker markup
     ======================================================================== */

  function primaryLabelFor(tool, meta) {
    if (tool === 'screener') return 'Analyze ' + meta.symbol;
    if (tool === 'signals') return 'Analyze ' + meta.symbol;
    if (tool === 'ohlcv') return 'Export CSV';
    if (tool === 'forecasts') return 'Generate scenarios';
    return 'Compare markets';
  }

  function moduleHeadHTML(tool, options) {
    const opts = options || {};
    const info = TOOLS[tool];
    const status = opts.status || 'loading';
    const meta = getCoinMeta(state.coinId);
    const labelHtml = opts.primaryLabelHTML || esc(opts.primaryLabel || primaryLabelFor(tool, meta));
    const disabled = !!opts.primaryDisabled;
    const refresh = opts.showRefresh ? '<button type="button" class="btn btn-secondary" data-action="refresh"' + (disabled ? ' disabled' : '') + '>' + icon('refresh') + '<span>Refresh</span></button>' : '';
    return '<div class="module-head panel">' +
      '<div class="module-head-copy">' +
        '<p class="micro-label"><span class="micro-index">' + info.index + '</span> / ' + esc(info.kicker) + '</p>' +
        '<h2 id="module-title">' + esc(info.name) + '</h2>' +
        '<p class="module-desc">' + esc(info.description) + '</p>' +
      '</div>' +
      '<div class="module-head-side">' +
        '<div class="source-row" data-source-row aria-live="polite">' + sourcePillHTML(status, opts.note || '') + '</div>' +
        '<div class="module-actions">' + refresh +
          '<button type="button" class="btn btn-primary" data-action="primary"' + (disabled ? ' disabled' : '') + '>' + icon(opts.primaryIcon || PRIMARY_ICON[tool]) + '<span>' + labelHtml + '</span></button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function skeletonHTML(tool) {
    if (tool === 'screener') {
      return '<div class="skeleton-layout" aria-hidden="true">' +
        '<div class="skeleton-strip"><div class="skeleton skeleton-kpi"></div><div class="skeleton skeleton-kpi"></div><div class="skeleton skeleton-kpi"></div><div class="skeleton skeleton-kpi"></div><div class="skeleton skeleton-kpi"></div></div>' +
        '<div class="skeleton-strip"><div class="skeleton skeleton-bar"></div><div class="skeleton skeleton-bar"></div><div class="skeleton skeleton-bar"></div></div>' +
        '<div class="skeleton skeleton-panel"></div></div>';
    }
    if (tool === 'ohlcv') {
      return '<div class="skeleton-layout" aria-hidden="true">' +
        '<div class="skeleton skeleton-bar"></div><div class="skeleton skeleton-bar"></div>' +
        '<div class="skeleton skeleton-panel" style="height:440px"></div><div class="skeleton skeleton-panel" style="height:280px"></div></div>';
    }
    if (tool === 'signals') {
      return '<div class="skeleton-layout" aria-hidden="true">' +
        '<div class="skeleton skeleton-bar"></div>' +
        '<div class="skeleton-strip" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div class="skeleton skeleton-panel"></div><div class="skeleton skeleton-panel"></div></div>' +
        '<div class="skeleton-strip" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div class="skeleton skeleton-panel" style="height:300px"></div><div class="skeleton skeleton-panel" style="height:300px"></div></div></div>';
    }
    if (tool === 'forecasts') {
      return '<div class="skeleton-layout" aria-hidden="true">' +
        '<div class="skeleton skeleton-bar"></div><div class="skeleton skeleton-bar"></div>' +
        '<div class="skeleton-strip" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="skeleton skeleton-panel"></div><div class="skeleton skeleton-panel"></div><div class="skeleton skeleton-panel"></div></div>' +
        '<div class="skeleton skeleton-bar" style="height:96px"></div></div>';
    }
    return '<div class="skeleton-layout" aria-hidden="true">' +
      '<div class="skeleton skeleton-bar"></div>' +
      '<div class="skeleton-strip" style="grid-template-columns:repeat(4,minmax(0,1fr))"><div class="skeleton skeleton-kpi" style="height:112px"></div><div class="skeleton skeleton-kpi" style="height:112px"></div><div class="skeleton skeleton-kpi" style="height:112px"></div><div class="skeleton skeleton-kpi" style="height:112px"></div></div>' +
      '<div class="skeleton skeleton-panel"></div></div>';
  }

  function loadingModuleHTML(tool) {
    const label = primaryLabelFor(tool, getCoinMeta(state.coinId));
    return '<div class="module module-' + tool + '">' +
      moduleHeadHTML(tool, {
        status: 'loading', note: 'Requesting CoinLore v2…', primaryLabel: label,
        primaryIcon: PRIMARY_ICON[tool], primaryDisabled: true, showRefresh: SHOW_REFRESH[tool]
      }) +
      skeletonHTML(tool) +
      '<p class="sr-only" role="status">Loading live market data…</p>' +
    '</div>';
  }

  function coinPickerHTML(meta) {
    return '<div class="coin-picker" data-picker>' +
      '<button type="button" class="picker-trigger" data-action="picker-toggle" aria-haspopup="listbox" aria-expanded="false" aria-label="Select asset. Current asset: ' + esc(meta.name) + ' (' + esc(meta.symbol) + ')">' +
        coinAvatar(meta.symbol, 'sm') +
        '<span class="picker-current"><span class="picker-symbol">' + esc(meta.symbol) + '</span><span class="picker-name">' + esc(meta.name) + '</span></span>' +
        icon('chevronDown') +
      '</button>' +
      '<div class="picker-pop" data-picker-pop hidden>' +
        '<div class="picker-search">' + icon('search') +
          '<input type="text" data-picker-search placeholder="Search coins by name or symbol" aria-label="Search coins" autocomplete="off" spellcheck="false">' +
        '</div>' +
        '<div class="picker-list" role="listbox" data-picker-list aria-label="Available coins"></div>' +
        '<div class="picker-foot" data-picker-foot></div>' +
      '</div>' +
    '</div>';
  }

  function pickerItemMatches(coin, query) {
    if (!query) return true;
    const q = query.toLowerCase();
    return coin.symbol.toLowerCase().indexOf(q) >= 0 || coin.name.toLowerCase().indexOf(q) >= 0 || String(coin.id) === q;
  }

  function pickerListHTML() {
    const query = state.pickerQuery.trim();
    const coins = getPickerCoins().filter((coin) => pickerItemMatches(coin, query));
    if (!coins.length) {
      return '<div class="picker-empty">No coins match “' + esc(query) + '”. Try a symbol such as BTC or ETH.</div>';
    }
    return coins.map((coin) => {
      const selected = coin.id === String(state.coinId);
      return '<button type="button" class="picker-item' + (selected ? ' is-selected' : '') + '" role="option" aria-selected="' + (selected ? 'true' : 'false') + '" data-action="picker-select" data-coin-id="' + esc(coin.id) + '">' +
        coinAvatar(coin.symbol, 'sm') +
        '<span class="picker-item-main"><span class="picker-item-symbol">' + esc(coin.symbol) + '</span><span class="picker-item-name">' + esc(coin.name) + '</span></span>' +
        '<span class="picker-item-price">' + fmtPrice(coin.price) + '</span>' +
        (selected ? icon('check') : '') +
      '</button>';
    }).join('');
  }

  function pickerFootText() {
    if (state.directoryPending) return 'Loading top 100 coins…';
    if (state.directoryLive) return 'Top 100 by market cap · CoinLore v2';
    return 'Live list unavailable · showing illustrative coins';
  }

  function getOpenPicker() {
    return moduleRoot ? moduleRoot.querySelector('[data-picker]') : null;
  }

  function renderPickerList() {
    const picker = getOpenPicker();
    if (!picker) return;
    const list = picker.querySelector('[data-picker-list]');
    if (list) list.innerHTML = pickerListHTML();
    updatePickerFoot();
  }

  function updatePickerFoot() {
    const picker = getOpenPicker();
    if (!picker) return;
    const foot = picker.querySelector('[data-picker-foot]');
    if (foot) foot.textContent = pickerFootText();
  }

  async function openPicker(trigger) {
    const picker = trigger.closest('[data-picker]');
    if (!picker) return;
    state.pickerOpen = true;
    state.pickerQuery = '';
    const pop = picker.querySelector('[data-picker-pop]');
    const input = picker.querySelector('[data-picker-search]');
    if (pop) pop.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    if (input) input.value = '';
    const needsDirectory = !state.directory || Date.now() - state.directoryAt > DIRECTORY_TTL;
    if (needsDirectory) state.directoryPending = true;
    renderPickerList();
    window.requestAnimationFrame(() => { if (input) input.focus(); });
    if (needsDirectory) {
      loadDirectory(false).then(() => {
        if (state.pickerOpen) {
          renderPickerList();
          updatePickerFoot();
        }
      });
    }
  }

  function closePicker() {
    state.pickerOpen = false;
    state.pickerQuery = '';
    if (!moduleRoot) return;
    moduleRoot.querySelectorAll('[data-picker-pop]').forEach((pop) => { pop.hidden = true; });
    moduleRoot.querySelectorAll('.picker-trigger').forEach((trigger) => { trigger.setAttribute('aria-expanded', 'false'); });
  }

  function togglePicker(trigger) {
    if (trigger.getAttribute('aria-expanded') === 'true') closePicker();
    else openPicker(trigger);
  }

  function selectPickerCoin(id, trigger) {
    closePicker();
    const targetId = String(id);
    if (targetId === String(state.coinId)) {
      if (trigger) trigger.focus();
      return;
    }
    if (state.tool === 'exchanges') state.exchanges.view = 'markets';
    navigate(state.tool, targetId, { scroll: false });
  }

  function sortIconHTML(key, activeKey, dir) {
    if (key !== activeKey) return icon('sort');
    return dir === 'asc' ? icon('sortAsc') : icon('sortDesc');
  }

  function sortButtonHTML(key, label, activeKey, dir, action, extraClass) {
    const active = key === activeKey;
    const aria = active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none';
    return '<button type="button" class="sort-btn' + (active ? ' is-active' : '') + (extraClass ? ' ' + extraClass : '') + '" data-action="' + action + '" data-key="' + key + '" aria-label="Sort by ' + esc(label) + '">' +
      esc(label) + sortIconHTML(key, activeKey, dir) + '</button>';
  }

  function quickIconButtonsHTML(coin) {
    return '<div class="quick-actions">' +
      '<button type="button" class="icon-btn" data-action="quick-tool" data-tool="ohlcv" data-coin-id="' + esc(coin.id) + '" aria-label="Open ' + esc(coin.name) + ' OHLCV chart" title="Open OHLCV chart">' + icon('chart') + '</button>' +
      '<button type="button" class="icon-btn" data-action="quick-tool" data-tool="signals" data-coin-id="' + esc(coin.id) + '" aria-label="Open ' + esc(coin.name) + ' technical signals" title="Open technical signals">' + icon('pulse') + '</button>' +
      '<button type="button" class="icon-btn" data-action="quick-tool" data-tool="forecasts" data-coin-id="' + esc(coin.id) + '" aria-label="Open ' + esc(coin.name) + ' price scenarios" title="Open price scenarios">' + icon('sparkles') + '</button>' +
    '</div>';
  }

  function quickLabelButtonsHTML(coin) {
    return '<button type="button" class="btn-mini" data-action="quick-tool" data-tool="ohlcv" data-coin-id="' + esc(coin.id) + '">' + icon('chart') + ' Chart</button>' +
      '<button type="button" class="btn-mini" data-action="quick-tool" data-tool="signals" data-coin-id="' + esc(coin.id) + '">' + icon('pulse') + ' Signals</button>' +
      '<button type="button" class="btn-mini" data-action="quick-tool" data-tool="forecasts" data-coin-id="' + esc(coin.id) + '">' + icon('sparkles') + ' Forecast</button>';
  }

  function emptyStateHTML(iconName, title, text, actionHtml) {
    return '<div class="empty-state">' + icon(iconName) + '<h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' + (actionHtml || '') + '</div>';
  }

  /* ========================================================================
     Routing, chrome, toast
     ======================================================================== */

  let moduleRoot = null;
  let toastTimer = null;

  function showToast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.classList.remove('is-visible'), 2800);
  }

  function readUrl() {
    const params = new URLSearchParams(window.location.search);
    const toolParam = (params.get('tool') || '').toLowerCase();
    const coinParam = params.get('coin') || '';
    const validTool = !!TOOLS[toolParam];
    const coinValid = !coinParam || /^\d+$/.test(coinParam);
    const tool = validTool ? toolParam : DEFAULT_TOOL;
    const coin = coinParam && coinValid ? coinParam : DEFAULT_COIN;
    return { tool, coin, hasTool: validTool, hasCoin: !!coinParam && coinValid, needsCanonical: !validTool || !coinValid };
  }

  function buildQuery(tool, coinId) {
    const params = new URLSearchParams();
    params.set('tool', tool);
    if (tool !== 'screener' || String(coinId) !== DEFAULT_COIN) params.set('coin', String(coinId));
    return '?' + params.toString();
  }

  function syncUrl(mode) {
    try {
      const method = mode === 'replace' ? 'replaceState' : 'pushState';
      window.history[method]({ tool: state.tool, coin: state.coinId }, '', buildQuery(state.tool, state.coinId));
    } catch (err) {
      /* History API can be restricted in embedded contexts; the app still works. */
    }
  }

  function updateDocumentMeta() {
    const tool = state.tool;
    if (tool === 'screener') {
      document.title = TOOLS.screener.docTitle;
      return;
    }
    const meta = getCoinMeta(state.coinId);
    const prefix = meta.symbol && meta.symbol !== 'COIN' ? meta.symbol + ' ' : '';
    document.title = prefix + TOOLS[tool].docTitle + ' — CryptoScope';
  }

  function updateChrome() {
    document.body.dataset.tool = state.tool;
    document.querySelectorAll('.nav-link[data-tool-link], .mobile-nav-link[data-tool-link]').forEach((link) => {
      const active = link.dataset.toolLink === state.tool;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    document.querySelectorAll('[data-hero-tool]').forEach((link) => {
      link.classList.toggle('is-current', link.dataset.heroTool === state.tool);
    });
  }

  function scrollToTerminal(behavior) {
    const el = document.getElementById('terminal');
    if (!el) return;
    const y = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 76);
    if (behavior === 'smooth' && !prefersReducedMotion()) {
      window.scrollTo({ top: y, behavior: 'smooth' });
      return;
    }
    /* CSS sets scroll-behavior: smooth for anchor links; override it for instant jumps. */
    const rootStyle = document.documentElement.style;
    const previous = rootStyle.scrollBehavior;
    rootStyle.scrollBehavior = 'auto';
    window.scrollTo(0, y);
    rootStyle.scrollBehavior = previous;
  }

  function navigate(tool, coinId, options) {
    const opts = options || {};
    const nextTool = TOOLS[tool] ? tool : DEFAULT_TOOL;
    const nextCoin = coinId && /^\d+$/.test(String(coinId)) ? String(coinId) : state.coinId;
    state.tool = nextTool;
    state.coinId = nextCoin;
    closePicker();
    closeMobileNav();
    if (opts.url !== false) syncUrl(opts.replace ? 'replace' : 'push');
    updateChrome();
    updateDocumentMeta();
    renderActiveLoading();
    loadActive(false);
    if (opts.scroll) scrollToTerminal(opts.scroll === 'smooth' ? 'smooth' : 'auto');
  }

  function renderActiveLoading() {
    teardownChart();
    if (!moduleRoot) return;
    state[state.tool].status = 'loading';
    moduleRoot.innerHTML = loadingModuleHTML(state.tool);
  }

  function loadActive(force) {
    if (state.tool === 'screener') return loadScreener(force);
    if (state.tool === 'ohlcv') return loadOhlcv(force);
    if (state.tool === 'signals') return loadSignals(force);
    if (state.tool === 'forecasts') return loadForecasts(force);
    return loadExchanges(force);
  }

  function handlePrimary() {
    if (state.tool === 'screener') {
      navigate('signals', state.coinId, { scroll: 'smooth' });
    } else if (state.tool === 'ohlcv') {
      exportOhlcvCsv();
    } else if (state.tool === 'signals') {
      loadSignals(true);
    } else if (state.tool === 'forecasts') {
      loadForecasts(true);
    } else if (state.tool === 'exchanges') {
      loadExchanges(true);
    }
  }

  function handleRefresh() {
    loadActive(true);
  }

  /* ========================================================================
     Module 01 — Market Screener
     ======================================================================== */

  const SCREENER_SORTS = [
    { key: 'rank', dir: 'asc', label: 'Rank (low to high)' },
    { key: 'price', dir: 'desc', label: 'Price (high to low)' },
    { key: 'change1h', dir: 'desc', label: '1h change (high to low)' },
    { key: 'change24h', dir: 'desc', label: '24h change (high to low)' },
    { key: 'change7d', dir: 'desc', label: '7d change (high to low)' },
    { key: 'marketCap', dir: 'desc', label: 'Market cap (high to low)' },
    { key: 'volume24h', dir: 'desc', label: '24h volume (high to low)' }
  ];

  const SCREENER_SORT_LABELS = {
    rank: 'Rank', price: 'Price', change1h: '1h change', change24h: '24h change', change7d: '7d change', marketCap: 'Market cap', volume24h: '24h volume'
  };

  async function loadScreener(force) {
    const seq = ++state.seq.screener;
    teardownChart();
    state.screener.status = 'loading';
    moduleRoot.innerHTML = loadingModuleHTML('screener');
    try {
      const results = await Promise.all([
        apiGet('tickers/?start=0&limit=100', { key: 'tickers100', ttl: TTL.tickers, force: !!force }),
        apiGet('global/', { key: 'global', ttl: TTL.global, force: !!force })
      ]);
      const tickersRes = results[0];
      const globalRes = results[1];
      const coins = (tickersRes.json && Array.isArray(tickersRes.json.data) ? tickersRes.json.data : []).map(normalizeCoin).filter((c) => c && c.price > 0);
      const global = normalizeGlobal(globalRes.json && globalRes.json.data);
      if (!coins.length) throw userError('CoinLore returned an empty market list.');
      if (!global) throw userError('CoinLore returned no global market metrics.');
      if (seq !== state.seq.screener || state.tool !== 'screener') return;

      registerCoins(coins);
      state.directory = coins;
      state.directoryLive = true;
      state.directoryAt = Date.now();

      const snap = state.screener;
      snap.coins = coins;
      snap.global = global;
      snap.error = null;
      snap.source = 'live';
      snap.syncedAt = (tickersRes.json.meta && tickersRes.json.meta.synced_at) || null;
      snap.fetchedAt = Math.max(tickersRes.fetchedAt, globalRes.fetchedAt);
      snap.cached = tickersRes.cacheHit && globalRes.cacheHit;
      if (!coins.some((c) => c.id === state.coinId)) {
        state.coinId = coins[0].id;
        syncUrl('replace');
      }
      snap.focusId = state.coinId;
      snap.status = 'ready';
      renderScreener();
      updateDocumentMeta();
    } catch (err) {
      if (seq !== state.seq.screener || state.tool !== 'screener') return;
      const coins = DEMO_COINS.map((coin) => Object.assign({}, coin));
      registerCoins(coins);
      const snap = state.screener;
      snap.coins = coins;
      snap.global = normalizeGlobal(DEMO_GLOBAL);
      snap.error = friendlyError(err);
      snap.source = 'demo';
      snap.syncedAt = null;
      snap.fetchedAt = Date.now();
      snap.cached = false;
      snap.focusId = coins.some((c) => c.id === state.coinId) ? state.coinId : coins[0].id;
      if (snap.focusId !== state.coinId) {
        state.coinId = snap.focusId;
        syncUrl('replace');
      }
      snap.status = 'ready';
      renderScreener();
      updateDocumentMeta();
    }
  }

  function screenerFilteredCoins() {
    const s = state.screener;
    const q = s.query.trim().toLowerCase();
    const list = s.coins.filter((coin) => {
      if (q && coin.name.toLowerCase().indexOf(q) < 0 && coin.symbol.toLowerCase().indexOf(q) < 0) return false;
      if (s.perf === 'gainers' && !(coin.change24h > 0)) return false;
      if (s.perf === 'losers' && !(coin.change24h < 0)) return false;
      const cap = coin.marketCap || 0;
      if (s.tier === 'mega' && cap < 1e11) return false;
      if (s.tier === 'large' && (cap < 1e10 || cap >= 1e11)) return false;
      if (s.tier === 'mid' && (cap < 1e9 || cap >= 1e10)) return false;
      if (s.tier === 'small' && cap >= 1e9) return false;
      return true;
    });
    const key = s.sortKey;
    const dir = s.sortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      const av = Number(a[key]);
      const bv = Number(b[key]);
      if (av === bv) return (a.rank || 0) - (b.rank || 0);
      return (av < bv ? -1 : 1) * dir;
    });
    return list;
  }

  function screenerCountHTML() {
    const s = state.screener;
    const count = screenerFilteredCoins().length;
    return 'Showing <strong>' + count + '</strong> of <strong>' + s.coins.length + '</strong> assets';
  }

  function screenerSortOptionsHTML() {
    const s = state.screener;
    const current = s.sortKey + ':' + s.sortDir;
    const options = SCREENER_SORTS.slice();
    if (!options.some((o) => o.key === s.sortKey && o.dir === s.sortDir)) {
      const dirLabel = s.sortDir === 'asc' ? 'low to high' : 'high to low';
      options.unshift({ key: s.sortKey, dir: s.sortDir, label: (SCREENER_SORT_LABELS[s.sortKey] || s.sortKey) + ' (' + dirLabel + ')' });
    }
    return options.map((o) => '<option value="' + o.key + ':' + o.dir + '"' + (o.key + ':' + o.dir === current ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('');
  }

  function screenerToolbarHTML() {
    const s = state.screener;
    const perf = [['all', 'All'], ['gainers', 'Gainers'], ['losers', 'Losers']];
    return '<div class="screener-toolbar">' +
      '<label class="search-box">' + icon('search') +
        '<input class="input" type="text" inputmode="search" data-screener-search placeholder="Search by name or symbol" aria-label="Search assets by name or symbol" value="' + esc(s.query) + '" autocomplete="off" spellcheck="false">' +
        '<button type="button" class="search-clear" data-action="clear-search" aria-label="Clear search"' + (s.query ? '' : ' hidden') + '>' + icon('close') + '</button>' +
      '</label>' +
      '<div class="chip-group" role="group" aria-label="Filter by 24-hour performance">' +
        perf.map((p) => '<button type="button" class="chip' + (s.perf === p[0] ? ' is-active' : '') + '" data-action="filter-perf" data-value="' + p[0] + '" aria-pressed="' + (s.perf === p[0] ? 'true' : 'false') + '">' + p[1] + '</button>').join('') +
      '</div>' +
      '<span class="select-wrap tier-select">' +
        '<select class="select" data-screener-tier aria-label="Filter by market-cap tier">' +
          '<option value="all"' + (s.tier === 'all' ? ' selected' : '') + '>All market caps</option>' +
          '<option value="mega"' + (s.tier === 'mega' ? ' selected' : '') + '>Mega · $100B+</option>' +
          '<option value="large"' + (s.tier === 'large' ? ' selected' : '') + '>Large · $10B–$100B</option>' +
          '<option value="mid"' + (s.tier === 'mid' ? ' selected' : '') + '>Mid · $1B–$10B</option>' +
          '<option value="small"' + (s.tier === 'small' ? ' selected' : '') + '>Small · &lt;$1B</option>' +
        '</select>' + icon('chevronDown') +
      '</span>' +
      '<span class="select-wrap sort-select">' +
        '<select class="select" data-screener-sort aria-label="Sort assets">' + screenerSortOptionsHTML() + '</select>' + icon('chevronDown') +
      '</span>' +
      '<span class="result-count" data-screener-count aria-live="polite">' + screenerCountHTML() + '</span>' +
    '</div>';
  }

  function kpiStripHTML(g) {
    return '<section class="kpi-grid" aria-label="Global crypto market indicators">' +
      '<article class="card kpi-card"><p class="micro-label">Total Coins</p><p class="kpi-value">' + fmtNumber(g.coinsCount) + '</p><p class="kpi-sub">Tracked across CoinLore v2</p></article>' +
      '<article class="card kpi-card"><p class="micro-label">Active Markets</p><p class="kpi-value">' + fmtNumber(g.activeMarkets) + '</p><p class="kpi-sub">Spot markets tracked</p></article>' +
      '<article class="card kpi-card"><p class="micro-label">Total Market Cap</p><p class="kpi-value">' + fmtCompactUsd(g.totalMcap) + '</p><p class="kpi-sub">' + deltaBadge(g.mcapChange) + '<span>24h change</span></p></article>' +
      '<article class="card kpi-card"><p class="micro-label">24h Volume</p><p class="kpi-value">' + fmtCompactUsd(g.totalVolume) + '</p><p class="kpi-sub">' + deltaBadge(g.volumeChange) + '<span>vs prior day</span></p></article>' +
      '<article class="card kpi-card"><p class="micro-label">BTC Dominance</p><p class="kpi-value">' + fmtPct(g.btcDominance, 2, false) + '</p><p class="kpi-sub"><span class="badge badge-neutral">ETH ' + fmtPct(g.ethDominance, 2, false) + '</span><span>ETH dominance</span></p></article>' +
    '</section>';
  }

  function pulseCardHTML(label, coin, tone) {
    const tool = tone === 'gainer' ? 'signals' : 'ohlcv';
    const action = tone === 'gainer' ? 'Read technical signals' : 'Inspect chart structure';
    return '<article class="card pulse-card">' +
      '<div class="pulse-head"><p class="micro-label">' + label + '</p><span class="tag">' + (tone === 'gainer' ? 'Momentum' : 'Pressure') + '</span></div>' +
      '<div class="pulse-asset">' + coinAvatar(coin.symbol) +
        '<div class="pulse-id"><h3>' + esc(coin.name) + '</h3><span>' + esc(coin.symbol) + ' · ' + fmtPrice(coin.price) + '</span></div>' +
        deltaBadge(coin.change24h) +
      '</div>' +
      '<button type="button" class="btn-mini pulse-action" data-action="quick-tool" data-tool="' + tool + '" data-coin-id="' + esc(coin.id) + '">' + action + icon('arrowRight') + '</button>' +
    '</article>';
  }

  function pulseGridHTML(coins) {
    const sorted = coins.slice();
    const gainer = sorted.slice().sort((a, b) => b.change24h - a.change24h || a.rank - b.rank)[0];
    const loser = sorted.slice().sort((a, b) => a.change24h - b.change24h || a.rank - b.rank)[0];
    let gainers = 0;
    let losers = 0;
    let flat = 0;
    coins.forEach((c) => {
      if (c.change24h > 0) gainers += 1;
      else if (c.change24h < 0) losers += 1;
      else flat += 1;
    });
    const total = Math.max(1, coins.length);
    const upW = (gainers / total) * 100;
    const flatW = (flat / total) * 100;
    const downW = (losers / total) * 100;
    return '<section class="pulse-grid" aria-label="Market pulse">' +
      pulseCardHTML('Top 24h gainer', gainer, 'gainer') +
      pulseCardHTML('Top 24h loser', loser, 'loser') +
      '<article class="card pulse-card breadth-card">' +
        '<div class="pulse-head"><p class="micro-label">Market breadth · 24h</p><span class="tag">' + gainers + ' up · ' + losers + ' down</span></div>' +
        '<h3 class="pulse-title">Advancers vs decliners</h3>' +
        '<div class="breadth-bar" role="img" aria-label="' + gainers + ' advancing, ' + flat + ' unchanged, ' + losers + ' declining out of ' + coins.length + ' assets">' +
          '<span class="up" style="width:' + upW.toFixed(2) + '%"></span><span class="flat" style="width:' + flatW.toFixed(2) + '%"></span><span class="down" style="width:' + downW.toFixed(2) + '%"></span>' +
        '</div>' +
        '<div class="breadth-legend">' +
          '<span><span class="legend-dot up"></span>Advancing <strong>' + gainers + '</strong></span>' +
          '<span><span class="legend-dot flat"></span>Unchanged <strong>' + flat + '</strong></span>' +
          '<span><span class="legend-dot down"></span>Declining <strong>' + losers + '</strong></span>' +
        '</div>' +
      '</article>' +
    '</section>';
  }

  function screenerTableHTML(list) {
    const s = state.screener;
    const headBtn = (key, label) => sortButtonHTML(key, label, s.sortKey, s.sortDir, 'sort');
    const rows = list.map((coin) => {
      const focusCls = coin.id === s.focusId ? ' is-focus' : '';
      return '<tr class="coin-row' + focusCls + '" data-action="focus-coin" data-focus-row data-coin-id="' + esc(coin.id) + '" tabindex="0" title="Click to set analysis focus">' +
        '<td class="rank-cell">' + String(coin.rank || 0).padStart(2, '0') + '</td>' +
        '<td><div class="asset-cell">' + coinAvatar(coin.symbol) + '<div class="asset-cell-text"><span class="asset-cell-name">' + esc(coin.name) + '</span><span class="asset-cell-symbol">' + esc(coin.symbol) + '</span></div></div></td>' +
        '<td class="num-col cell-strong">' + fmtPrice(coin.price) + '</td>' +
        '<td class="num-col">' + deltaBadge(coin.change1h) + '</td>' +
        '<td class="num-col">' + deltaBadge(coin.change24h) + '</td>' +
        '<td class="num-col">' + deltaBadge(coin.change7d) + '</td>' +
        '<td class="num-col cell-strong">' + fmtCompactUsd(coin.marketCap) + '</td>' +
        '<td class="num-col">' + fmtCompactUsd(coin.volume24h) + '</td>' +
        '<td class="num-col">' + quickIconButtonsHTML(coin) + '</td>' +
      '</tr>';
    }).join('');
    return '<div class="table-scroll screener-table-wrap">' +
      '<table class="data-table screener-table">' +
        '<caption class="sr-only">Top 100 crypto assets by market capitalisation, sortable by price, performance, market cap and volume</caption>' +
        '<thead><tr>' +
          '<th scope="col" aria-sort="' + (s.sortKey === 'rank' ? (s.sortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + headBtn('rank', 'Rank') + '</th>' +
          '<th scope="col">Asset</th>' +
          '<th scope="col" class="num-col" aria-sort="' + (s.sortKey === 'price' ? (s.sortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + headBtn('price', 'Price') + '</th>' +
          '<th scope="col" class="num-col" aria-sort="' + (s.sortKey === 'change1h' ? (s.sortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + headBtn('change1h', '1h') + '</th>' +
          '<th scope="col" class="num-col" aria-sort="' + (s.sortKey === 'change24h' ? (s.sortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + headBtn('change24h', '24h') + '</th>' +
          '<th scope="col" class="num-col" aria-sort="' + (s.sortKey === 'change7d' ? (s.sortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + headBtn('change7d', '7d') + '</th>' +
          '<th scope="col" class="num-col" aria-sort="' + (s.sortKey === 'marketCap' ? (s.sortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + headBtn('marketCap', 'Market Cap') + '</th>' +
          '<th scope="col" class="num-col" aria-sort="' + (s.sortKey === 'volume24h' ? (s.sortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + headBtn('volume24h', 'Volume 24h') + '</th>' +
          '<th scope="col" class="num-col">Open in</th>' +
        '</tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table>' +
    '</div>';
  }

  function screenerCardsHTML(list) {
    const s = state.screener;
    return '<div class="screener-cards">' + list.map((coin) => {
      const focusCls = coin.id === s.focusId ? ' is-focus' : '';
      return '<article class="coin-card' + focusCls + '" data-focus-row data-coin-id="' + esc(coin.id) + '">' +
        '<button type="button" class="coin-card-focus" data-action="focus-coin" data-coin-id="' + esc(coin.id) + '" aria-label="Set analysis focus to ' + esc(coin.name) + '">' +
          '<span class="asset-cell">' + coinAvatar(coin.symbol) +
            '<span class="asset-cell-text"><span class="asset-cell-name">' + esc(coin.name) + '</span><span class="asset-cell-symbol">#' + (coin.rank || '—') + ' · ' + esc(coin.symbol) + '</span></span>' +
          '</span>' +
          '<span class="coin-card-price"><strong>' + fmtPrice(coin.price) + '</strong><span>USD</span></span>' +
        '</button>' +
        '<div class="coin-card-deltas">' +
          '<span class="coin-card-delta"><span class="micro-label">1h</span>' + deltaBadge(coin.change1h) + '</span>' +
          '<span class="coin-card-delta"><span class="micro-label">24h</span>' + deltaBadge(coin.change24h) + '</span>' +
          '<span class="coin-card-delta"><span class="micro-label">7d</span>' + deltaBadge(coin.change7d) + '</span>' +
        '</div>' +
        '<div class="coin-card-metrics">' +
          '<div><span>Market cap</span><span>' + fmtCompactUsd(coin.marketCap) + '</span></div>' +
          '<div><span>24h volume</span><span>' + fmtCompactUsd(coin.volume24h) + '</span></div>' +
        '</div>' +
        '<div class="coin-card-actions">' + quickLabelButtonsHTML(coin) + '</div>' +
      '</article>';
    }).join('') + '</div>';
  }

  function screenerResultsHTML() {
    const s = state.screener;
    const list = screenerFilteredCoins();
    if (!list.length) {
      return emptyStateHTML('search', 'No assets match these filters', 'Try a different name or symbol, widen the market-cap tier, or reset the performance filter.',
        '<button type="button" class="btn btn-secondary btn-sm" data-action="clear-filters">' + icon('refresh') + 'Reset filters</button>');
    }
    return screenerTableHTML(list) + screenerCardsHTML(list) +
      '<div class="table-foot"><span>Showing <strong>' + list.length + '</strong> of <strong>' + s.coins.length + '</strong> assets</span><span>Click an asset to set analysis focus · quick actions open Chart, Signals, or Forecasts</span></div>';
  }

  function updateScreenerResults() {
    const el = document.getElementById('screenerResults');
    if (el) el.innerHTML = screenerResultsHTML();
    const count = moduleRoot ? moduleRoot.querySelector('[data-screener-count]') : null;
    if (count) count.innerHTML = screenerCountHTML();
  }

  function syncScreenerControls() {
    const s = state.screener;
    if (!moduleRoot) return;
    const search = moduleRoot.querySelector('[data-screener-search]');
    if (search && document.activeElement !== search) search.value = s.query;
    const clear = moduleRoot.querySelector('[data-action="clear-search"]');
    if (clear) clear.hidden = !s.query;
    moduleRoot.querySelectorAll('[data-action="filter-perf"]').forEach((btn) => {
      const active = btn.dataset.value === s.perf;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const tier = moduleRoot.querySelector('[data-screener-tier]');
    if (tier) tier.value = s.tier;
    const sortSel = moduleRoot.querySelector('[data-screener-sort]');
    if (sortSel) {
      sortSel.innerHTML = screenerSortOptionsHTML();
      sortSel.value = s.sortKey + ':' + s.sortDir;
    }
  }

  function focusScreenerCoin(id) {
    const s = state.screener;
    const coin = s.coins.find((c) => c.id === String(id));
    if (!coin) return;
    state.coinId = coin.id;
    s.focusId = coin.id;
    registerCoin(coin);
    syncUrl('replace');
    updateDocumentMeta();
    if (moduleRoot) {
      const sym = moduleRoot.querySelector('[data-focus-symbol]');
      if (sym) sym.textContent = coin.symbol;
      moduleRoot.querySelectorAll('[data-focus-row]').forEach((el) => {
        el.classList.toggle('is-focus', el.dataset.coinId === coin.id);
      });
    }
  }

  function renderScreener() {
    const s = state.screener;
    const meta = getCoinMeta(s.focusId || state.coinId);
    const note = s.source === 'live' ? liveSourceNote(s) : 'Illustrative data · not live';
    teardownChart();
    moduleRoot.innerHTML = '<div class="module module-screener">' +
      moduleHeadHTML('screener', {
        status: s.source, note,
        primaryLabelHTML: 'Analyze <span data-focus-symbol>' + esc(meta.symbol) + '</span>',
        primaryIcon: PRIMARY_ICON.screener, showRefresh: true
      }) +
      feedAlertHTML(s) +
      kpiStripHTML(s.global) +
      pulseGridHTML(s.coins) +
      '<section class="card table-card" aria-labelledby="screener-results-title">' +
        '<h3 class="sr-only" id="screener-results-title">Screener results</h3>' +
        screenerToolbarHTML() +
        '<div id="screenerResults" class="screener-results">' + screenerResultsHTML() + '</div>' +
      '</section>' +
    '</div>';
  }

  /* ========================================================================
     Module 02 — OHLCV Historical Charts (Canvas)
     ======================================================================== */

  let chartGeom = null;
  let chartResizeObserver = null;
  let chartRaf = 0;

  function teardownChart() {
    if (chartResizeObserver) {
      try { chartResizeObserver.disconnect(); } catch (err) { /* noop */ }
      chartResizeObserver = null;
    }
    if (chartRaf) {
      window.cancelAnimationFrame(chartRaf);
      chartRaf = 0;
    }
    chartGeom = null;
  }

  async function loadOhlcv(force) {
    const coinId = String(state.coinId);
    const seq = ++state.seq.ohlcv;
    teardownChart();
    state.ohlcv.status = 'loading';
    state.ohlcv.showAllRows = false;
    state.ohlcv.hoverIndex = null;
    moduleRoot.innerHTML = loadingModuleHTML('ohlcv');
    try {
      const tickerPromise = apiGet('ticker/?id=' + encodeURIComponent(coinId), { key: 'ticker:' + coinId, ttl: TTL.ticker, force: !!force }).catch(() => null);
      const results = await Promise.all([
        apiGet('coin/ohlcv/?coin=' + encodeURIComponent(coinId) + '&limit=365', { key: 'ohlcv:' + coinId, ttl: TTL.ohlcv, force: !!force }),
        tickerPromise
      ]);
      const oRes = results[0];
      const tRes = results[1];
      const candles = normalizeCandles(oRes.json && oRes.json.data);
      if (!candles.length) throw userError('No stored daily candles were returned for this asset.');

      let meta = null;
      let tickerSynced = null;
      if (tRes && tRes.json && Array.isArray(tRes.json.data) && tRes.json.data[0]) {
        const normalized = normalizeCoin(tRes.json.data[0]);
        if (normalized) {
          meta = normalized;
          tickerSynced = (tRes.json.meta && tRes.json.meta.synced_at) || null;
          registerCoin(meta);
        }
      }
      if (!meta) {
        const known = getCoinMeta(coinId);
        const last = candles[candles.length - 1];
        const supply = Number.isFinite(known.circulatingSupply) && known.circulatingSupply > 0 ? known.circulatingSupply : NaN;
        meta = Object.assign({}, known, {
          price: last.close,
          marketCap: known.marketCap > 0 ? known.marketCap : (Number.isFinite(supply) ? last.close * supply : 0),
          change24h: candles.length > 1 ? ((last.close - candles[candles.length - 2].close) / candles[candles.length - 2].close) * 100 : known.change24h
        });
      }
      if (seq !== state.seq.ohlcv || state.tool !== 'ohlcv') return;

      const snap = state.ohlcv;
      snap.status = 'ready';
      snap.error = null;
      snap.source = 'live';
      snap.coinId = coinId;
      snap.meta = meta;
      snap.candles = candles;
      snap.fetchedAt = oRes.fetchedAt;
      snap.cached = oRes.cacheHit;
      snap.syncedAt = tickerSynced;
      snap.showAllRows = false;
      snap.hoverIndex = null;
      renderOhlcv();
      updateDocumentMeta();
    } catch (err) {
      if (seq !== state.seq.ohlcv || state.tool !== 'ohlcv') return;
      const base = getCoinMeta(coinId);
      const candles = buildDemoCandles(base);
      const last = candles[candles.length - 1];
      const supply = Number.isFinite(base.circulatingSupply) && base.circulatingSupply > 0 ? base.circulatingSupply : NaN;
      const meta = Object.assign({}, base, {
        price: last.close,
        marketCap: base.marketCap > 0 ? base.marketCap : (Number.isFinite(supply) ? last.close * supply : 0)
      });
      const snap = state.ohlcv;
      snap.status = 'ready';
      snap.error = friendlyError(err);
      snap.source = 'demo';
      snap.coinId = coinId;
      snap.meta = meta;
      snap.candles = candles;
      snap.fetchedAt = Date.now();
      snap.cached = false;
      snap.syncedAt = null;
      snap.showAllRows = false;
      snap.hoverIndex = null;
      renderOhlcv();
      updateDocumentMeta();
    }
  }

  function getOhlcvView() {
    const o = state.ohlcv;
    const days = (TIMEFRAMES[o.timeframe] || TIMEFRAMES['90d']).days;
    return o.candles.slice(Math.max(0, o.candles.length - days));
  }

  function getOhlcvStats(view, meta) {
    if (!view.length) return { ret: NaN, high: NaN, low: NaN, avgVol: NaN, change24h: NaN };
    const first = view[0];
    const last = view[view.length - 1];
    let high = -Infinity;
    let low = Infinity;
    let volSum = 0;
    view.forEach((c) => {
      if (c.high > high) high = c.high;
      if (c.low < low) low = c.low;
      volSum += c.volume;
    });
    let change24h = meta && Number.isFinite(meta.change24h) ? meta.change24h : NaN;
    const all = state.ohlcv.candles;
    if (all.length > 1 && !Number.isFinite(meta.change24h)) {
      change24h = ((all[all.length - 1].close - all[all.length - 2].close) / all[all.length - 2].close) * 100;
    }
    return {
      ret: ((last.close - first.open) / first.open) * 100,
      high, low, avgVol: volSum / view.length, change24h
    };
  }

  function ohlcvTableHTML(view) {
    const o = state.ohlcv;
    const meta = o.meta || getCoinMeta(state.coinId);
    const ordered = view.slice().reverse();
    const rows = o.showAllRows ? ordered : ordered.slice(0, 12);
    const body = rows.map((c) => {
      const change = ((c.close - c.open) / c.open) * 100;
      return '<tr>' +
        '<td>' + fmtIsoDate(c.t) + '</td>' +
        '<td class="num-col">' + fmtPrice(c.open) + '</td>' +
        '<td class="num-col">' + fmtPrice(c.high) + '</td>' +
        '<td class="num-col">' + fmtPrice(c.low) + '</td>' +
        '<td class="num-col close-cell">' + fmtPrice(c.close) + '</td>' +
        '<td class="num-col">' + fmtCompactUsd(c.volume) + '</td>' +
        '<td class="num-col">' + deltaBadge(change) + '</td>' +
      '</tr>';
    }).join('');
    return '<div class="table-scroll"><table class="data-table ohlcv-table">' +
      '<caption class="sr-only">Daily OHLCV data for ' + esc(meta.name) + ' (' + esc(meta.symbol) + ') in USD, newest first</caption>' +
      '<thead><tr><th scope="col">Date (UTC)</th><th scope="col" class="num-col">Open</th><th scope="col" class="num-col">High</th><th scope="col" class="num-col">Low</th><th scope="col" class="num-col">Close</th><th scope="col" class="num-col">Volume</th><th scope="col" class="num-col">Change</th></tr></thead>' +
      '<tbody>' + body + '</tbody></table></div>';
  }

  function renderOhlcv() {
    const o = state.ohlcv;
    const meta = o.meta;
    if (!meta) return;
    const view = getOhlcvView();
    if (!view.length) return;
    const stats = getOhlcvStats(view, meta);
    const tf = TIMEFRAMES[o.timeframe] || TIMEFRAMES['90d'];
    const note = o.source === 'live' ? liveSourceNote(o) : 'Illustrative data · not live';
    const first = view[0];
    const last = view[view.length - 1];
    const highDist = ((stats.high - last.close) / last.close) * 100;
    const lowDist = ((last.close - stats.low) / last.close) * 100;

    teardownChart();
    moduleRoot.innerHTML = '<div class="module module-ohlcv">' +
      moduleHeadHTML('ohlcv', { status: o.source, note, primaryLabel: 'Export CSV', primaryIcon: 'download', showRefresh: true }) +
      feedAlertHTML(o) +
      '<div class="control-bar panel">' +
        '<div class="control-group"><span class="control-label">Asset</span>' + coinPickerHTML(meta) + '</div>' +
        '<div class="control-group"><span class="control-label">Timeframe</span>' +
          '<div class="segmented" role="group" aria-label="Chart timeframe">' +
            Object.keys(TIMEFRAMES).map((key) => '<button type="button" data-action="timeframe" data-value="' + key + '" class="' + (o.timeframe === key ? 'is-active' : '') + '" aria-pressed="' + (o.timeframe === key ? 'true' : 'false') + '">' + TIMEFRAMES[key].label + '</button>').join('') +
          '</div>' +
        '</div>' +
        '<div class="control-hint">' + icon('info') + 'Daily UTC candles · ' + o.candles.length + ' available' + (o.source === 'live' && o.cached ? ' · served from local cache' : '') + '</div>' +
      '</div>' +
      '<section class="asset-strip panel" aria-label="Asset summary">' +
        '<div class="asset-id">' + coinAvatar(meta.symbol, 'lg') +
          '<div class="asset-id-text">' +
            '<div class="asset-title"><h3>' + esc(meta.name) + '</h3><span class="tag tag-sm">' + esc(meta.symbol) + '</span></div>' +
            '<p class="asset-sub">' + (meta.rank > 0 ? 'Rank #' + meta.rank + ' · ' : '') + 'Daily UTC candles · ' + (o.source === 'live' ? 'CoinLore v2' : 'Demo snapshot') + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="asset-price"><span class="price-large">' + fmtPrice(last.close) + '</span>' + deltaBadge(stats.change24h) + '</div>' +
        '<dl class="asset-stats">' +
          '<div class="asset-stat"><dt class="micro-label">Period Return</dt><dd><strong class="' + (stats.ret >= 0 ? 'color-up' : 'color-down') + '">' + fmtPct(stats.ret) + '</strong><small>' + tf.phrase + ' · open → close</small></dd></div>' +
          '<div class="asset-stat"><dt class="micro-label">Period High</dt><dd><strong>' + fmtPrice(stats.high) + '</strong><small>' + fmtPct(-highDist, 1, false) + ' below high</small></dd></div>' +
          '<div class="asset-stat"><dt class="micro-label">Period Low</dt><dd><strong>' + fmtPrice(stats.low) + '</strong><small>' + fmtPct(lowDist, 1, false) + ' above low</small></dd></div>' +
          '<div class="asset-stat"><dt class="micro-label">Avg Daily Volume</dt><dd><strong>' + fmtCompactUsd(stats.avgVol) + '</strong><small>' + view.length + ' sessions</small></dd></div>' +
        '</dl>' +
      '</section>' +
      '<section class="card chart-panel" aria-labelledby="chart-title">' +
        '<div class="chart-head">' +
          '<div class="chart-head-copy">' +
            '<p class="micro-label" id="chart-title">Price action · ' + tf.title + ' · ' + (o.chartType === 'candles' ? 'Candlesticks' : 'Line') + '</p>' +
            '<div class="ohlc-readout" data-ohlc-readout></div>' +
          '</div>' +
          '<div class="chart-controls">' +
            '<div class="segmented segmented-sm" role="group" aria-label="Chart style">' +
              '<button type="button" data-action="chart-type" data-value="candles" class="' + (o.chartType === 'candles' ? 'is-active' : '') + '" aria-pressed="' + (o.chartType === 'candles' ? 'true' : 'false') + '">Candles</button>' +
              '<button type="button" data-action="chart-type" data-value="line" class="' + (o.chartType === 'line' ? 'is-active' : '') + '" aria-pressed="' + (o.chartType === 'line' ? 'true' : 'false') + '">Line</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="chart-stage"><canvas id="ohlcvCanvas" role="img" aria-label="' + esc(meta.name) + ' ' + tf.title + ' daily ' + (o.chartType === 'candles' ? 'candlestick' : 'line') + ' chart with volume. Exact values are available in the OHLCV summary table below."></canvas></div>' +
        '<div class="chart-foot"><span>' + icon('pulse') + 'Hover or tap the chart to inspect a candle</span><span class="mono">' + fmtDateShort(first.t) + ' → ' + fmtDateShort(last.t) + '</span></div>' +
      '</section>' +
      '<section class="card data-panel" aria-labelledby="ohlcv-table-title">' +
        '<div class="panel-head">' +
          '<div class="panel-head-copy"><p class="micro-label">Daily data</p><h3 id="ohlcv-table-title">OHLCV summary</h3><p>Newest first · values in USD · ' + view.length + ' candles in the active timeframe</p></div>' +
          (view.length > 12 ? '<button type="button" class="btn-mini" data-action="toggle-rows" aria-expanded="' + (o.showAllRows ? 'true' : 'false') + '">' + (o.showAllRows ? 'Show latest 12 rows' : 'Show all ' + view.length + ' rows') + '</button>' : '') +
        '</div>' +
        '<div id="ohlcvTableWrap">' + ohlcvTableHTML(view) + '</div>' +
      '</section>' +
    '</div>';
    initOhlcvChart();
  }

  function updateOhlcvTable() {
    const o = state.ohlcv;
    const view = getOhlcvView();
    const wrap = document.getElementById('ohlcvTableWrap');
    if (wrap) wrap.innerHTML = ohlcvTableHTML(view);
    const btn = moduleRoot ? moduleRoot.querySelector('[data-action="toggle-rows"]') : null;
    if (btn) {
      btn.textContent = o.showAllRows ? 'Show latest 12 rows' : 'Show all ' + view.length + ' rows';
      btn.setAttribute('aria-expanded', o.showAllRows ? 'true' : 'false');
    }
  }

  function syncChartTypeControls() {
    const o = state.ohlcv;
    if (!moduleRoot) return;
    moduleRoot.querySelectorAll('[data-action="chart-type"]').forEach((btn) => {
      const active = btn.dataset.value === o.chartType;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const title = document.getElementById('chart-title');
    if (title) title.textContent = 'Price action · ' + (TIMEFRAMES[o.timeframe] || TIMEFRAMES['90d']).title + ' · ' + (o.chartType === 'candles' ? 'Candlesticks' : 'Line');
    const canvas = document.getElementById('ohlcvCanvas');
    if (canvas && o.meta) {
      canvas.setAttribute('aria-label', o.meta.name + ' ' + (TIMEFRAMES[o.timeframe] || TIMEFRAMES['90d']).title + ' daily ' + (o.chartType === 'candles' ? 'candlestick' : 'line') + ' chart with volume. Exact values are available in the OHLCV summary table below.');
    }
  }

  function exportOhlcvCsv() {
    const o = state.ohlcv;
    if (!o || o.status !== 'ready' || !o.candles.length || !o.meta) {
      showToast('No historical data is ready to export yet.');
      return;
    }
    const view = getOhlcvView();
    const meta = o.meta;
    const tf = TIMEFRAMES[o.timeframe] || TIMEFRAMES['90d'];
    const lines = ['date,open,high,low,close,volume'];
    view.forEach((c) => {
      lines.push([
        fmtIsoDate(c.t),
        c.rawOpen !== undefined ? c.rawOpen : c.open,
        c.rawHigh !== undefined ? c.rawHigh : c.high,
        c.rawLow !== undefined ? c.rawLow : c.low,
        c.rawClose !== undefined ? c.rawClose : c.close,
        c.rawVolume !== undefined ? c.rawVolume : c.volume
      ].join(','));
    });
    const csv = '\uFEFF' + lines.join('\r\n') + '\r\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'cryptoscope-' + meta.symbol.toLowerCase() + '-' + o.timeframe + '-' + (o.source === 'demo' ? 'demo-' : '') + 'ohlcv.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('Exported ' + view.length + ' ' + tf.label + ' candles' + (o.source === 'demo' ? ' from the demo snapshot' : '') + ' as CSV.');
  }

  function updateOhlcReadout() {
    const o = state.ohlcv;
    const el = moduleRoot ? moduleRoot.querySelector('[data-ohlc-readout]') : null;
    if (!el) return;
    const view = getOhlcvView();
    if (!view.length) { el.innerHTML = ''; return; }
    let idx = o.hoverIndex;
    if (idx === null || idx === undefined || idx < 0 || idx >= view.length) idx = view.length - 1;
    const c = view[idx];
    const change = ((c.close - c.open) / c.open) * 100;
    el.innerHTML = '<span class="readout-date">' + fmtDateShort(c.t) + '</span>' +
      '<span>O<strong>' + fmtPrice(c.open) + '</strong></span>' +
      '<span>H<strong>' + fmtPrice(c.high) + '</strong></span>' +
      '<span>L<strong>' + fmtPrice(c.low) + '</strong></span>' +
      '<span>C<strong>' + fmtPrice(c.close) + '</strong></span>' +
      '<span>V<strong>' + fmtCompactUsd(c.volume) + '</strong></span>' +
      '<span class="' + (change >= 0 ? 'up' : 'down') + '">' + fmtPct(change) + '</span>';
  }

  function drawTag(ctx, text, x, y, options) {
    const opts = options || {};
    const font = '500 11px Inter, -apple-system, "Segoe UI", sans-serif';
    ctx.save();
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const padX = 8;
    const h = opts.height || 22;
    const w = Math.max(opts.minWidth || 0, ctx.measureText(text).width + padX * 2);
    const left = clamp(x, opts.minX !== undefined ? opts.minX : 0, opts.maxX !== undefined ? opts.maxX : 100000) - w / 2;
    const top = y - h / 2;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(left, top, w, h, h / 2);
    } else {
      const r = h / 2;
      ctx.moveTo(left + r, top);
      ctx.arcTo(left + w, top, left + w, top + h, r);
      ctx.arcTo(left + w, top + h, left, top + h, r);
      ctx.arcTo(left, top + h, left, top, r);
      ctx.arcTo(left, top, left + w, top, r);
      ctx.closePath();
    }
    ctx.fillStyle = opts.bg || COLORS.surfaceStrong;
    ctx.fill();
    if (opts.border) {
      ctx.strokeStyle = opts.border;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = opts.color || COLORS.ink;
    ctx.fillText(text, left + w / 2, y + 0.5);
    ctx.restore();
  }

  function drawOhlcvChart() {
    const canvas = document.getElementById('ohlcvCanvas');
    if (!canvas) return;
    const stage = canvas.parentElement;
    const width = stage ? stage.clientWidth : 0;
    const height = stage ? stage.clientHeight : 0;
    if (width < 40 || height < 40) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelW = Math.round(width * dpr);
    const pixelH = Math.round(height * dpr);
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const view = getOhlcvView();
    const n = view.length;
    if (!n) { chartGeom = null; return; }
    const o = state.ohlcv;
    const compact = width < 540;
    const padL = compact ? 6 : 10;
    const padR = compact ? 58 : 74;
    const padT = 14;
    const padB = 24;
    const innerW = width - padL - padR;
    const innerH = height - padT - padB;
    const volH = Math.max(38, Math.round(innerH * 0.16));
    const gap = 18;
    const priceH = Math.max(60, innerH - volH - gap);
    const priceTop = padT;
    const priceBottom = priceTop + priceH;
    const volTop = priceBottom + gap;
    const volBottom = volTop + volH;
    const plotW = innerW;
    const step = plotW / n;
    const xFor = (i) => padL + step * (i + 0.5);

    let minP = Infinity;
    let maxP = -Infinity;
    view.forEach((c) => {
      const hi = o.chartType === 'line' ? c.close : c.high;
      const lo = o.chartType === 'line' ? c.close : c.low;
      if (hi > maxP) maxP = hi;
      if (lo < minP) minP = lo;
    });
    if (!Number.isFinite(minP) || !Number.isFinite(maxP)) return;
    if (minP === maxP) {
      minP -= Math.abs(minP) * 0.02 || 1;
      maxP += Math.abs(maxP) * 0.02 || 1;
    }
    const pricePad = (maxP - minP) * 0.08;
    minP -= pricePad;
    maxP += pricePad;
    const yFor = (p) => priceTop + ((maxP - p) / (maxP - minP)) * priceH;

    const fontAxis = '500 11px Inter, -apple-system, "Segoe UI", sans-serif';
    ctx.font = fontAxis;
    ctx.textBaseline = 'middle';

    /* Horizontal grid + right price axis */
    const gridLines = 4;
    ctx.lineWidth = 1;
    for (let g = 0; g <= gridLines; g += 1) {
      const price = maxP - ((maxP - minP) * g) / gridLines;
      const y = Math.round(yFor(price)) + 0.5;
      ctx.strokeStyle = COLORS.hairline;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
      ctx.fillStyle = COLORS.muted;
      ctx.textAlign = 'left';
      ctx.fillText(fmtAxisPrice(price), padL + plotW + 8, clamp(yFor(price), priceTop + 8, priceBottom - 8));
    }

    /* Date axis ticks */
    const tickCount = compact ? 4 : 5;
    const tickIdx = [];
    for (let k = 0; k < tickCount; k += 1) {
      const idx = Math.round(((n - 1) * k) / (tickCount - 1));
      if (tickIdx.indexOf(idx) < 0) tickIdx.push(idx);
    }
    const longRange = (o.timeframe === '1y') || n > 120;
    ctx.fillStyle = COLORS.muted;
    ctx.font = fontAxis;
    ctx.textBaseline = 'middle';
    tickIdx.forEach((idx) => {
      const text = fmtChartDate(view[idx].t, longRange);
      const x = xFor(idx);
      const tw = ctx.measureText(text).width;
      if (idx === 0) {
        ctx.textAlign = 'left';
        ctx.fillText(text, padL, volBottom + 15);
      } else if (idx === n - 1) {
        ctx.textAlign = 'right';
        ctx.fillText(text, padL + plotW, volBottom + 15);
      } else {
        ctx.textAlign = 'center';
        ctx.fillText(text, clamp(x, padL + tw / 2, padL + plotW - tw / 2), volBottom + 15);
      }
    });

    /* Volume pane */
    let maxVol = 0;
    view.forEach((c) => { if (c.volume > maxVol) maxVol = c.volume; });
    const barW = Math.max(1, Math.min(step * 0.62, 13));
    ctx.strokeStyle = COLORS.hairline;
    ctx.beginPath();
    ctx.moveTo(padL, Math.round(volBottom) + 0.5);
    ctx.lineTo(padL + plotW, Math.round(volBottom) + 0.5);
    ctx.stroke();
    ctx.fillStyle = COLORS.muted;
    ctx.font = fontAxis;
    ctx.textAlign = 'left';
    ctx.fillText('VOL', padL, volTop - 9);
    if (maxVol > 0) {
      view.forEach((c, i) => {
        const h = Math.max(1, (c.volume / maxVol) * (volH - 2));
        const x = Math.round(xFor(i) - barW / 2);
        const y = volBottom - h;
        const up = c.close >= c.open;
        ctx.fillStyle = up ? 'rgba(74, 222, 128, 0.34)' : 'rgba(248, 113, 113, 0.34)';
        ctx.fillRect(x, y, barW, h);
      });
    }

    /* Price marks */
    if (o.chartType === 'line') {
      const grad = ctx.createLinearGradient(0, priceTop, 0, priceBottom);
      grad.addColorStop(0, 'rgba(166, 146, 252, 0.26)');
      grad.addColorStop(1, 'rgba(166, 146, 252, 0)');
      ctx.beginPath();
      view.forEach((c, i) => {
        const x = xFor(i);
        const y = yFor(c.close);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.lineTo(xFor(n - 1), priceBottom);
      ctx.lineTo(xFor(0), priceBottom);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      view.forEach((c, i) => {
        const x = xFor(i);
        const y = yFor(c.close);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = COLORS.accent;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(166, 146, 252, 0.55)';
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.restore();

      const lastX = xFor(n - 1);
      const lastY = yFor(view[n - 1].close);
      ctx.beginPath();
      ctx.arc(lastX, lastY, 5, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.surfaceStrong;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(lastX, lastY, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.accent;
      ctx.fill();
    } else {
      const bodyW = Math.max(1, Math.min(step * 0.62, 13));
      view.forEach((c, i) => {
        const xCenter = xFor(i);
        const up = c.close >= c.open;
        const color = up ? COLORS.success : COLORS.danger;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const x = Math.round(xCenter) + 0.5;
        ctx.moveTo(x, yFor(c.high));
        ctx.lineTo(x, yFor(c.low));
        ctx.stroke();

        const yOpen = yFor(c.open);
        const yClose = yFor(c.close);
        const top = Math.min(yOpen, yClose);
        const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));
        const bx = xCenter - bodyW / 2;
        ctx.fillStyle = color;
        ctx.fillRect(bx, top, bodyW, bodyH);
      });
    }

    /* Latest close line + price tag */
    const last = view[n - 1];
    const lastLineY = Math.round(yFor(last.close)) + 0.5;
    ctx.save();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = 'rgba(245, 245, 245, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, lastLineY);
    ctx.lineTo(padL + plotW, lastLineY);
    ctx.stroke();
    ctx.restore();
    drawTag(ctx, fmtAxisPrice(last.close), padL + plotW + 8 + (padR - 8) / 2, clamp(yFor(last.close), priceTop + 11, priceBottom - 11), {
      bg: COLORS.surfaceStrong, border: COLORS.hairlineStrong, color: COLORS.ink,
      minWidth: Math.min(padR - 12, 60), maxX: width - 4 - (padR - 12) / 2, minX: 0
    });

    /* Crosshair */
    let hoverIndex = o.hoverIndex;
    if (hoverIndex === null || hoverIndex === undefined || hoverIndex < 0 || hoverIndex >= n) hoverIndex = null;
    chartGeom = { left: padL, plotW, n };

    if (hoverIndex !== null) {
      const c = view[hoverIndex];
      const hx = xCenterRounded(xFor(hoverIndex));
      const hy = yFor(c.close);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(166, 146, 252, 0.48)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx, priceTop);
      ctx.lineTo(hx, volBottom);
      ctx.stroke();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(166, 146, 252, 0.72)';
      ctx.beginPath();
      ctx.moveTo(padL, Math.round(hy) + 0.5);
      ctx.lineTo(padL + plotW, Math.round(hy) + 0.5);
      ctx.stroke();
      ctx.restore();

      if (n <= 120 || step > 2.2) {
        const hi = yFor(c.high);
        const lo = yFor(c.low);
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 245, 245, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, hi);
        ctx.lineTo(hx, lo);
        ctx.stroke();
        ctx.restore();
      }
      if (o.chartType === 'line') {
        ctx.beginPath();
        ctx.arc(xFor(hoverIndex), hy, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.accent;
        ctx.fill();
        ctx.strokeStyle = COLORS.canvas;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      drawTag(ctx, fmtAxisPrice(c.close), padL + plotW + 8 + (padR - 8) / 2, clamp(hy, priceTop + 11, priceBottom - 11), {
        bg: COLORS.surfaceStrong, border: COLORS.accent, color: COLORS.ink,
        minWidth: Math.min(padR - 12, 60), maxX: width - 4 - (padR - 12) / 2, minX: 0
      });
      const dateText = fmtDateShort(c.t);
      drawTag(ctx, dateText, xFor(hoverIndex), volBottom + 15, {
        bg: COLORS.surfaceStrong, border: COLORS.hairlineStrong, color: COLORS.ink,
        maxX: width - 6, minX: 6
      });
    }
  }

  function xCenterRounded(x) {
    return Math.round(x) + 0.5;
  }

  function onChartPointer(event) {
    if (!chartGeom) return;
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const x = (event.clientX - rect.left) * (canvas.clientWidth / rect.width);
    const geom = chartGeom;
    if (geom.plotW <= 0) return;
    let idx = Math.floor(((x - geom.left) / geom.plotW) * geom.n);
    idx = clamp(idx, 0, geom.n - 1);
    if (state.ohlcv.hoverIndex !== idx) {
      state.ohlcv.hoverIndex = idx;
      updateOhlcReadout();
      drawOhlcvChart();
    }
  }

  function initOhlcvChart() {
    teardownChart();
    const canvas = document.getElementById('ohlcvCanvas');
    if (!canvas) return;
    const stage = canvas.parentElement;
    canvas.addEventListener('pointermove', onChartPointer);
    canvas.addEventListener('pointerdown', onChartPointer);
    canvas.addEventListener('pointerleave', () => {
      if (state.ohlcv.hoverIndex !== null) {
        state.ohlcv.hoverIndex = null;
        updateOhlcReadout();
        drawOhlcvChart();
      }
    });
    updateOhlcReadout();
    if (typeof ResizeObserver !== 'undefined' && stage) {
      chartResizeObserver = new ResizeObserver(() => {
        if (chartRaf) window.cancelAnimationFrame(chartRaf);
        chartRaf = window.requestAnimationFrame(() => { chartRaf = 0; drawOhlcvChart(); });
      });
      chartResizeObserver.observe(stage);
    }
    window.requestAnimationFrame(() => {
      drawOhlcvChart();
      updateOhlcReadout();
    });
  }

  /* ========================================================================
     Module 03 — Technical Analysis & Signals
     ======================================================================== */

  function buildSignalSummary(ctx) {
    const tech = ctx.tech;
    const meta = ctx.meta;
    const levels = ctx.levels;
    const stats = ctx.stats;
    const rating = ratingKey(tech.rating);
    const info = RATING_META[rating];
    const ind = tech.indicators || {};
    const price = meta.price;
    const counts = {
      bullish: Math.max(0, tech.signals ? tech.signals.bullish : 0),
      neutral: Math.max(0, tech.signals ? tech.signals.neutral : 0),
      bearish: Math.max(0, tech.signals ? tech.signals.bearish : 0)
    };
    if (counts.bullish + counts.neutral + counts.bearish === 0) counts.neutral = 7;
    const total = counts.bullish + counts.neutral + counts.bearish;

    const maParts = [];
    if (Number.isFinite(ind.ema20)) maParts.push((price > ind.ema20 ? 'above' : 'below') + ' its 20-day EMA (' + fmtPrice(ind.ema20) + ')');
    if (Number.isFinite(ind.sma50)) maParts.push((price > ind.sma50 ? 'above' : 'below') + ' its 50-day SMA (' + fmtPrice(ind.sma50) + ')');
    if (Number.isFinite(ind.sma200)) maParts.push((price > ind.sma200 ? 'above' : 'below') + ' its 200-day SMA (' + fmtPrice(ind.sma200) + ')');
    const trendSentence = maParts.length
      ? meta.name + ' is trading ' + joinWithAnd(maParts) + '.'
      : meta.name + ' is trading at ' + fmtPrice(price) + '.';

    let rsiPhrase = '';
    if (Number.isFinite(ind.rsi14)) {
      const r = ind.rsi14;
      if (r >= 70) rsiPhrase = 'RSI(14) at ' + r.toFixed(1) + ' is in overbought territory, warning that momentum is stretched.';
      else if (r <= 30) rsiPhrase = 'RSI(14) at ' + r.toFixed(1) + ' is in oversold territory, warning that selling pressure is stretched.';
      else if (r >= 55) rsiPhrase = 'RSI(14) at ' + r.toFixed(1) + ' shows buyers setting the pace.';
      else if (r <= 45) rsiPhrase = 'RSI(14) at ' + r.toFixed(1) + ' sits below the midpoint, showing soft momentum.';
      else rsiPhrase = 'RSI(14) at ' + r.toFixed(1) + ' is balanced near the midpoint.';
    }
    let macdPhrase = '';
    if (Number.isFinite(ind.macd)) {
      if (ind.macd > price * 0.001) macdPhrase = 'MACD is above zero, confirming positive momentum.';
      else if (ind.macd < -price * 0.001) macdPhrase = 'MACD is below zero, confirming weak momentum.';
      else macdPhrase = 'MACD is hugging zero, offering little directional signal.';
    }
    const momentumSentence = [rsiPhrase, macdPhrase].filter(Boolean).join(' ');

    const mix = counts.bullish + ' bullish, ' + counts.neutral + ' neutral, and ' + counts.bearish + ' bearish signals';
    let ratingSentence = '';
    if (info.bias === 'Bullish') {
      ratingSentence = 'The daily technical model rates the setup ' + info.label + ' (' + mix + '). Buyers currently hold the structural edge; a close below the nearest support would be the first sign of deterioration.';
    } else if (info.bias === 'Bearish') {
      ratingSentence = 'The daily technical model rates the setup ' + info.label + ' (' + mix + '). Sellers currently hold the structural edge; a decisive reclaim of the nearest resistance would be the first sign of improvement.';
    } else {
      ratingSentence = 'The daily technical model rates the setup Neutral (' + mix + '). The evidence is mixed; traders would typically wait for a decisive close beyond the nearest level before treating direction as resolved.';
    }

    return {
      rating, bias: info.bias, ratingLabel: info.label, counts, total,
      narrative: [trendSentence, momentumSentence, ratingSentence].filter(Boolean).join(' '),
      rsi: ind.rsi14, macd: ind.macd, adx: ind.adx14
    };
  }

  function buildRiskNotes(ctx) {
    const summary = ctx.summary;
    const stats = ctx.stats;
    const meta = ctx.meta;
    const tech = ctx.tech;
    const levels = ctx.levels;
    const ind = tech.indicators || {};
    const price = meta.price;
    const levelsEstimated = levels && levels.source !== 'candles';
    const notes = [];

    let riskScore = 0;
    const vol = stats.realizedVol30;
    const rsi = ind.rsi14;
    const adx = ind.adx14;
    const rr = stats.rr;
    if (Number.isFinite(vol)) {
      if (vol >= 80) riskScore += 2;
      else if (vol >= 55) riskScore += 1;
    }
    if (Number.isFinite(rsi) && (rsi >= 70 || rsi <= 30)) riskScore += 1;
    if (Number.isFinite(rr) && rr < 1) riskScore += 1;
    if (Number.isFinite(adx) && adx >= 40) riskScore += 1;
    if (summary.bias === 'Bearish') riskScore += 1;
    let riskLabel = 'Contained';
    let riskTone = 'success';
    if (riskScore >= 4) { riskLabel = 'Elevated'; riskTone = 'danger'; }
    else if (riskScore >= 2) { riskLabel = 'Moderate'; riskTone = 'warning'; }

    /* 1. Trend alignment */
    const above = [];
    const below = [];
    [['20-day EMA', ind.ema20], ['50-day SMA', ind.sma50], ['200-day SMA', ind.sma200]].forEach((pair) => {
      if (Number.isFinite(pair[1])) {
        if (price > pair[1]) above.push(pair[0]); else below.push(pair[0]);
      }
    });
    let trendText;
    if (above.length + below.length === 0) trendText = 'Moving averages were not available for this snapshot, so trend alignment could not be scored.';
    else if (below.length === 0) trendText = 'Price is above all three key moving averages (' + joinWithAnd(above) + '), aligning with the ' + summary.bias.toLowerCase() + ' daily rating.';
    else if (above.length === 0) trendText = 'Price is below all three key moving averages (' + joinWithAnd(below) + '), a structurally bearish alignment that matches the ' + summary.bias.toLowerCase() + ' rating.';
    else trendText = 'Price is above ' + joinWithAnd(above) + ' but below ' + joinWithAnd(below) + ', leaving the trend structure mixed.';
    notes.push({
      tone: summary.bias === 'Bullish' ? 'success' : summary.bias === 'Bearish' ? 'danger' : 'neutral',
      title: 'Trend alignment',
      text: trendText
    });

    /* 2. Momentum stretch */
    let momentumTone = 'neutral';
    let momentumText;
    if (!Number.isFinite(rsi) && !Number.isFinite(ind.macd)) {
      momentumText = 'Momentum indicators were not available for this snapshot.';
    } else {
      const rsiText = Number.isFinite(rsi) ? 'RSI(14) at ' + rsi.toFixed(1) + ' (' + (rsi >= 70 ? 'overbought' : rsi <= 30 ? 'oversold' : rsi > 55 ? 'bullish tilt' : rsi < 45 ? 'bearish tilt' : 'neutral zone') + ')' : 'RSI(14) unavailable';
      const macdText = Number.isFinite(ind.macd) ? 'MACD at ' + fmtSignedPrice(ind.macd) + ' (' + (ind.macd > price * 0.001 ? 'above zero' : ind.macd < -price * 0.001 ? 'below zero' : 'near zero') + ')' : 'MACD unavailable';
      momentumText = rsiText + ' and ' + macdText + '. ' + (Number.isFinite(rsi) && rsi >= 70 ? 'Overbought readings can persist in strong trends, but the risk of a sharp pullback is higher.' : Number.isFinite(rsi) && rsi <= 30 ? 'Oversold readings can persist in downtrends; wait for evidence of stabilisation rather than assuming a bounce.' : (Number.isFinite(rsi) && rsi < 45 && Number.isFinite(ind.macd) && ind.macd < 0) ? 'Both readings lean soft, so rallies may meet supply until momentum improves.' : (Number.isFinite(rsi) && rsi > 55 && Number.isFinite(ind.macd) && ind.macd > 0) ? 'Momentum is supportive, though chasing extended moves adds risk.' : 'Momentum is not stretched in either direction.');
      if (Number.isFinite(rsi) && (rsi >= 70 || rsi <= 30)) momentumTone = 'warning';
      else if (summary.bias === 'Bearish') momentumTone = 'danger';
      else if (summary.bias === 'Bullish') momentumTone = 'success';
    }
    notes.push({ tone: momentumTone, title: 'Momentum stretch', text: momentumText });

    /* 3. Volatility */
    let volTone = 'neutral';
    let volText;
    if (stats.hasCandles && Number.isFinite(vol)) {
      if (vol >= 80) volTone = 'danger';
      else if (vol >= 55) volTone = 'warning';
      else volTone = 'success';
      volText = '30-day realised volatility is ' + vol.toFixed(1) + '% annualised' + (Number.isFinite(stats.atrPct) ? ', with ATR(14) at ' + stats.atrPct.toFixed(1) + '% of spot' : '') + '. Position sizing and stop distances normally need to respect this range.';
    } else {
      volText = 'Daily candle history was unavailable, so realised volatility and ATR could not be estimated for this snapshot.';
    }
    notes.push({ tone: volTone, title: 'Volatility', text: volText });

    /* 4. Level proximity */
    let levelTone = 'neutral';
    let levelText;
    if (Number.isFinite(stats.upPct) && Number.isFinite(stats.downPct)) {
      if (Number.isFinite(rr) && rr < 1) levelTone = 'warning';
      else if (Number.isFinite(rr) && rr >= 2) levelTone = 'success';
      levelText = 'The nearest resistance is ' + stats.upPct.toFixed(1) + '% above spot and the nearest support is ' + stats.downPct.toFixed(1) + '% below, implying ' + fmtRr(rr) + ' reward-to-risk to the first levels.' + (levelsEstimated ? ' Levels are estimated from moving averages because candle history was unavailable.' : '');
    } else {
      levelText = 'Support and resistance levels could not be estimated for this snapshot.';
    }
    notes.push({ tone: levelTone, title: 'Level proximity', text: levelText });

    return { label: riskLabel, tone: riskTone, notes };
  }

  function momentumRowHTML(opts) {
    return '<div class="indicator-row">' +
      '<div class="indicator-main">' +
        '<div class="indicator-name"><strong>' + esc(opts.name) + '</strong><small>' + esc(opts.note) + '</small></div>' +
        '<div class="indicator-value"><span class="indicator-number">' + opts.value + '</span><span class="badge badge-' + opts.tone + '">' + esc(opts.status) + '</span></div>' +
      '</div>' +
      (opts.extra || '') +
    '</div>';
  }

  function momentumCardHTML(tech, meta, summary) {
    const ind = tech.indicators || {};
    const price = meta.price;
    const rows = [];

    /* RSI */
    let rsiStatus = 'No data';
    let rsiTone = 'neutral';
    let rsiNote = 'Not returned for this asset.';
    let rsiValue = '—';
    let rsiExtra = '';
    if (Number.isFinite(ind.rsi14)) {
      const r = ind.rsi14;
      rsiValue = r.toFixed(1);
      if (r >= 70) { rsiStatus = 'Overbought'; rsiTone = 'warning'; rsiNote = 'Stretched to the upside; watch for exhaustion.'; }
      else if (r <= 30) { rsiStatus = 'Oversold'; rsiTone = 'warning'; rsiNote = 'Stretched to the downside; watch for stabilisation.'; }
      else if (r > 55) { rsiStatus = 'Bullish tilt'; rsiTone = 'success'; rsiNote = 'Buyers are setting the pace, but not stretched.'; }
      else if (r < 45) { rsiStatus = 'Bearish tilt'; rsiTone = 'danger'; rsiNote = 'Sellers are setting the pace, but not stretched.'; }
      else { rsiStatus = 'Neutral zone'; rsiTone = 'neutral'; rsiNote = 'Balanced momentum near the midpoint.'; }
      rsiExtra = '<div class="rsi-track" aria-hidden="true"><span class="rsi-marker" style="left:' + clamp(r, 0, 100).toFixed(1) + '%"></span></div>';
    }
    rows.push(momentumRowHTML({ name: 'RSI (14)', note: rsiNote, value: rsiValue, status: rsiStatus, tone: rsiTone, extra: rsiExtra }));

    /* MACD */
    let macdStatus = 'No data';
    let macdTone = 'neutral';
    let macdNote = 'Not returned for this asset.';
    if (Number.isFinite(ind.macd)) {
      if (ind.macd > price * 0.0012) { macdStatus = 'Bullish'; macdTone = 'success'; macdNote = 'MACD line sits above zero.'; }
      else if (ind.macd < -price * 0.0012) { macdStatus = 'Bearish'; macdTone = 'danger'; macdNote = 'MACD line sits below zero.'; }
      else { macdStatus = 'Flat'; macdTone = 'neutral'; macdNote = 'MACD line is hugging zero.'; }
      if (Number.isFinite(ind.macdSignal)) {
        macdNote += ' Signal line at ' + fmtPrice(ind.macdSignal) + '.';
      }
    }
    rows.push(momentumRowHTML({ name: 'MACD', note: macdNote, value: Number.isFinite(ind.macd) ? fmtSignedPrice(ind.macd) : '—', status: macdStatus, tone: macdTone }));

    /* Moving averages */
    [['EMA (20)', 'ema20', 'Short-term trend'], ['SMA (50)', 'sma50', 'Medium-term trend'], ['SMA (200)', 'sma200', 'Long-term trend']].forEach((item) => {
      const value = ind[item[1]];
      let status = 'No data';
      let tone = 'neutral';
      let note = 'Not returned for this asset.';
      let text = '—';
      if (Number.isFinite(value)) {
        text = fmtPrice(value);
        const diffPct = ((price - value) / value) * 100;
        if (diffPct > 0.2) { status = 'Price above'; tone = 'success'; note = item[2] + ' · price is ' + Math.abs(diffPct).toFixed(2) + '% above.'; }
        else if (diffPct < -0.2) { status = 'Price below'; tone = 'danger'; note = item[2] + ' · price is ' + Math.abs(diffPct).toFixed(2) + '% below.'; }
        else { status = 'At average'; tone = 'neutral'; note = item[2] + ' · price is within 0.2% of the average.'; }
      }
      rows.push(momentumRowHTML({ name: item[0], note: note, value: text, status: status, tone: tone }));
    });

    /* ADX */
    let adxStatus = 'No data';
    let adxNote = 'Not returned for this asset.';
    let adxValue = '—';
    if (Number.isFinite(ind.adx14)) {
      adxValue = ind.adx14.toFixed(1);
      if (ind.adx14 >= 25) { adxStatus = 'Strong trend'; adxNote = 'ADX ≥ 25: trend strength is elevated. Direction comes from price structure.'; }
      else if (ind.adx14 >= 20) { adxStatus = 'Developing'; adxNote = 'ADX 20–25: a trend is forming but not yet strong.'; }
      else { adxStatus = 'Range-bound'; adxNote = 'ADX < 20: choppy conditions; breakouts are less reliable.'; }
    }
    rows.push(momentumRowHTML({ name: 'ADX (14)', note: adxNote, value: adxValue, status: adxStatus, tone: 'neutral' }));

    return '<article class="card signal-card momentum-card" aria-labelledby="momentum-title">' +
      '<div class="card-head"><div class="card-head-copy"><p class="micro-label">Momentum indicators</p><h3 id="momentum-title">Momentum &amp; trend</h3></div><span class="tag tag-sm">Daily · 1D</span></div>' +
      '<div class="indicator-list">' + rows.join('') + '</div>' +
    '</article>';
  }

  function levelsCardHTML(levels, meta, stats, source) {
    const price = meta.price;
    const allLevels = [].concat(levels.resistances || [], levels.supports || []);
    const maxDist = Math.max(1, ...allLevels.map((l) => Math.abs((l.price / price - 1) * 100)));
    function rowHTML(tag, level, kind) {
      const distPct = (level.price / price - 1) * 100;
      const width = clamp((Math.abs(distPct) / maxDist) * 100, 6, 100);
      const synthetic = level.label === 'ATR(14) band' || level.label === 'Volatility band';
      return '<div class="level-row level-' + kind + '">' +
        '<span class="level-tag">' + tag + '</span>' +
        '<div class="level-main"><strong>' + fmtPrice(level.price) + '</strong><small>' + esc(level.label) + (synthetic ? ' · synthetic' : '') + '</small></div>' +
        '<div class="level-bar" aria-hidden="true"><span style="width:' + width.toFixed(1) + '%"></span></div>' +
        '<span class="level-dist">' + fmtPct(distPct, 1) + '</span>' +
      '</div>';
    }
    const rows = [];
    const res = levels.resistances || [];
    const sup = levels.supports || [];
    if (res[1]) rows.push(rowHTML('R2', res[1], 'resistance'));
    if (res[0]) rows.push(rowHTML('R1', res[0], 'resistance'));
    rows.push('<div class="level-row level-spot">' +
      '<span class="level-tag">SPOT</span>' +
      '<div class="level-main"><strong>' + fmtPrice(price) + '</strong><small>Reference price · CoinLore ticker</small></div>' +
      '<div class="level-bar" aria-hidden="true"><span style="width:100%"></span></div>' +
      '<span class="level-dist">Now</span>' +
    '</div>');
    if (sup[0]) rows.push(rowHTML('S1', sup[0], 'support'));
    if (sup[1]) rows.push(rowHTML('S2', sup[1], 'support'));

    const r1 = res[0];
    const s1 = sup[0];
    let note;
    if (r1 && s1 && Number.isFinite(stats.upPct) && Number.isFinite(stats.downPct)) {
      note = 'Nearest <strong>resistance</strong> is <strong>' + fmtPrice(r1.price) + '</strong> (' + esc(r1.label) + ', ' + fmtPct(stats.upPct, 1) + ' away). Nearest <strong>support</strong> is <strong>' + fmtPrice(s1.price) + '</strong> (' + esc(s1.label) + ', ' + fmtPct(-stats.downPct, 1) + ' away). Reward-to-risk to the first levels: <strong>' + fmtRr(stats.rr) + '</strong>.';
    } else {
      note = 'Not enough level data was available to estimate reward-to-risk for this snapshot.';
    }
    if (levels.source !== 'candles') note += ' Candle history was unavailable, so these levels are derived from moving averages and an estimated volatility band.';

    return '<article class="card signal-card levels-card" aria-labelledby="levels-title">' +
      '<div class="card-head"><div class="card-head-copy"><p class="micro-label">Key levels</p><h3 id="levels-title">Support &amp; resistance</h3></div><span class="tag tag-sm">' + (levels.source === 'candles' ? 'Swing levels' : 'Estimated levels') + '</span></div>' +
      '<div class="level-list">' + rows.join('') + '</div>' +
      '<p class="level-note">' + note + '</p>' +
    '</article>';
  }

  function riskCardHTML(risk) {
    return '<article class="card signal-card risk-card" aria-labelledby="risk-title">' +
      '<div class="card-head"><div class="card-head-copy"><p class="micro-label">Risk assessment</p><h3 id="risk-title">Risk notes</h3></div><span class="badge badge-' + risk.tone + '"><span class="badge-dot"></span>' + risk.label + ' risk</span></div>' +
      '<div class="risk-list">' +
        risk.notes.map((n) => '<div class="risk-item"><span class="legend-dot ' + n.tone + '"></span><div class="risk-item-copy"><strong>' + esc(n.title) + '</strong><p>' + esc(n.text) + '</p></div></div>').join('') +
      '</div>' +
      '<p class="level-note">Risk notes are generated from price structure and indicator readings for research only — not financial advice.</p>' +
    '</article>';
  }

  async function loadSignals(force) {
    const coinId = String(state.coinId);
    const seq = ++state.seq.signals;
    teardownChart();
    state.signals.status = 'loading';
    moduleRoot.innerHTML = loadingModuleHTML('signals');
    try {
      const results = await Promise.allSettled([
        apiGet('coin/technicals/?id=' + encodeURIComponent(coinId), { key: 'technicals:' + coinId, ttl: TTL.technicals, force: !!force }),
        apiGet('ticker/?id=' + encodeURIComponent(coinId), { key: 'ticker:' + coinId, ttl: TTL.ticker, force: !!force }),
        apiGet('coin/ohlcv/?coin=' + encodeURIComponent(coinId) + '&limit=365', { key: 'ohlcv:' + coinId, ttl: TTL.ohlcv, force: !!force })
      ]);
      const techRes = results[0];
      const tickRes = results[1];
      const ohlcvRes = results[2];
      if (techRes.status !== 'fulfilled') throw techRes.reason || new Error('Technical snapshot failed');
      const tech = normalizeTechnicals(techRes.value.json);
      if (!tech || !tech.rating || !RATING_META[ratingKey(tech.rating)]) throw userError('No daily technical snapshot was returned for this asset.');
      if (tickRes.status !== 'fulfilled') throw tickRes.reason || new Error('Ticker request failed');
      const rawTicker = tickRes.value.json && Array.isArray(tickRes.value.json.data) ? tickRes.value.json.data[0] : null;
      const meta = normalizeCoin(rawTicker);
      if (!meta || !(meta.price > 0)) throw userError('No ticker quote was returned for this asset.');
      registerCoin(meta);

      let candles = [];
      if (ohlcvRes.status === 'fulfilled') candles = normalizeCandles(ohlcvRes.value.json && ohlcvRes.value.json.data);
      if (seq !== state.seq.signals || state.tool !== 'signals') return;

      const hasCandles = candles.length >= 20;
      const levels = hasCandles ? computeLevels(candles, meta.price) : deriveLevelsFromTech(tech, meta.price);
      const stats = hasCandles ? computeRiskStats(candles, meta.price, levels) : computeRiskStatsNoCandles(tech, meta.price, levels);
      const summary = buildSignalSummary({ tech, meta, levels, stats, hasCandles });
      const risk = buildRiskNotes({ summary, stats, meta, tech, levels });

      const snap = state.signals;
      snap.status = 'ready';
      snap.error = null;
      snap.source = 'live';
      snap.coinId = coinId;
      snap.meta = meta;
      snap.tech = tech;
      snap.candles = candles;
      snap.levels = levels;
      snap.stats = stats;
      snap.summary = summary;
      snap.risk = risk;
      snap.hasCandles = hasCandles;
      snap.fetchedAt = Math.max(techRes.value.fetchedAt, tickRes.value.fetchedAt, ohlcvRes.status === 'fulfilled' ? ohlcvRes.value.fetchedAt : 0);
      snap.cached = techRes.value.cacheHit && tickRes.value.cacheHit && (ohlcvRes.status !== 'fulfilled' || ohlcvRes.value.cacheHit);
      snap.syncedAt = (tickRes.value.json.meta && tickRes.value.json.meta.synced_at) || null;
      renderSignals();
      updateDocumentMeta();
    } catch (err) {
      if (seq !== state.seq.signals || state.tool !== 'signals') return;
      const base = getCoinMeta(coinId);
      const candles = buildDemoCandles(base);
      const last = candles[candles.length - 1];
      const meta = Object.assign({}, base, { price: last.close });
      const tech = computeTechnicalsFromCandles(candles);
      const levels = computeLevels(candles, meta.price);
      const stats = computeRiskStats(candles, meta.price, levels);
      const summary = buildSignalSummary({ tech, meta, levels, stats, hasCandles: true });
      const risk = buildRiskNotes({ summary, stats, meta, tech, levels });
      const snap = state.signals;
      snap.status = 'ready';
      snap.error = friendlyError(err);
      snap.source = 'demo';
      snap.coinId = coinId;
      snap.meta = meta;
      snap.tech = tech;
      snap.candles = candles;
      snap.levels = levels;
      snap.stats = stats;
      snap.summary = summary;
      snap.risk = risk;
      snap.hasCandles = true;
      snap.fetchedAt = Date.now();
      snap.cached = false;
      snap.syncedAt = null;
      renderSignals();
      updateDocumentMeta();
    }
  }

  function renderSignals() {
    const s = state.signals;
    const meta = s.meta;
    if (!meta || !s.summary || !s.risk) return;
    const tech = s.tech;
    const summary = s.summary;
    const stats = s.stats;
    const levels = s.levels;
    const counts = summary.counts;
    const total = Math.max(1, summary.total);
    const bullW = (counts.bullish / total) * 100;
    const neutW = (counts.neutral / total) * 100;
    const bearW = (counts.bearish / total) * 100;
    const note = s.source === 'live' ? liveSourceNote(s) : 'Illustrative data · not live';
    const biasLower = summary.bias.toLowerCase();
    const s1 = levels && levels.supports ? levels.supports[0] : null;
    const r1 = levels && levels.resistances ? levels.resistances[0] : null;
    const emaGap = Number.isFinite(tech.indicators.ema20) ? ((meta.price / tech.indicators.ema20) - 1) * 100 : NaN;

    const updatedLabel = s.source === 'live' && tech.updatedAt ? fmtDateTimeUTC(tech.updatedAt) : 'Illustrative snapshot';

    teardownChart();
    moduleRoot.innerHTML = '<div class="module module-signals">' +
      moduleHeadHTML('signals', { status: s.source, note, primaryLabel: 'Analyze ' + meta.symbol, primaryIcon: PRIMARY_ICON.signals, showRefresh: false }) +
      feedAlertHTML(s) +
      '<div class="control-bar panel">' +
        '<div class="control-group"><span class="control-label">Asset</span>' + coinPickerHTML(meta) + '</div>' +
        '<div class="control-group"><span class="control-label">Timeframe</span><span class="badge badge-neutral">Daily (1D)</span></div>' +
        '<div class="control-hint">' + icon('info') + 'Bias maps the daily rating: buy / strong buy → Bullish, sell / strong sell → Bearish, neutral → Neutral.</div>' +
      '</div>' +
      '<section class="tape-strip panel" aria-label="Selected asset and price context">' +
        '<div class="tape-id">' + coinAvatar(meta.symbol, 'lg') +
          '<div class="asset-id-text">' +
            '<div class="asset-title"><h3>' + esc(meta.name) + '</h3><span class="tag tag-sm">' + esc(meta.symbol) + '</span></div>' +
            '<p class="asset-sub">' + (meta.rank > 0 ? 'Rank #' + meta.rank + ' · ' : '') + (s.source === 'live' ? 'CoinLore daily technicals & ticker' : 'Illustrative demo indicators') + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="tape-meta">' +
          '<span class="tape-price"><strong>' + fmtPrice(meta.price) + '</strong>' + deltaBadge(meta.change24h) + '</span>' +
          '<span>24h volume <strong>' + (meta.volume24h > 0 ? fmtCompactUsd(meta.volume24h) : '—') + '</strong></span>' +
          '<span>Updated <strong>' + esc(updatedLabel) + '</strong></span>' +
        '</div>' +
      '</section>' +
      '<div class="signal-grid">' +
        '<article class="card signal-card signal-hero" aria-labelledby="signal-summary-title">' +
          '<div class="card-head"><div class="card-head-copy"><p class="micro-label">Technical summary</p><h3 id="signal-summary-title">Trend bias</h3></div><span class="source-chip">' + (s.source === 'live' ? (tech.computed ? 'Computed snapshot' : 'CoinLore daily') : 'Demo computed') + '</span></div>' +
          '<div class="bias-display"><span class="bias-word bias-' + biasLower + '">' + summary.bias + '</span><span class="bias-badge ' + biasLower + '">Daily rating: ' + esc(summary.ratingLabel) + '</span></div>' +
          '<p class="bias-narrative">' + esc(summary.narrative) + '</p>' +
          '<div class="signal-meter" role="img" aria-label="' + counts.bullish + ' bullish, ' + counts.neutral + ' neutral, ' + counts.bearish + ' bearish signals">' +
            '<span class="meter-bull" style="width:' + bullW.toFixed(2) + '%"></span><span class="meter-neutral" style="width:' + neutW.toFixed(2) + '%"></span><span class="meter-bear" style="width:' + bearW.toFixed(2) + '%"></span>' +
          '</div>' +
          '<div class="signal-counts">' +
            '<span><span class="legend-dot up"></span>Bullish <strong>' + counts.bullish + '</strong></span>' +
            '<span><span class="legend-dot flat"></span>Neutral <strong>' + counts.neutral + '</strong></span>' +
            '<span><span class="legend-dot down"></span>Bearish <strong>' + counts.bearish + '</strong></span>' +
          '</div>' +
          '<div class="risk-summary signal-hero-stats">' +
            '<div class="risk-stat"><span class="micro-label">Price vs EMA 20</span><strong class="' + (Number.isFinite(emaGap) ? (emaGap >= 0 ? 'color-up' : 'color-down') : '') + '">' + (Number.isFinite(emaGap) ? fmtPct(emaGap, 2) : '—') + '</strong><small>Short-term trend gap</small></div>' +
            '<div class="risk-stat"><span class="micro-label">Key Support</span><strong>' + (s1 ? fmtPrice(s1.price) : '—') + '</strong><small>' + (s1 && Number.isFinite(stats.downPct) ? fmtPct(-stats.downPct, 1) + ' below spot' : 'Not available') + '</small></div>' +
            '<div class="risk-stat"><span class="micro-label">Key Resistance</span><strong>' + (r1 ? fmtPrice(r1.price) : '—') + '</strong><small>' + (r1 && Number.isFinite(stats.upPct) ? fmtPct(stats.upPct, 1) + ' above spot' : 'Not available') + '</small></div>' +
          '</div>' +
          '<div class="signal-foot"><span>Signal mix · ' + summary.total + ' inputs</span><span>Reward-to-risk to first levels <strong>' + fmtRr(stats.rr) + '</strong></span></div>' +
        '</article>' +
        momentumCardHTML(tech, meta, summary) +
        levelsCardHTML(levels, meta, stats, s.source) +
        riskCardHTML(s.risk) +
      '</div>' +
    '</div>';
  }

  /* ========================================================================
     Module 04 — Price Forecasts & Scenarios
     ======================================================================== */

  function normalizeForecast(raw, rawMeta, meta) {
    if (!raw || typeof raw !== 'object') throw userError('The live forecast payload was empty.');
    const st = raw.short_term;
    if (!st || !(num(st['7d']) > 0)) throw userError('The model does not publish a usable 7-day forecast for this asset right now.');
    const base = num(st['7d']);
    let low = num(st['7d_range'] && st['7d_range'].low, NaN);
    let high = num(st['7d_range'] && st['7d_range'].high, NaN);
    let tomorrow = num(st.tomorrow, NaN);
    const fallbackBand = Math.max(meta.price * 0.06, base * 0.05);
    if (!(low > 0)) low = Math.max(base - fallbackBand, base * 0.05);
    if (!(high > 0)) high = base + fallbackBand;
    if (low > base) low = base;
    if (high < base) high = base;
    if (!(tomorrow > 0)) tomorrow = (meta.price + base) / 2;

    let longTerm = null;
    if (raw.long_term && typeof raw.long_term === 'object') {
      const obj = {};
      Object.keys(raw.long_term).forEach((year) => {
        const v = num(raw.long_term[year], NaN);
        if (v > 0) obj[year] = v;
      });
      if (Object.keys(obj).length) longTerm = obj;
    }
    return {
      coinId: raw.coin_id != null ? String(raw.coin_id) : String(meta.id),
      symbol: raw.symbol || meta.symbol,
      currency: raw.currency || 'USD',
      tomorrow, sevenDay: base, low, high, longTerm,
      modelVersion: (rawMeta && rawMeta.model_version) || 'CoinLore model',
      generatedAt: (rawMeta && rawMeta.generated_at) || null,
      disclaimer: (rawMeta && rawMeta.disclaimer) || ''
    };
  }

  function buildScenarioSet(ctx) {
    const forecast = ctx.forecast;
    const spot = ctx.spot;
    const supply = ctx.supply;
    const horizon = ctx.horizon;
    const meta = ctx.meta;
    const currentYear = new Date().getUTCFullYear();
    const nextYear = currentYear + 1;
    const band = clamp((forecast.high - forecast.low) / (2 * spot), 0.08, 0.35);
    const bandPct = (band * 100).toFixed(1);

    let defs;
    let basis;
    let derived = false;
    let yearLabel = '';

    if (horizon === '1y') {
      const year = String(nextYear);
      let base;
      if (forecast.longTerm && forecast.longTerm[year] > 0) {
        base = forecast.longTerm[year];
        basis = 'Published ' + year + ' model target';
      } else {
        const drift7 = forecast.sevenDay / spot - 1;
        base = spot * (1 + clamp(drift7 * 6, -0.35, 0.70));
        basis = 'Derived from 7-day drift · no published ' + year + ' target';
        derived = true;
      }
      const cons = base * (1 - band);
      const bull = base * (1 + band);
      yearLabel = year;
      defs = [
        {
          key: 'conservative', label: 'Conservative', subtitle: 'Downside / low-end case', badge: 'Risk band low', badgeTone: 'neutral',
          target: cons,
          note: (derived ? 'Derived base less' : year + ' model target less') + ' a ' + bandPct + '% risk band taken from the 7-day range width.'
        },
        {
          key: 'base', label: 'Base', subtitle: 'Central model estimate', badge: derived ? 'Derived base' : 'Model base', badgeTone: 'primary',
          target: base,
          note: derived ? 'Extends the 7-day model drift at a modest multiple; no long-term target is published for this asset.' : 'Published ' + year + ' model price target, held as the central scenario.'
        },
        {
          key: 'bullish', label: 'Bullish', subtitle: 'Upside / high-end case', badge: 'Risk band high', badgeTone: 'success',
          target: bull,
          note: (derived ? 'Derived base plus' : year + ' model target plus') + ' a ' + bandPct + '% risk band taken from the 7-day range width.'
        }
      ];
    } else {
      basis = 'Model 7-day range (low · base · high)';
      defs = [
        { key: 'conservative', label: 'Conservative', subtitle: 'Downside / low-end case', badge: 'Range low', badgeTone: 'neutral', target: forecast.low, note: 'Lower bound of the model’s 7-day range — the downside scenario if volatility expands against the position.' },
        { key: 'base', label: 'Base', subtitle: 'Central model estimate', badge: 'Model base', badgeTone: 'primary', target: forecast.sevenDay, note: 'Central 7-day model projection. Treat it as the midpoint of a distribution, not a commitment.' },
        { key: 'bullish', label: 'Bullish', subtitle: 'Upside / high-end case', badge: 'Range high', badgeTone: 'success', target: forecast.high, note: 'Upper bound of the model’s 7-day range — the upside scenario if momentum accelerates.' }
      ];
    }

    defs.forEach((d) => {
      d.changePct = ((d.target / spot) - 1) * 100;
      d.impliedMcap = Number.isFinite(supply) && supply > 0 ? d.target * supply : NaN;
      d.mcapChangePct = Number.isFinite(d.impliedMcap) && meta.marketCap > 0 ? ((d.impliedMcap / meta.marketCap) - 1) * 100 : d.changePct;
    });

    const changes = defs.map((d) => d.changePct);
    const domainMin = Math.min(0, ...changes);
    const domainMax = Math.max(0, ...changes);
    const span = (domainMax - domainMin) || 1;
    const spotPos = ((0 - domainMin) / span) * 100;
    defs.forEach((d) => {
      d.pos = ((d.changePct - domainMin) / span) * 100;
      d.rangeLeft = Math.min(spotPos, d.pos);
      d.rangeWidth = Math.max(1, Math.abs(d.pos - spotPos));
      d.spotPos = spotPos;
    });

    return {
      horizon, basis, derived, year: yearLabel, bandPct,
      scenarios: defs, spotPos,
      derivedNextYearBase: horizon === '1y' && derived ? defs[1].target : null
    };
  }

  async function loadForecasts(force) {
    const coinId = String(state.coinId);
    const seq = ++state.seq.forecasts;
    teardownChart();
    state.forecasts.status = 'loading';
    moduleRoot.innerHTML = loadingModuleHTML('forecasts');
    try {
      const results = await Promise.all([
        apiGet('coin/forecast/?id=' + encodeURIComponent(coinId), { key: 'forecast:' + coinId, ttl: TTL.forecast, force: !!force }),
        apiGet('ticker/?id=' + encodeURIComponent(coinId), { key: 'ticker:' + coinId, ttl: TTL.ticker, force: !!force })
      ]);
      const fRes = results[0];
      const tRes = results[1];
      const rawMeta = (fRes.json && fRes.json.meta) || {};
      const rawF = fRes.json && fRes.json.data ? fRes.json.data : null;
      const rawTicker = tRes.json && Array.isArray(tRes.json.data) ? tRes.json.data[0] : null;
      const meta = normalizeCoin(rawTicker);
      if (!meta || !(meta.price > 0)) throw userError('No ticker quote was returned for this asset.');
      if (!rawF) throw userError('No price forecast was returned for this asset.');
      const forecast = normalizeForecast(rawF, rawMeta, meta);
      registerCoin(meta);
      if (seq !== state.seq.forecasts || state.tool !== 'forecasts') return;

      const snap = state.forecasts;
      snap.status = 'ready';
      snap.error = null;
      snap.source = 'live';
      snap.coinId = coinId;
      snap.meta = meta;
      snap.forecast = forecast;
      snap.fetchedAt = Math.max(fRes.fetchedAt, tRes.fetchedAt);
      snap.cached = fRes.cacheHit && tRes.cacheHit;
      snap.syncedAt = (tRes.json.meta && tRes.json.meta.synced_at) || null;
      renderForecasts();
      updateDocumentMeta();
    } catch (err) {
      if (seq !== state.seq.forecasts || state.tool !== 'forecasts') return;
      const base = getCoinMeta(coinId);
      const candles = buildDemoCandles(base);
      const last = candles[candles.length - 1];
      const meta = Object.assign({}, base, { price: Number.isFinite(base.price) && base.price > 0 ? base.price : last.close });
      const forecast = buildDemoForecast(meta, candles);
      const snap = state.forecasts;
      snap.status = 'ready';
      snap.error = friendlyError(err);
      snap.source = 'demo';
      snap.coinId = coinId;
      snap.meta = meta;
      snap.forecast = forecast;
      snap.fetchedAt = Date.now();
      snap.cached = false;
      snap.syncedAt = null;
      renderForecasts();
      updateDocumentMeta();
    }
  }

  function scenarioCardHTML(s, meta, spot, supply, horizonSet) {
    const capTxt = Number.isFinite(s.impliedMcap) ? fmtCompactUsd(s.impliedMcap) : '—';
    const mcapChangeTxt = Number.isFinite(s.mcapChangePct) ? fmtPct(s.mcapChangePct) : '—';
    const mcapCls = Number.isFinite(s.mcapChangePct) ? (s.mcapChangePct >= 0 ? 'color-up' : 'color-down') : '';
    return '<article class="card scenario-card scenario-' + s.key + (s.key === 'base' ? ' is-base' : '') + '">' +
      '<div class="scenario-head">' +
        '<div class="scenario-title"><h3>' + s.label + '</h3><span>' + esc(s.subtitle) + '</span></div>' +
        '<span class="badge badge-' + s.badgeTone + '">' + esc(s.badge) + '</span>' +
      '</div>' +
      '<div class="scenario-price">' +
        '<strong>' + fmtPrice(s.target) + '</strong>' +
        '<div class="scenario-price-row">' + deltaBadge(s.changePct) + '<span>vs spot ' + fmtPrice(spot) + '</span></div>' +
      '</div>' +
      '<div class="scenario-rows">' +
        '<div class="scenario-row"><span>Implied market cap</span><strong>' + capTxt + '</strong></div>' +
        '<div class="scenario-row"><span>Implied cap vs today</span><strong class="' + mcapCls + '">' + mcapChangeTxt + '</strong></div>' +
        '<div class="scenario-row"><span>Circulating supply held</span><strong>' + (Number.isFinite(supply) && supply > 0 ? fmtSupply(supply) + ' ' + esc(meta.symbol) : '—') + '</strong></div>' +
      '</div>' +
      '<div class="scenario-range" aria-hidden="true">' +
        '<div class="scenario-range-track">' +
          '<span class="scenario-range-fill" style="left:' + s.rangeLeft.toFixed(2) + '%;width:' + s.rangeWidth.toFixed(2) + '%"></span>' +
          '<span class="scenario-range-marker" style="left:' + s.pos.toFixed(2) + '%"></span>' +
        '</div>' +
        '<div class="scenario-range-labels"><span>Spot</span><span>' + s.label + ' target</span></div>' +
      '</div>' +
      '<p class="scenario-note">' + esc(s.note) + '</p>' +
    '</article>';
  }

  function horizonItemsHTML(forecast, meta, horizonSet, spot, supply) {
    const currentYear = new Date().getUTCFullYear();
    const items = [];
    if (forecast.longTerm) {
      const entries = Object.keys(forecast.longTerm)
        .filter((y) => /^\d{4}$/.test(y) && forecast.longTerm[y] > 0)
        .sort((a, b) => Number(a) - Number(b));
      entries.forEach((year, i) => {
        if (i < 4 || (i >= 3 && (i - 3) % 5 === 0)) {
          const value = forecast.longTerm[year];
          const change = ((value / spot) - 1) * 100;
          items.push('<div class="horizon-item"><span class="micro-label">' + year + '</span><strong>' + fmtPrice(value) + '</strong><small>' + deltaBadge(change) + '</small></div>');
        }
      });
    }
    if (!items.length) {
      const year = String(currentYear + 1);
      const band = clamp((forecast.high - forecast.low) / (2 * spot), 0.08, 0.35);
      const drift7 = forecast.sevenDay / spot - 1;
      const base = spot * (1 + clamp(drift7 * 6, -0.35, 0.70));
      const cons = base * (1 - band);
      const bull = base * (1 + band);
      items.push('<div class="horizon-item"><span class="micro-label">' + year + ' · derived</span><strong>' + fmtPrice(base) + '</strong><small>' + deltaBadge(((base / spot) - 1) * 100) + '</small></div>');
      items.push('<div class="horizon-item"><span class="micro-label">' + year + ' · low band</span><strong>' + fmtPrice(cons) + '</strong><small>' + deltaBadge(((cons / spot) - 1) * 100) + '</small></div>');
      items.push('<div class="horizon-item"><span class="micro-label">' + year + ' · high band</span><strong>' + fmtPrice(bull) + '</strong><small>' + deltaBadge(((bull / spot) - 1) * 100) + '</small></div>');
    }
    return items.slice(0, 9).join('');
  }

  function renderForecasts() {
    const f = state.forecasts;
    const meta = f.meta;
    const forecast = f.forecast;
    if (!meta || !forecast) return;
    const spot = meta.price;
    const supply = currentSupply(meta);
    const horizon = f.horizon === '1y' ? '1y' : '7d';
    const horizonSet = buildScenarioSet({ forecast, spot, supply, horizon, meta });
    const cons = horizonSet.scenarios[0];
    const base = horizonSet.scenarios[1];
    const bull = horizonSet.scenarios[2];
    const note = f.source === 'live' ? liveSourceNote(f) : 'Illustrative data · not live';
    const currentYear = new Date().getUTCFullYear();
    const nextYear = currentYear + 1;
    const hasSupply = Number.isFinite(supply) && supply > 0;
    const bullImplied = bull.impliedMcap;
    const capPer10 = meta.marketCap > 0 ? meta.marketCap * 0.1 : (hasSupply ? spot * supply * 0.1 : NaN);
    const sanityText = hasSupply
      ? 'Scenarios assume ' + fmtSupply(supply) + ' ' + meta.symbol + ' in circulation. The bullish target of ' + fmtPrice(bull.target) + ' implies a ' + fmtCompactUsd(bullImplied) + ' market cap — ' + fmtPct(bull.mcapChangePct) + ' versus today. If that looks out of proportion with the asset’s peers, treat the scenario as a stress test of assumptions rather than a price target.'
      : 'Circulating supply was not available for this asset, so implied market caps cannot be calculated. Treat the price scenarios as illustrative until supply data is verified.';
    const modelLine = 'Model: ' + (forecast.modelVersion || 'CoinLore model') + (forecast.generatedAt ? ' · Generated ' + fmtDateTimeUTC(forecast.generatedAt) : ' · Illustrative demo model');
    const longTermMissing = !forecast.longTerm;

    teardownChart();
    moduleRoot.innerHTML = '<div class="module module-forecasts">' +
      moduleHeadHTML('forecasts', { status: f.source, note, primaryLabel: 'Generate scenarios', primaryIcon: PRIMARY_ICON.forecasts, showRefresh: false }) +
      feedAlertHTML(f) +
      '<div class="control-bar panel">' +
        '<div class="control-group"><span class="control-label">Asset</span>' + coinPickerHTML(meta) + '</div>' +
        '<div class="control-group"><span class="control-label">Horizon</span>' +
          '<div class="segmented" role="group" aria-label="Forecast horizon">' +
            '<button type="button" data-action="horizon" data-value="7d" class="' + (horizon === '7d' ? 'is-active' : '') + '" aria-pressed="' + (horizon === '7d' ? 'true' : 'false') + '">7 Days</button>' +
            '<button type="button" data-action="horizon" data-value="1y" class="' + (horizon === '1y' ? 'is-active' : '') + '" aria-pressed="' + (horizon === '1y' ? 'true' : 'false') + '">1 Year</button>' +
          '</div>' +
        '</div>' +
        '<div class="control-hint">' + icon('info') + esc(horizonSet.basis) + '</div>' +
      '</div>' +
      '<section class="forecast-hero panel" aria-label="Forecast inputs">' +
        '<div class="asset-id">' + coinAvatar(meta.symbol, 'lg') +
          '<div class="asset-id-text">' +
            '<div class="asset-title"><h3>' + esc(meta.name) + '</h3><span class="tag tag-sm">' + esc(meta.symbol) + '</span></div>' +
            '<p class="asset-sub">' + (meta.rank > 0 ? 'Rank #' + meta.rank + ' · ' : '') + (f.source === 'live' ? 'Live model projections · USD' : 'Illustrative demo model · USD') + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="forecast-metrics">' +
          '<div class="forecast-metric"><span class="micro-label">Spot Price</span><strong>' + fmtPrice(spot) + '</strong><small>' + deltaBadge(meta.change24h) + ' 24h</small></div>' +
          '<div class="forecast-metric"><span class="micro-label">Market Cap</span><strong>' + fmtCompactUsd(meta.marketCap) + '</strong><small>' + (hasSupply ? fmtSupply(supply) + ' ' + esc(meta.symbol) + ' supply' : 'Supply unavailable') + '</small></div>' +
          '<div class="forecast-metric"><span class="micro-label">7-Day Model</span><strong>' + fmtPrice(forecast.sevenDay) + '</strong><small>' + deltaBadge(((forecast.sevenDay / spot) - 1) * 100) + ' vs spot</small></div>' +
          '<div class="forecast-metric"><span class="micro-label">Tomorrow</span><strong>' + fmtPrice(forecast.tomorrow) + '</strong><small>' + deltaBadge(((forecast.tomorrow / spot) - 1) * 100) + ' vs spot</small></div>' +
        '</div>' +
      '</section>' +
      '<section class="scenario-grid" aria-label="' + (horizon === '1y' ? '1-year' : '7-day') + ' Conservative, Base and Bullish scenarios">' +
        scenarioCardHTML(cons, meta, spot, supply, horizonSet) +
        scenarioCardHTML(base, meta, spot, supply, horizonSet) +
        scenarioCardHTML(bull, meta, spot, supply, horizonSet) +
      '</section>' +
      '<div class="disclaimer-card" role="note">' + icon('shield') +
        '<div class="disclaimer-copy"><h3>Non-financial advice</h3><p>CryptoScope scenarios are model-generated projections for research and education only — not predictions, recommendations, or an offer to buy or sell any asset. Crypto markets are volatile and you can lose money. Always do your own research and consider professional advice where appropriate.</p></div>' +
      '</div>' +
      '<div class="forecast-notes-grid">' +
        '<article class="card forecast-note-card" aria-labelledby="sanity-title">' +
          '<div class="card-head"><div class="card-head-copy"><p class="micro-label">Valuation cross-check</p><h3 id="sanity-title">Implied market cap sanity check</h3></div><span class="tag tag-sm">' + esc(meta.symbol) + '</span></div>' +
          '<div class="sanity-metrics">' +
            '<div class="sanity-metric"><strong>' + fmtCompactUsd(meta.marketCap) + '</strong><small>Market cap today</small></div>' +
            '<div class="sanity-metric"><strong>' + (Number.isFinite(bullImplied) ? fmtCompactUsd(bullImplied) : '—') + '</strong><small>Bullish-case implied cap</small></div>' +
            '<div class="sanity-metric"><strong class="' + (bull.mcapChangePct >= 0 ? 'color-up' : 'color-down') + '">' + fmtPct(bull.mcapChangePct) + '</strong><small>Cap change in bullish case</small></div>' +
            '<div class="sanity-metric"><strong>' + (Number.isFinite(capPer10) ? fmtCompactUsd(capPer10) : '—') + '</strong><small>Cap added per +10% price move</small></div>' +
          '</div>' +
          '<p class="sanity-copy">' + esc(sanityText) + '</p>' +
          '<p class="horizon-note">Calculation: target price × circulating supply. Supply is held constant; unlocks, issuance, and buybacks are not modelled.</p>' +
        '</article>' +
        '<article class="card forecast-note-card" aria-labelledby="horizon-title">' +
          '<div class="card-head"><div class="card-head-copy"><p class="micro-label">Longer view</p><h3 id="horizon-title">Model horizon</h3></div><span class="tag tag-sm">' + (horizon === '1y' ? nextYear + ' focus' : 'Multi-year') + '</span></div>' +
          '<div class="horizon-grid">' + horizonItemsHTML(forecast, meta, horizonSet, spot, supply) + '</div>' +
          '<p class="horizon-note">' + esc(modelLine) + '. Long-term targets are conditional extrapolations and are highly sensitive to adoption, supply, and macro assumptions.' + (longTermMissing ? ' No long-term target is published for this asset, so the next-year figures are derived from the 7-day drift.' : '') + '</p>' +
        '</article>' +
      '</div>' +
    '</div>';
  }

  /* ========================================================================
     Module 05 — Exchange & Markets Comparator
     ======================================================================== */

  function normalizeExchangesDirectory(data, total) {
    return { list: normalizeExchanges(data), total: num(total, Array.isArray(data) ? data.length : 0) };
  }

  async function loadExchanges(force) {
    const coinId = String(state.coinId);
    const seq = ++state.seq.exchanges;
    teardownChart();
    state.exchanges.status = 'loading';
    moduleRoot.innerHTML = loadingModuleHTML('exchanges');
    try {
      const results = await Promise.allSettled([
        apiGet('coin/markets/?id=' + encodeURIComponent(coinId), { key: 'markets:' + coinId, ttl: TTL.markets, force: !!force }),
        apiGet('ticker/?id=' + encodeURIComponent(coinId), { key: 'ticker:' + coinId, ttl: TTL.ticker, force: !!force }),
        apiGet('exchanges/', { key: 'exchanges', ttl: TTL.exchanges, force: !!force })
      ]);
      const mRes = results[0];
      const tRes = results[1];
      const eRes = results[2];

      let directory = null;
      let dirLive = false;
      let dirTotal = 0;
      let dirError = null;
      let dirCached = false;
      let dirFetchedAt = 0;
      if (eRes.status === 'fulfilled') {
        const rawList = eRes.value.json && Array.isArray(eRes.value.json.data) ? eRes.value.json.data : [];
        const norm = normalizeExchangesDirectory(rawList, eRes.value.json && eRes.value.json.meta ? eRes.value.json.meta.total : rawList.length);
        if (norm.list.length) {
          directory = norm.list;
          dirLive = true;
          dirTotal = norm.total || norm.list.length;
          dirCached = eRes.value.cacheHit;
          dirFetchedAt = eRes.value.fetchedAt;
        } else {
          dirError = 'The exchange directory response was empty.';
        }
      } else {
        dirError = friendlyError(eRes.reason);
      }

      let markets = [];
      let meta = null;
      let reference = NaN;
      let marketsError = null;
      let tickerError = null;
      if (mRes.status === 'fulfilled') {
        markets = normalizeMarkets(mRes.value.json && mRes.value.json.data);
        if (!markets.length) marketsError = userError('CoinLore returned no markets for this asset.');
      } else {
        marketsError = mRes.reason || new Error('Markets request failed');
      }
      if (tRes.status === 'fulfilled') {
        const rawTicker = tRes.value.json && Array.isArray(tRes.value.json.data) ? tRes.value.json.data[0] : null;
        meta = normalizeCoin(rawTicker);
        if (meta && meta.price > 0) reference = meta.price;
        else tickerError = userError('No ticker quote was returned for this asset.');
      } else {
        tickerError = tRes.reason || new Error('Ticker request failed');
      }

      if (seq !== state.seq.exchanges || state.tool !== 'exchanges') return;

      if (markets.length && meta && reference > 0) {
        registerCoin(meta);
        const fetchedAt = Math.max(mRes.value.fetchedAt, tRes.value.fetchedAt, dirLive ? dirFetchedAt : 0);
        const prevView = state.exchanges.view === 'directory' ? 'directory' : 'markets';
        Object.assign(state.exchanges, {
          status: 'ready', error: null, source: 'live', coinId, meta, markets, reference,
          directory: directory || DEMO_EXCHANGES.map((x) => Object.assign({}, x)),
          dirLive, dirTotal: dirLive ? dirTotal : (directory || DEMO_EXCHANGES).length, dirError,
          dirCached, dirFetchedAt,
          fetchedAt, cached: mRes.value.cacheHit && tRes.value.cacheHit && (!dirLive || dirCached),
          syncedAt: (tRes.value.json.meta && tRes.value.json.meta.synced_at) || null,
          view: prevView, quote: 'all', query: '', sortKey: 'volume', sortDir: 'desc',
          dirQuery: '', dirSortKey: 'volume', dirSortDir: 'desc', showAllMarkets: false, showAllDir: false
        });
        renderExchanges();
        updateDocumentMeta();
        return;
      }

      /* Full demo fallback: keep directory live if it succeeded. */
      const base = getCoinMeta(coinId);
      const candles = buildDemoCandles(base);
      const last = candles[candles.length - 1];
      const demoMeta = Object.assign({}, base, { price: Number.isFinite(base.price) && base.price > 0 ? base.price : last.close });
      const demoMarkets = buildDemoMarkets(demoMeta);
      const reason = marketsError || tickerError || new Error('Markets unavailable');
      const prevView = state.exchanges.view === 'directory' ? 'directory' : 'markets';
      Object.assign(state.exchanges, {
        status: 'ready', error: friendlyError(reason), source: 'demo', coinId, meta: demoMeta,
        markets: demoMarkets, reference: demoMeta.price,
        directory: directory || DEMO_EXCHANGES.map((x) => Object.assign({}, x)),
        dirLive, dirTotal: dirLive ? dirTotal : (directory || DEMO_EXCHANGES).length, dirError,
        dirCached, dirFetchedAt,
        fetchedAt: Date.now(), cached: false, syncedAt: null,
        view: prevView, quote: 'all', query: '', sortKey: 'volume', sortDir: 'desc',
        dirQuery: '', dirSortKey: 'volume', dirSortDir: 'desc', showAllMarkets: false, showAllDir: false
      });
      renderExchanges();
      updateDocumentMeta();
    } catch (err) {
      if (seq !== state.seq.exchanges || state.tool !== 'exchanges') return;
      state.exchanges.status = 'ready';
      state.exchanges.error = friendlyError(err);
      state.exchanges.source = 'demo';
      state.exchanges.meta = getCoinMeta(coinId);
      state.exchanges.markets = buildDemoMarkets(state.exchanges.meta);
      state.exchanges.reference = state.exchanges.meta.price > 0 ? state.exchanges.meta.price : 100;
      state.exchanges.directory = DEMO_EXCHANGES.map((x) => Object.assign({}, x));
      state.exchanges.dirLive = false;
      state.exchanges.dirTotal = DEMO_EXCHANGES.length;
      state.exchanges.dirError = 'The exchange directory request failed.';
      state.exchanges.error = friendlyError(err);
      renderExchanges();
    }
  }

  function computeMarketRows(x) {
    const totalVol = x.markets.reduce((sum, m) => sum + (m.volumeUsd > 0 ? m.volumeUsd : 0), 0);
    return x.markets.map((m) => {
      const spreadPct = x.reference > 0 ? ((m.priceUsd / x.reference) - 1) * 100 : 0;
      const spreadBps = spreadPct * 100;
      const share = totalVol > 0 ? (m.volumeUsd / totalVol) * 100 : 0;
      return Object.assign({}, m, { spreadPct, spreadBps, share });
    });
  }

  function getMarketView(x) {
    const all = computeMarketRows(x);
    const query = x.query.trim().toLowerCase();
    const filtered = all.filter((m) => {
      if (x.quote !== 'all' && m.quote !== x.quote) return false;
      if (query && m.exchange.toLowerCase().indexOf(query) < 0 && m.pair.toLowerCase().indexOf(query) < 0) return false;
      return true;
    });
    const dir = x.sortDir === 'asc' ? 1 : -1;
    filtered.sort((a, b) => {
      let av;
      let bv;
      if (x.sortKey === 'exchange') { av = a.exchange.toLowerCase(); bv = b.exchange.toLowerCase(); return av < bv ? -1 * dir : av > bv ? 1 * dir : b.volumeUsd - a.volumeUsd; }
      if (x.sortKey === 'pair') { av = a.pair.toLowerCase(); bv = b.pair.toLowerCase(); return av < bv ? -1 * dir : av > bv ? 1 * dir : b.volumeUsd - a.volumeUsd; }
      if (x.sortKey === 'price') { av = a.priceUsd; bv = b.priceUsd; }
      else if (x.sortKey === 'spread') { av = a.spreadBps; bv = b.spreadBps; }
      else if (x.sortKey === 'share') { av = a.share; bv = b.share; }
      else { av = a.volumeUsd; bv = b.volumeUsd; }
      if (av === bv) return b.volumeUsd - a.volumeUsd;
      return (av < bv ? -1 : 1) * dir;
    });
    return { all, filtered };
  }

  function computeExchangeStats(x) {
    const rows = computeMarketRows(x);
    const totalVol = rows.reduce((sum, m) => sum + m.volumeUsd, 0);
    const sortedByVol = rows.slice().sort((a, b) => b.volumeUsd - a.volumeUsd);
    const venues = new Set(rows.map((m) => m.exchange)).size;
    const top = sortedByVol[0] || null;
    const top3Share = sortedByVol.slice(0, 3).reduce((sum, m) => sum + m.share, 0);
    const absSorted = rows.map((m) => Math.abs(m.spreadBps)).sort((a, b) => a - b);
    let medianAbsBps = 0;
    if (absSorted.length) {
      const mid = Math.floor(absSorted.length / 2);
      medianAbsBps = absSorted.length % 2 ? absSorted[mid] : (absSorted[mid - 1] + absSorted[mid]) / 2;
    }
    const within10 = rows.filter((m) => Math.abs(m.spreadBps) <= 10);
    const within10Share = within10.reduce((sum, m) => sum + m.share, 0);
    let widest = null;
    rows.forEach((m) => { if (!widest || Math.abs(m.spreadBps) > Math.abs(widest.spreadBps)) widest = m; });
    return { rows, totalVol, venues, top, topShare: top ? top.share : 0, top3Share, medianAbsBps, within10Count: within10.length, within10Share, widest };
  }

  function computeDirectoryRows(x) {
    const list = x.directory && x.directory.length ? x.directory : DEMO_EXCHANGES;
    const totalVol = list.reduce((sum, e) => sum + (e.volumeUsd > 0 ? e.volumeUsd : 0), 0);
    const all = list.map((e) => Object.assign({}, e, { share: totalVol > 0 ? (e.volumeUsd / totalVol) * 100 : 0 }));
    const q = x.dirQuery.trim().toLowerCase();
    const filtered = all.filter((e) => !q || e.name.toLowerCase().indexOf(q) >= 0 || (e.country || '').toLowerCase().indexOf(q) >= 0);
    const dir = x.dirSortDir === 'asc' ? 1 : -1;
    filtered.sort((a, b) => {
      let av;
      let bv;
      if (x.dirSortKey === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); return av < bv ? -1 * dir : av > bv ? 1 * dir : b.volumeUsd - a.volumeUsd; }
      if (x.dirSortKey === 'pairs') { av = a.activePairs; bv = b.activePairs; }
      else if (x.dirSortKey === 'share') { av = a.share; bv = b.share; }
      else { av = a.volumeUsd; bv = b.volumeUsd; }
      if (av === bv) return b.volumeUsd - a.volumeUsd;
      return (av < bv ? -1 : 1) * dir;
    });
    return { all, filtered, totalVol };
  }

  function marketStatsHTML(x) {
    const stats = computeExchangeStats(x);
    return '<section class="kpi-grid kpi-grid-4" aria-label="Market comparison summary">' +
      '<article class="card kpi-card"><p class="micro-label">Reference Price</p><p class="kpi-value">' + fmtPrice(x.reference) + '</p><p class="kpi-sub">' + deltaBadge(x.meta.change24h) + '<span>24h · CoinLore ticker</span></p></article>' +
      '<article class="card kpi-card"><p class="micro-label">Venues Tracked</p><p class="kpi-value">' + stats.venues + ' venues</p><p class="kpi-sub">' + x.markets.length + ' trading pairs in this snapshot</p></article>' +
      '<article class="card kpi-card"><p class="micro-label">Tracked 24h Volume</p><p class="kpi-value">' + fmtCompactUsd(stats.totalVol) + '</p><p class="kpi-sub">' + (stats.top ? stats.top.exchange + ' leads with ' + stats.topShare.toFixed(1) + '%' : 'No volume reported') + '</p></article>' +
      '<article class="card kpi-card"><p class="micro-label">Median |Spread|</p><p class="kpi-value">' + fmtBps(stats.medianAbsBps, false) + '</p><p class="kpi-sub">' + stats.within10Count + ' of ' + x.markets.length + ' pairs within ±10 bps of reference</p></article>' +
    '</section>';
  }

  function directoryStatsHTML(x) {
    const data = computeDirectoryRows(x);
    const active = data.all.filter((e) => e.volumeUsd > 0);
    const totalPairs = data.all.reduce((sum, e) => sum + (e.activePairs || 0), 0);
    const avgPairs = data.all.length ? Math.round(totalPairs / data.all.length) : 0;
    const top = data.all.slice().sort((a, b) => b.volumeUsd - a.volumeUsd)[0];
    return '<section class="kpi-grid kpi-grid-4" aria-label="Exchange directory summary">' +
      '<article class="card kpi-card"><p class="micro-label">Tracked Exchanges</p><p class="kpi-value">' + fmtNumber(x.dirTotal || data.all.length) + '</p><p class="kpi-sub">' + data.all.length + ' listed in this snapshot</p></article>' +
      '<article class="card kpi-card"><p class="micro-label">Reported 24h Volume</p><p class="kpi-value">' + fmtCompactUsd(data.totalVol) + '</p><p class="kpi-sub">' + active.length + ' venues with non-zero volume</p></article>' +
      '<article class="card kpi-card"><p class="micro-label">Top Venue</p><p class="kpi-value">' + (top ? esc(top.name) : '—') + '</p><p class="kpi-sub">' + (top ? top.share.toFixed(1) + '% of reported volume' : 'No venue data') + '</p></article>' +
      '<article class="card kpi-card"><p class="micro-label">Avg Active Pairs</p><p class="kpi-value">' + fmtNumber(avgPairs) + '</p><p class="kpi-sub">Per exchange across this snapshot</p></article>' +
    '</section>';
  }

  function marketCountHTML() {
    const x = state.exchanges;
    const view = getMarketView(x);
    return 'Showing <strong>' + view.filtered.length + '</strong> of <strong>' + view.all.length + '</strong> pairs';
  }

  function dirCountHTML() {
    const x = state.exchanges;
    const view = computeDirectoryRows(x);
    return 'Showing <strong>' + view.filtered.length + '</strong> of <strong>' + view.all.length + '</strong> exchanges';
  }

  function getQuoteOptions(x) {
    const counts = new Map();
    x.markets.forEach((m) => { counts.set(m.quote, (counts.get(m.quote) || 0) + 1); });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map((e) => e[0]);
  }

  function marketToolbarHTML(x) {
    const quotes = getQuoteOptions(x);
    const clearHidden = !(x.query || x.quote !== 'all');
    return '<div class="exchange-toolbar">' +
      '<label class="search-box">' + icon('search') +
        '<input class="input" type="text" data-market-search value="' + esc(x.query) + '" placeholder="Filter by exchange or pair" aria-label="Filter markets by exchange or pair" autocomplete="off" spellcheck="false">' +
        '<button type="button" class="search-clear" data-action="clear-venue-filters" aria-label="Clear venue filters"' + (clearHidden ? ' hidden' : '') + '>' + icon('close') + '</button>' +
      '</label>' +
      '<span class="select-wrap">' +
        '<select class="select" data-market-quote aria-label="Filter by quote currency"><option value="all">All quote currencies</option>' +
          quotes.map((q) => '<option value="' + esc(q) + '"' + (x.quote === q ? ' selected' : '') + '>' + esc(q) + ' pairs</option>').join('') +
        '</select>' + icon('chevronDown') +
      '</span>' +
      '<span class="result-count" data-market-count aria-live="polite">' + marketCountHTML() + '</span>' +
    '</div>';
  }

  function directoryToolbarHTML(x) {
    return '<div class="exchange-toolbar">' +
      '<label class="search-box">' + icon('search') +
        '<input class="input" type="text" data-dir-search value="' + esc(x.dirQuery) + '" placeholder="Filter exchanges by name or country" aria-label="Filter exchanges by name or country" autocomplete="off" spellcheck="false">' +
        '<button type="button" class="search-clear" data-action="clear-dir-search" aria-label="Clear exchange search"' + (x.dirQuery ? '' : ' hidden') + '>' + icon('close') + '</button>' +
      '</label>' +
      '<span class="result-count" data-market-count aria-live="polite">' + dirCountHTML() + '</span>' +
    '</div>';
  }

  function marketsResultsHTML() {
    const x = state.exchanges;
    const view = getMarketView(x);
    if (!x.markets.length) {
      return emptyStateHTML('layers', 'No market pairs available', 'CoinLore did not return any trading pairs for this asset. Try another coin from the asset picker.', '');
    }
    if (!view.filtered.length) {
      return emptyStateHTML('search', 'No pairs match these venue filters', 'Try a different exchange name, pair, or quote currency.',
        '<button type="button" class="btn btn-secondary btn-sm" data-action="clear-venue-filters">' + icon('refresh') + 'Reset venue filters</button>');
    }
    const limit = x.showAllMarkets ? view.filtered.length : Math.min(15, view.filtered.length);
    const visible = view.filtered.slice(0, limit);
    const maxShare = Math.max(0.01, ...view.all.map((m) => m.share));
    const head = (key, label, extraClass) => sortButtonHTML(key, label, x.sortKey, x.sortDir, 'sort-markets', extraClass);
    const rows = visible.map((m, i) => {
      const absBps = Math.abs(m.spreadBps);
      const tone = absBps < 1 ? 'fair' : m.spreadBps < 0 ? 'cheaper' : 'dearer';
      const shareW = clamp((m.share / maxShare) * 100, 2, 100);
      return '<tr>' +
        '<td class="rank-cell">' + String(i + 1).padStart(2, '0') + '</td>' +
        '<td><div class="venue-cell"><span class="venue-monogram" aria-hidden="true">' + esc(venueMonogram(m.exchange)) + '</span><span class="venue-name">' + esc(m.exchange) + '</span></div></td>' +
        '<td><span class="pair-pill">' + esc(m.pair) + '</span></td>' +
        '<td class="num-col cell-strong">' + fmtPrice(m.priceUsd) + '</td>' +
        '<td class="num-col"><div class="spread-cell"><span class="spread-value ' + tone + '">' + fmtBps(m.spreadBps, true) + '</span><span class="spread-pct">' + fmtSpreadPct(m.spreadPct) + '</span></div></td>' +
        '<td class="num-col cell-strong">' + fmtCompactUsd(m.volumeUsd) + '</td>' +
        '<td><div class="share-cell"><div class="share-top"><strong>' + m.share.toFixed(2) + '%</strong></div><div class="share-bar" aria-hidden="true"><span style="width:' + shareW.toFixed(1) + '%"></span></div></div></td>' +
      '</tr>';
    }).join('');
    const moreBtn = view.filtered.length > 15
      ? '<button type="button" class="btn-mini" data-action="toggle-markets-all" aria-expanded="' + (x.showAllMarkets ? 'true' : 'false') + '">' + (x.showAllMarkets ? 'Show top 15 by current sort' : 'Show all ' + view.filtered.length + ' pairs') + '</button>'
      : '';
    return '<div class="table-scroll"><table class="data-table exchange-table">' +
      '<caption class="sr-only">Trading pairs for ' + esc(x.meta.name) + ' compared with the CoinLore reference price, with price variance and volume share</caption>' +
      '<thead><tr>' +
        '<th scope="col">#</th>' +
        '<th scope="col" aria-sort="' + (x.sortKey === 'exchange' ? (x.sortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + head('exchange', 'Exchange') + '</th>' +
        '<th scope="col" aria-sort="' + (x.sortKey === 'pair' ? (x.sortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + head('pair', 'Pair') + '</th>' +
        '<th scope="col" class="num-col" aria-sort="' + (x.sortKey === 'price' ? (x.sortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + head('price', 'Price (USD)', 'num-col') + '</th>' +
        '<th scope="col" class="num-col" aria-sort="' + (x.sortKey === 'spread' ? (x.sortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + head('spread', 'Spread vs ref', 'num-col') + '</th>' +
        '<th scope="col" class="num-col" aria-sort="' + (x.sortKey === 'volume' ? (x.sortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + head('volume', '24h Volume', 'num-col') + '</th>' +
        '<th scope="col" aria-sort="' + (x.sortKey === 'share' ? (x.sortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + head('share', 'Volume share') + '</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="table-foot"><span>Showing <strong>' + visible.length + '</strong> of <strong>' + view.filtered.length + '</strong> pairs' + (view.filtered.length !== view.all.length ? ' (filtered from ' + view.all.length + ')' : '') + ' · share uses all ' + x.markets.length + ' tracked pairs</span><div class="table-foot-actions">' + moreBtn + '</div></div>';
  }

  function directoryResultsHTML() {
    const x = state.exchanges;
    const view = computeDirectoryRows(x);
    if (!view.filtered.length) {
      return emptyStateHTML('search', 'No exchanges match this search', 'Try a different exchange name or country.',
        '<button type="button" class="btn btn-secondary btn-sm" data-action="clear-dir-search">' + icon('refresh') + 'Clear search</button>');
    }
    const limit = x.showAllDir ? view.filtered.length : Math.min(25, view.filtered.length);
    const visible = view.filtered.slice(0, limit);
    const maxShare = Math.max(0.01, ...view.all.map((e) => e.share));
    const head = (key, label, extraClass) => sortButtonHTML(key, label, x.dirSortKey, x.dirSortDir, 'sort-dir', extraClass);
    const rows = visible.map((e, i) => {
      const shareW = clamp((e.share / maxShare) * 100, 2, 100);
      return '<tr>' +
        '<td class="rank-cell">' + String(i + 1).padStart(2, '0') + '</td>' +
        '<td><div class="venue-cell"><span class="venue-monogram" aria-hidden="true">' + esc(venueMonogram(e.name)) + '</span><span class="venue-name">' + esc(e.name) + '</span></div></td>' +
        '<td class="cell-muted">' + (e.country ? esc(e.country) : '—') + '</td>' +
        '<td class="num-col">' + fmtNumber(e.activePairs) + '</td>' +
        '<td class="num-col cell-strong">' + fmtCompactUsd(e.volumeUsd) + '</td>' +
        '<td><div class="share-cell"><div class="share-top"><strong>' + e.share.toFixed(2) + '%</strong></div><div class="share-bar" aria-hidden="true"><span style="width:' + shareW.toFixed(1) + '%"></span></div></div></td>' +
      '</tr>';
    }).join('');
    const moreBtn = view.filtered.length > 25
      ? '<button type="button" class="btn-mini" data-action="toggle-dir-all" aria-expanded="' + (x.showAllDir ? 'true' : 'false') + '">' + (x.showAllDir ? 'Show top 25' : 'Show all ' + view.filtered.length + ' exchanges') + '</button>'
      : '';
    return '<div class="table-scroll"><table class="data-table directory-table">' +
      '<caption class="sr-only">Exchange directory ranked by reported 24-hour volume and active trading pairs</caption>' +
      '<thead><tr>' +
        '<th scope="col">#</th>' +
        '<th scope="col" aria-sort="' + (x.dirSortKey === 'name' ? (x.dirSortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + head('name', 'Exchange') + '</th>' +
        '<th scope="col">Country</th>' +
        '<th scope="col" class="num-col" aria-sort="' + (x.dirSortKey === 'pairs' ? (x.dirSortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + head('pairs', 'Active Pairs', 'num-col') + '</th>' +
        '<th scope="col" class="num-col" aria-sort="' + (x.dirSortKey === 'volume' ? (x.dirSortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + head('volume', '24h Volume', 'num-col') + '</th>' +
        '<th scope="col" aria-sort="' + (x.dirSortKey === 'share' ? (x.dirSortDir === 'asc' ? 'ascending' : 'descending') : 'none') + '">' + head('share', 'Volume share') + '</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="table-foot"><span>Showing <strong>' + visible.length + '</strong> of <strong>' + view.filtered.length + '</strong> exchanges' + (view.filtered.length !== view.all.length ? ' (filtered from ' + view.all.length + ')' : '') + ' · share uses this snapshot’s reported volume</span><div class="table-foot-actions">' + moreBtn + '</div></div>';
  }

  function insightsHTML(x) {
    const stats = computeExchangeStats(x);
    if (!stats.rows.length) return '';
    const top = stats.top;
    const widest = stats.widest;
    return '<div class="insight-grid">' +
      '<article class="card insight-card" aria-labelledby="liquidity-read-title">' +
        '<div class="card-head"><div class="card-head-copy"><p class="micro-label">Liquidity read</p><h3 id="liquidity-read-title">Where activity concentrates</h3></div><span class="tag tag-sm">' + esc(x.meta.symbol) + ' markets</span></div>' +
        '<div class="insight-list">' +
          '<div class="insight-item"><strong>' + (top ? esc(top.exchange) + ' · ' + esc(top.pair) : '—') + '</strong><small>Largest pair · ' + (top ? top.share.toFixed(1) + '% of tracked volume' : 'no volume') + '</small></div>' +
          '<div class="insight-item"><strong>' + stats.top3Share.toFixed(1) + '%</strong><small>Top-3 pair concentration</small></div>' +
          '<div class="insight-item"><strong>' + stats.within10Share.toFixed(1) + '%</strong><small>Volume within ±10 bps of reference (' + stats.within10Count + ' pairs)</small></div>' +
          '<div class="insight-item"><strong>' + (widest ? fmtBps(widest.spreadBps, true) + ' · ' + esc(widest.exchange) : '—') + '</strong><small>Widest deviation · ' + (widest ? esc(widest.pair) : '—') + '</small></div>' +
        '</div>' +
        '<p class="insight-note">Median absolute deviation from reference: ' + fmtBps(stats.medianAbsBps, false) + ' across ' + stats.rows.length + ' pairs. A small dispersion suggests tight cross-venue pricing; a wide one can flag thin liquidity, regional premiums, or stale quotes.</p>' +
      '</article>' +
      '<article class="card insight-card" aria-labelledby="venue-checklist-title">' +
        '<div class="card-head"><div class="card-head-copy"><p class="micro-label">Before you execute</p><h3 id="venue-checklist-title">Venue due-diligence checklist</h3></div></div>' +
        '<ul class="checklist">' +
          '<li>' + icon('check') + '<span>Check maker and taker fees plus withdrawal costs — spread is only one part of execution cost.</span></li>' +
          '<li>' + icon('check') + '<span>Confirm order-book depth for your intended size; headline 24h volume can be concentrated in a few hours.</span></li>' +
          '<li>' + icon('check') + '<span>Compare like-for-like quote currencies. Stablecoin and fiat pairs carry different settlement risks.</span></li>' +
          '<li>' + icon('check') + '<span>Verify withdrawals are open and the venue is accessible in your jurisdiction before routing funds.</span></li>' +
        '</ul>' +
        '<p class="insight-note">Reported volumes may be self-reported or incentivised. Use this comparator as a starting point for venue research, not as a trading recommendation.</p>' +
      '</article>' +
    '</div>';
  }

  function renderExchanges() {
    const x = state.exchanges;
    const meta = x.meta;
    if (!meta) return;
    const view = x.view === 'directory' ? 'directory' : 'markets';
    const headStatus = view === 'markets' ? x.source : (x.dirLive ? 'live' : 'demo');
    let headNote;
    if (view === 'markets') {
      headNote = x.source === 'live' ? liveSourceNote(x) : 'Illustrative data · not live';
    } else if (x.dirLive) {
      const parts = [];
      parts.push(x.dirCached ? 'Cached ' + timeAgo(x.dirFetchedAt) : 'CoinLore v2');
      parts.push(x.dirTotal + ' exchanges tracked');
      headNote = parts.join(' · ');
    } else {
      headNote = 'Illustrative directory · live directory unavailable';
    }

    let alertHtml = '';
    if (view === 'markets') {
      alertHtml = feedAlertHTML(x);
    } else if (!x.dirLive) {
      alertHtml = '<div class="feed-alert" role="status">' + icon('warning') +
        '<div><strong>Directory feed unavailable.</strong> ' + esc(x.dirError || 'The exchange directory request failed.') +
        ' Showing an illustrative list of venues; the coin market comparison remains ' + (x.source === 'live' ? 'live' : 'illustrative') + '.</div></div>';
    }

    teardownChart();
    moduleRoot.innerHTML = '<div class="module module-exchanges">' +
      moduleHeadHTML('exchanges', { status: headStatus, note: headNote, primaryLabel: 'Compare markets', primaryIcon: PRIMARY_ICON.exchanges, showRefresh: false }) +
      alertHtml +
      '<div class="control-bar panel">' +
        '<div class="control-group"><span class="control-label">Asset</span>' + coinPickerHTML(meta) + '</div>' +
        '<div class="control-group"><span class="control-label">View</span>' +
          '<div class="segmented" role="group" aria-label="Exchanges view">' +
            '<button type="button" data-action="view" data-value="markets" class="' + (view === 'markets' ? 'is-active' : '') + '" aria-pressed="' + (view === 'markets' ? 'true' : 'false') + '">Coin markets</button>' +
            '<button type="button" data-action="view" data-value="directory" class="' + (view === 'directory' ? 'is-active' : '') + '" aria-pressed="' + (view === 'directory' ? 'true' : 'false') + '">Exchange directory</button>' +
          '</div>' +
        '</div>' +
        '<div class="control-hint">' + icon('info') + (view === 'markets' ? 'Spread vs ref = (pair USD price ÷ reference price − 1) × 10,000' : 'Venues ranked by reported 24-hour volume and active pairs') + '</div>' +
      '</div>' +
      (view === 'markets' ? marketStatsHTML(x) : directoryStatsHTML(x)) +
      '<section class="card table-card" aria-labelledby="exchange-table-title">' +
        (view === 'markets'
          ? '<div class="panel-head"><div class="panel-head-copy"><p class="micro-label">Venue comparison</p><h3 id="exchange-table-title">' + esc(meta.name) + ' (' + esc(meta.symbol) + ') trading pairs</h3><p>Reference price ' + fmtPrice(x.reference) + ' · spread is price variance versus CoinLore reference, not an order-book bid–ask spread.</p></div></div>' +
            marketToolbarHTML(x) +
            '<div id="exchangeResults">' + marketsResultsHTML() + '</div>'
          : '<div class="panel-head"><div class="panel-head-copy"><p class="micro-label">Venue directory</p><h3 id="exchange-table-title">Tracked exchanges by reported volume</h3><p>Reported 24h volume and active pair counts from the CoinLore directory. Share is calculated within this snapshot.</p></div></div>' +
            directoryToolbarHTML(x) +
            '<div id="exchangeResults">' + directoryResultsHTML() + '</div>') +
      '</section>' +
      (view === 'markets' ? insightsHTML(x) : '') +
    '</div>';
  }

  function updateExchangesResults() {
    const x = state.exchanges;
    const area = document.getElementById('exchangeResults');
    if (!area) return;
    if (x.view === 'directory') {
      area.innerHTML = directoryResultsHTML();
      const count = moduleRoot ? moduleRoot.querySelector('[data-market-count]') : null;
      if (count) count.innerHTML = dirCountHTML();
    } else {
      area.innerHTML = marketsResultsHTML();
      const count = moduleRoot ? moduleRoot.querySelector('[data-market-count]') : null;
      if (count) count.innerHTML = marketCountHTML();
    }
  }

  /* ========================================================================
     Command palette
     ======================================================================== */

  const palette = { open: false, query: '', activeIndex: 0, items: [], lastFocus: null };

  function paletteCoinList() {
    const source = (state.directory && state.directory.length) ? state.directory : DEMO_COINS;
    const current = getCoinMeta(state.coinId);
    const map = new Map();
    if (current && current.id) map.set(current.id, current);
    source.forEach((c) => { if (!map.has(c.id)) map.set(c.id, c); });
    return Array.from(map.values());
  }

  function paletteItemsModel() {
    const q = palette.query.trim().toLowerCase();
    const toolItems = Object.keys(TOOLS).map((key) => ({
      type: 'tool', key, title: TOOLS[key].name, sub: TOOLS[key].paletteSub, icon: PRIMARY_ICON[key],
      meta: key === state.tool ? 'Active module' : 'Switch module', enter: '↵',
      haystack: (TOOLS[key].name + ' ' + TOOLS[key].nav + ' ' + TOOLS[key].kicker + ' ' + TOOLS[key].paletteSub + ' ' + key).toLowerCase()
    })).filter((item) => !q || item.haystack.indexOf(q) >= 0);

    const research = PALETTE_RESEARCH.filter((item) => !q || (item.label + ' ' + item.sub + ' ' + item.keywords).toLowerCase().indexOf(q) >= 0).map((item) => ({
      type: 'research', id: item.id, title: item.label, sub: item.sub, icon: item.icon, meta: item.id === 'faq' ? 'FAQ' : 'Guide', enter: '↵',
      haystack: (item.label + ' ' + item.keywords).toLowerCase()
    }));

    let coins = [];
    if (q) {
      coins = paletteCoinList().filter((c) => c.symbol.toLowerCase().indexOf(q) >= 0 || c.name.toLowerCase().indexOf(q) >= 0 || c.id === q);
      coins.sort((a, b) => {
        const as = a.symbol.toLowerCase() === q ? 0 : a.symbol.toLowerCase().indexOf(q) === 0 ? 1 : 2;
        const bs = b.symbol.toLowerCase() === q ? 0 : b.symbol.toLowerCase().indexOf(q) === 0 ? 1 : 2;
        return as - bs || (a.rank || 9999) - (b.rank || 9999);
      });
      coins = coins.slice(0, 8);
    } else {
      coins = paletteCoinList().filter((c) => c.symbol !== 'COIN').slice(0, 6);
    }
    const coinItems = coins.map((coin) => ({
      type: 'coin', coin, title: coin.symbol + ' — ' + coin.name,
      sub: coin.rank > 0 && coin.rank <= 100 ? 'Rank #' + coin.rank + ' · Top 100 asset' : 'Current selection · outside top 100',
      meta: fmtPrice(coin.price),
      enter: state.tool === 'screener' ? 'Focus' : 'Open'
    }));

    const groups = [];
    if (toolItems.length) groups.push({ label: 'Modules', hint: '', items: toolItems });
    if (coinItems.length) groups.push({ label: 'Coins', hint: state.tool === 'screener' ? 'focus in Market Screener' : 'open in ' + TOOLS[state.tool].name, items: coinItems });
    if (research.length) groups.push({ label: 'Research', hint: 'jump to section', items: research });
    return groups;
  }

  function renderPaletteResults() {
    const resultsEl = document.getElementById('paletteResults');
    if (!resultsEl) return;
    const groups = paletteItemsModel();
    palette.items = [];
    const totalItems = groups.reduce((sum, group) => sum + group.items.length, 0);
    if (!totalItems) palette.activeIndex = 0;
    else palette.activeIndex = clamp(palette.activeIndex, 0, totalItems - 1);
    let idx = 0;
    let html = '';
    groups.forEach((group) => {
      html += '<div class="palette-group-label"><span>' + esc(group.label) + '</span><span>' + esc(group.hint || '') + '</span></div>';
      group.items.forEach((item) => {
        const active = idx === palette.activeIndex;
        palette.items.push(item);
        const iconHtml = item.type === 'coin'
          ? '<span class="palette-item-icon">' + coinAvatar(item.coin.symbol, 'sm') + '</span>'
          : '<span class="palette-item-icon">' + icon(item.icon) + '</span>';
        html += '<button type="button" class="palette-item' + (active ? ' is-active' : '') + '" role="option" aria-selected="' + (active ? 'true' : 'false') + '" data-palette-index="' + idx + '" tabindex="-1">' +
          iconHtml +
          '<span class="palette-item-main"><span class="palette-item-title">' + esc(item.title) + '</span><span class="palette-item-sub">' + esc(item.sub) + '</span></span>' +
          '<span class="palette-item-meta">' + esc(item.meta || '') + '</span>' +
          '<span class="palette-item-enter">' + esc(item.enter || '') + '</span>' +
        '</button>';
        idx += 1;
      });
    });
    if (!palette.items.length) {
      palette.activeIndex = 0;
      html = '<div class="palette-empty">No coins, modules, or guide sections match “' + esc(palette.query.trim()) + '”.<br>Try a symbol like BTC, or a topic like RSI.</div>';
    }
    resultsEl.innerHTML = html;
  }

  function updatePaletteActive() {
    const resultsEl = document.getElementById('paletteResults');
    if (!resultsEl) return;
    resultsEl.querySelectorAll('.palette-item').forEach((el) => {
      const active = Number(el.dataset.paletteIndex) === palette.activeIndex;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-selected', active ? 'true' : 'false');
      if (active) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function movePalette(delta) {
    if (!palette.items.length) return;
    const n = palette.items.length;
    palette.activeIndex = (palette.activeIndex + delta + n) % n;
    updatePaletteActive();
  }

  function openPalette() {
    if (palette.open) return;
    palette.open = true;
    palette.lastFocus = document.activeElement;
    palette.query = '';
    palette.activeIndex = 0;
    closePicker();
    closeMobileNav();
    const overlay = document.getElementById('paletteOverlay');
    const input = document.getElementById('paletteInput');
    if (overlay) overlay.hidden = false;
    document.body.classList.add('palette-open');
    if (input) input.value = '';
    renderPaletteResults();
    window.requestAnimationFrame(() => { if (input) input.focus(); });
    if (!state.directory || Date.now() - state.directoryAt > DIRECTORY_TTL) {
      loadDirectory(false).then(() => { if (palette.open) renderPaletteResults(); });
    }
  }

  function closePalette() {
    if (!palette.open) return;
    palette.open = false;
    const overlay = document.getElementById('paletteOverlay');
    if (overlay) overlay.hidden = true;
    document.body.classList.remove('palette-open');
    const last = palette.lastFocus;
    palette.lastFocus = null;
    if (last && typeof last.focus === 'function') {
      try { last.focus({ preventScroll: true }); } catch (err) { /* noop */ }
    }
  }

  function selectPaletteItem(index) {
    const item = palette.items[index];
    if (!item) return;
    closePalette();
    if (item.type === 'tool') {
      if (item.key === state.tool) scrollToTerminal('smooth');
      else navigate(item.key, state.coinId, { scroll: 'smooth' });
    } else if (item.type === 'coin') {
      handlePaletteCoin(item.coin);
    } else if (item.type === 'research') {
      const el = document.getElementById(item.id);
      if (el) el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }
  }

  function handlePaletteCoin(coin) {
    if (!coin) return;
    registerCoin(coin);
    if (state.tool === 'screener') {
      if (state.screener.status !== 'ready') {
        navigate('screener', coin.id, { scroll: 'smooth' });
        return;
      }
      const snap = state.screener;
      const inSnapshot = snap.coins.some((c) => c.id === coin.id);
      state.coinId = coin.id;
      snap.focusId = coin.id;
      if (inSnapshot) {
        snap.query = coin.symbol;
        snap.perf = 'all';
        snap.tier = 'all';
      }
      syncUrl('replace');
      updateDocumentMeta();
      renderScreener();
      scrollToTerminal('smooth');
      showToast(inSnapshot ? 'Focused ' + coin.symbol + ' in Market Screener.' : coin.symbol + ' set as analysis focus.');
      return;
    }
    if (state.tool === 'exchanges') state.exchanges.view = 'markets';
    navigate(state.tool, coin.id, { scroll: 'smooth' });
  }

  /* ========================================================================
     Mobile navigation
     ======================================================================== */

  function toggleMobileNav() {
    const toggle = document.querySelector('[data-menu-toggle]');
    const nav = document.getElementById('mobileNav');
    if (!toggle || !nav) return;
    const open = nav.hidden;
    nav.hidden = !open;
    state.mobileNavOpen = open;
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'Close module menu' : 'Open module menu');
  }

  function closeMobileNav() {
    const toggle = document.querySelector('[data-menu-toggle]');
    const nav = document.getElementById('mobileNav');
    if (!toggle || !nav) return;
    nav.hidden = true;
    state.mobileNavOpen = false;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open module menu');
  }

  /* ========================================================================
     Module event handlers
     ======================================================================== */

  function handleActionClick(event) {
    const target = event.target.closest('[data-action]');
    if (!target || !moduleRoot.contains(target)) return;
    const action = target.dataset.action;

    if (action === 'refresh') {
      handleRefresh();
      return;
    }
    if (action === 'primary') {
      handlePrimary();
      return;
    }
    if (action === 'quick-tool') {
      navigate(target.dataset.tool, target.dataset.coinId || state.coinId, { scroll: 'smooth' });
      return;
    }
    if (action === 'focus-coin') {
      focusScreenerCoin(target.dataset.coinId);
      return;
    }
    if (action === 'filter-perf') {
      state.screener.perf = target.dataset.value;
      syncScreenerControls();
      updateScreenerResults();
      return;
    }
    if (action === 'clear-filters') {
      state.screener.query = '';
      state.screener.perf = 'all';
      state.screener.tier = 'all';
      syncScreenerControls();
      const search = moduleRoot.querySelector('[data-screener-search]');
      if (search) { search.value = ''; search.focus(); }
      updateScreenerResults();
      return;
    }
    if (action === 'clear-search') {
      state.screener.query = '';
      syncScreenerControls();
      const search = moduleRoot.querySelector('[data-screener-search]');
      if (search) { search.value = ''; search.focus(); }
      updateScreenerResults();
      return;
    }
    if (action === 'sort') {
      const key = target.dataset.key;
      const snap = state.screener;
      if (snap.sortKey === key) snap.sortDir = snap.sortDir === 'asc' ? 'desc' : 'asc';
      else { snap.sortKey = key; snap.sortDir = key === 'rank' ? 'asc' : 'desc'; }
      syncScreenerControls();
      updateScreenerResults();
      return;
    }
    if (action === 'picker-toggle') {
      togglePicker(target);
      return;
    }
    if (action === 'picker-select') {
      selectPickerCoin(target.dataset.coinId, moduleRoot.querySelector('.picker-trigger'));
      return;
    }
    if (action === 'timeframe') {
      const value = target.dataset.value;
      if (!TIMEFRAMES[value]) return;
      state.ohlcv.timeframe = value;
      state.ohlcv.showAllRows = false;
      state.ohlcv.hoverIndex = null;
      renderOhlcv();
      return;
    }
    if (action === 'chart-type') {
      const value = target.dataset.value;
      if (value !== 'candles' && value !== 'line') return;
      state.ohlcv.chartType = value;
      syncChartTypeControls();
      drawOhlcvChart();
      return;
    }
    if (action === 'toggle-rows') {
      state.ohlcv.showAllRows = !state.ohlcv.showAllRows;
      updateOhlcvTable();
      return;
    }
    if (action === 'horizon') {
      const value = target.dataset.value;
      if (value !== '7d' && value !== '1y') return;
      state.forecasts.horizon = value;
      renderForecasts();
      return;
    }
    if (action === 'view') {
      const value = target.dataset.value;
      if (value !== 'markets' && value !== 'directory') return;
      state.exchanges.view = value;
      renderExchanges();
      return;
    }
    if (action === 'clear-venue-filters') {
      state.exchanges.query = '';
      state.exchanges.quote = 'all';
      const search = moduleRoot.querySelector('[data-market-search]');
      const select = moduleRoot.querySelector('[data-market-quote]');
      const clear = moduleRoot.querySelector('[data-action="clear-venue-filters"]');
      if (search) search.value = '';
      if (select) select.value = 'all';
      if (clear) clear.hidden = true;
      updateExchangesResults();
      return;
    }
    if (action === 'toggle-markets-all') {
      state.exchanges.showAllMarkets = !state.exchanges.showAllMarkets;
      updateExchangesResults();
      return;
    }
    if (action === 'sort-markets') {
      const x = state.exchanges;
      const key = target.dataset.key;
      if (x.sortKey === key) x.sortDir = x.sortDir === 'asc' ? 'desc' : 'asc';
      else {
        x.sortKey = key;
        x.sortDir = (key === 'exchange' || key === 'pair') ? 'asc' : 'desc';
      }
      updateExchangesResults();
      return;
    }
    if (action === 'clear-dir-search') {
      state.exchanges.dirQuery = '';
      const search = moduleRoot.querySelector('[data-dir-search]');
      const clear = moduleRoot.querySelector('[data-action="clear-dir-search"]');
      if (search) { search.value = ''; search.focus(); }
      if (clear) clear.hidden = true;
      updateExchangesResults();
      return;
    }
    if (action === 'toggle-dir-all') {
      state.exchanges.showAllDir = !state.exchanges.showAllDir;
      updateExchangesResults();
      return;
    }
    if (action === 'sort-dir') {
      const x = state.exchanges;
      const key = target.dataset.key;
      if (x.dirSortKey === key) x.dirSortDir = x.dirSortDir === 'asc' ? 'desc' : 'asc';
      else {
        x.dirSortKey = key;
        x.dirSortDir = key === 'name' ? 'asc' : 'desc';
      }
      updateExchangesResults();
      return;
    }
  }

  function handleModuleInput(event) {
    const t = event.target;
    if (t.matches('[data-screener-search]')) {
      state.screener.query = t.value;
      const clear = moduleRoot.querySelector('[data-action="clear-search"]');
      if (clear) clear.hidden = !t.value;
      updateScreenerResults();
      return;
    }
    if (t.matches('[data-picker-search]')) {
      state.pickerQuery = t.value;
      renderPickerList();
      return;
    }
    if (t.matches('[data-market-search]')) {
      state.exchanges.query = t.value;
      const clear = moduleRoot.querySelector('[data-action="clear-venue-filters"]');
      if (clear) clear.hidden = !(t.value || state.exchanges.quote !== 'all');
      updateExchangesResults();
      return;
    }
    if (t.matches('[data-dir-search]')) {
      state.exchanges.dirQuery = t.value;
      const clear = moduleRoot.querySelector('[data-action="clear-dir-search"]');
      if (clear) clear.hidden = !t.value;
      updateExchangesResults();
    }
  }

  function handleModuleChange(event) {
    const t = event.target;
    if (t.matches('[data-screener-tier]')) {
      state.screener.tier = t.value;
      updateScreenerResults();
      return;
    }
    if (t.matches('[data-screener-sort]')) {
      const parts = t.value.split(':');
      if (parts.length === 2) {
        state.screener.sortKey = parts[0];
        state.screener.sortDir = parts[1] === 'asc' ? 'asc' : 'desc';
        updateScreenerResults();
      }
      return;
    }
    if (t.matches('[data-market-quote]')) {
      state.exchanges.quote = t.value;
      const clear = moduleRoot.querySelector('[data-action="clear-venue-filters"]');
      if (clear) clear.hidden = !(state.exchanges.query || state.exchanges.quote !== 'all');
      updateExchangesResults();
    }
  }

  function handleModuleKeydown(event) {
    const t = event.target;
    if (event.key === 'Escape' && state.pickerOpen) {
      closePicker();
      const trigger = moduleRoot.querySelector('.picker-trigger');
      if (trigger) trigger.focus();
      return;
    }
    if (t.matches('[data-picker-search]')) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        const first = moduleRoot.querySelector('.picker-item');
        if (first) first.focus();
      } else if (event.key === 'Enter') {
        const first = moduleRoot.querySelector('.picker-item');
        if (first) { event.preventDefault(); first.click(); }
      }
      return;
    }
    if (t.matches('.picker-item')) {
      const items = Array.from(moduleRoot.querySelectorAll('.picker-item'));
      const idx = items.indexOf(t);
      if (event.key === 'ArrowDown') { event.preventDefault(); if (items[(idx + 1) % items.length]) items[(idx + 1) % items.length].focus(); }
      else if (event.key === 'ArrowUp') { event.preventDefault(); if (items[(idx - 1 + items.length) % items.length]) items[(idx - 1 + items.length) % items.length].focus(); }
      else if (event.key === 'Home') { event.preventDefault(); if (items[0]) items[0].focus(); }
      else if (event.key === 'End') { event.preventDefault(); if (items[items.length - 1]) items[items.length - 1].focus(); }
      return;
    }
    if ((event.key === 'Enter' || event.key === ' ') && t.matches && t.matches('tr[data-focus-row]') && event.target === t) {
      event.preventDefault();
      focusScreenerCoin(t.dataset.coinId);
    }
  }

  /* ========================================================================
     Global event wiring & initialisation
     ======================================================================== */

  function hydrateStaticIcons() {
    document.querySelectorAll('[data-icon]').forEach((el) => {
      el.innerHTML = iconSvg(el.dataset.icon);
    });
  }

  function initPaletteEvents() {
    const overlay = document.getElementById('paletteOverlay');
    const input = document.getElementById('paletteInput');
    const results = document.getElementById('paletteResults');
    const closeBtn = overlay ? overlay.querySelector('[data-palette-close]') : null;

    if (overlay) {
      overlay.addEventListener('click', (event) => {
        if (event.target === overlay) closePalette();
      });
    }
    if (closeBtn) closeBtn.addEventListener('click', closePalette);

    if (input) {
      input.addEventListener('input', () => {
        palette.query = input.value;
        palette.activeIndex = 0;
        renderPaletteResults();
      });
      input.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowDown') { event.preventDefault(); movePalette(1); }
        else if (event.key === 'ArrowUp') { event.preventDefault(); movePalette(-1); }
        else if (event.key === 'Enter') { event.preventDefault(); selectPaletteItem(palette.activeIndex); }
        else if (event.key === 'Escape') { event.preventDefault(); closePalette(); }
      });
    }
    if (results) {
      results.addEventListener('click', (event) => {
        const item = event.target.closest('[data-palette-index]');
        if (item) selectPaletteItem(Number(item.dataset.paletteIndex));
      });
      results.addEventListener('mousemove', (event) => {
        const item = event.target.closest('[data-palette-index]');
        if (!item) return;
        const idx = Number(item.dataset.paletteIndex);
        if (idx !== palette.activeIndex) {
          palette.activeIndex = idx;
          updatePaletteActive();
        }
      });
    }
  }

  function bindEvents() {
    document.querySelectorAll('[data-open-command]').forEach((btn) => btn.addEventListener('click', openPalette));

    const menuToggle = document.querySelector('[data-menu-toggle]');
    if (menuToggle) menuToggle.addEventListener('click', toggleMobileNav);

    document.addEventListener('click', (event) => {
      /* Internal tool links */
      const link = event.target.closest('a[data-tool-link]');
      if (link && !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        const tool = link.dataset.toolLink;
        closeMobileNav();
        navigate(tool, state.coinId, { scroll: 'smooth' });
        return;
      }
      /* Brand links */
      const brand = event.target.closest('[data-brand]');
      if (brand && !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        closeMobileNav();
        closePalette();
        if (state.tool !== 'screener') navigate('screener', state.coinId, { scroll: false });
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        return;
      }
      /* Close floating panels on outside click */
      if (state.pickerOpen && !event.target.closest('[data-picker]')) closePicker();
      if (state.mobileNavOpen && !event.target.closest('#mobileNav') && !event.target.closest('[data-menu-toggle]')) closeMobileNav();
    });

    document.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && key === 'k') {
        event.preventDefault();
        if (palette.open) closePalette(); else openPalette();
        return;
      }
      if (event.key === 'Escape') {
        if (palette.open) { closePalette(); return; }
        if (state.pickerOpen) { closePicker(); return; }
        if (state.mobileNavOpen) { closeMobileNav(); return; }
      }
      if (palette.open && event.key === 'Tab') {
        const overlay = document.getElementById('paletteOverlay');
        const input = document.getElementById('paletteInput');
        const closeBtn = overlay ? overlay.querySelector('[data-palette-close]') : null;
        if (!input || !closeBtn) return;
        const active = document.activeElement;
        if (event.shiftKey) {
          if (active === input) { event.preventDefault(); closeBtn.focus(); }
          else if (active !== closeBtn) { event.preventDefault(); input.focus(); }
        } else if (active === input) {
          event.preventDefault();
          closeBtn.focus();
        } else if (active === closeBtn) {
          event.preventDefault();
          input.focus();
        } else {
          event.preventDefault();
          input.focus();
        }
      }
    });

    window.addEventListener('popstate', () => {
      const url = readUrl();
      state.tool = url.tool;
      state.coinId = url.coin;
      closePalette();
      closePicker();
      closeMobileNav();
      updateChrome();
      updateDocumentMeta();
      renderActiveLoading();
      loadActive(false);
      scrollToTerminal('auto');
    });

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      if (state.mobileNavOpen && window.innerWidth >= 1200) closeMobileNav();
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (state.tool === 'ohlcv' && state.ohlcv.status === 'ready') drawOhlcvChart();
      }, 120);
    });
  }

  function init() {
    moduleRoot = document.getElementById('moduleRoot');
    hydrateStaticIcons();
    /* Show the platform-native shortcut hint on Apple devices. */
    try {
      const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
      if (/mac|iphone|ipad|ipod/i.test(platform)) {
        document.querySelectorAll('.dock-kbd').forEach((el) => { el.textContent = '⌘ K'; });
        document.querySelectorAll('.toc-tip kbd').forEach((el) => { el.textContent = el.textContent === 'Ctrl' ? '⌘' : el.textContent; });
      }
    } catch (err) { /* noop */ }
    initPaletteEvents();
    bindEvents();

    if (moduleRoot) {
      moduleRoot.addEventListener('click', handleActionClick);
      moduleRoot.addEventListener('input', handleModuleInput);
      moduleRoot.addEventListener('change', handleModuleChange);
      moduleRoot.addEventListener('keydown', handleModuleKeydown);
    }

    const initial = readUrl();
    state.tool = initial.tool;
    state.coinId = initial.coin;
    if (!initial.hasTool || initial.needsCanonical) syncUrl('replace');
    updateChrome();
    updateDocumentMeta();
    renderActiveLoading();
    const pendingLoad = loadActive(false);
    if (initial.hasTool) {
      /* Deep links should land on the module, then stay aligned as data and fonts settle. */
      const realign = () => {
        window.requestAnimationFrame(() => {
          if (state.tool === initial.tool && state.coinId === initial.coin) scrollToTerminal('auto');
        });
      };
      realign();
      Promise.resolve(pendingLoad).then(realign).catch(() => {});
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(realign).catch(() => {});
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
