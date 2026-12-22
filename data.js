/* =====================================================================
   MOTO. — Curated Own-Stock Catalog & Harare Event Data
   Prices stored in USD; displayed dynamically in USD or ZiG.
   ===================================================================== */

window.MOTO_DATA = {
  rateZiG: 26.8, // Indicative ZiG per 1 USD
  whatsappNumber: '263717242424', // +263 71 724 2424
  paynowApiUrl: 'https://moto-paynow-api-269652150221.europe-west2.run.app', // Cloud Run backend (keys stay server-side)
  mapsClientKey: 'AIzaSyDwfgCtV42iROIJ10VrGQZdX_Zj256YeOI', // Starter Tier Demo Client Key (referrer-locked to GitHub Pages & localhost)

  deliveryOptions: [
    { id: 'pickup-cbd', label: 'CBD Pickup (Joina City)', fee: 0, eta: 'Same day' },
    { id: 'avondale', label: 'Avondale / Belgravia', fee: 3, eta: '2–4 hrs' },
    { id: 'mt-pleasant', label: 'Mt Pleasant / Borrowdale', fee: 5, eta: 'Same day' },
    { id: 'greendale', label: 'Greendale / Eastlea', fee: 4, eta: 'Same day' },
    { id: 'waterfalls', label: 'Waterfalls / Hatfield', fee: 5, eta: 'Next day' },
    { id: 'chitungwiza', label: 'Chitungwiza / Norton', fee: 6, eta: 'Next day' },
    { id: 'intercity', label: 'Bulawayo / Mutare / Gweru', fee: 8, eta: '1–2 days' }
  ],

  items: [
    /* ---------- CONCERT TICKETS ---------- */
    {
      id: 'evt-courtyard',
      kind: 'ticket',
      category: 'tickets',
      sku: 'TKT-HRE-041',
      title: 'The Courtyard Live: December Edition',
      subtitle: 'Live bands, Afro-soul & late vinyl sets',
      dateLabel: 'MON 28 DEC',
      month: 'DEC',
      day: '28',
      time: '18:00 — LATE',
      venue: 'The Brick Courtyard, Avondale West, Harare',
      image: './assets/hero-concert.jpg',
      tag: 'HOT DROP',
      tagTone: 'accent',
      priceUsd: 20,
      stock: 42,
      description: 'Our flagship open-air courtyard night under warm tungsten rigs. Strict capacity for sound quality. Tickets issue as unique single-scan QR codes bound to your WhatsApp number.',
      tiers: [
        { id: 'early', label: 'Early Bird', priceUsd: 15, remaining: 4 },
        { id: 'ga', label: 'General Access', priceUsd: 20, remaining: 29 },
        { id: 'vip', label: 'VIP Courtyard Deck', priceUsd: 45, remaining: 9 }
      ]
    },
    {
      id: 'evt-rooftop',
      kind: 'ticket',
      category: 'tickets',
      sku: 'TKT-HRE-042',
      title: 'Sunset Rooftop Sessions Vol. 07',
      subtitle: 'Afro-house & sundowners overlooking Borrowdale',
      dateLabel: 'SUN 03 JAN',
      month: 'JAN',
      day: '03',
      time: '15:00 — 22:00',
      venue: 'Sam Levy Terrace, Borrowdale, Harare',
      image: './assets/event-rooftop.jpg',
      tag: 'SELLING FAST',
      tagTone: 'dark',
      priceUsd: 15,
      stock: 28,
      description: 'Intimate golden-hour DJ showcase featuring Harare’s finest selectors. Arrive before 17:00 for complimentary welcome spritz on VIP passes.',
      tiers: [
        { id: 'ga', label: 'General Entry', priceUsd: 15, remaining: 21 },
        { id: 'vip', label: 'Terrace Table Pass (1)', priceUsd: 35, remaining: 7 }
      ]
    },

    /* ---------- FASHION ---------- */
    {
      id: 'fash-jacket',
      kind: 'fashion',
      category: 'fashion',
      sku: 'FSH-019',
      title: 'Washed Canvas Chore Jacket',
      subtitle: 'Charcoal heavyweight cotton · Boxy cut',
      image: './assets/fashion-jacket.jpg',
      tag: 'LOW STOCK',
      tagTone: 'accent',
      priceUsd: 58,
      stock: 5,
      description: 'Enzyme-washed 12oz cotton canvas jacket cut with slightly dropped shoulders. Built to layer cleanly over a crisp heavyweight tee for cool Harare evenings.',
      sizes: ['S', 'M', 'L', 'XL'],
      colors: ['Washed Charcoal', 'Raw Espresso'],
      fitNote: 'Relaxed boxy fit. Take your usual size, or size down for a sharper line.'
    },
    {
      id: 'fash-dress',
      kind: 'fashion',
      category: 'fashion',
      sku: 'FSH-024',
      title: 'Terracotta Linen Slip Dress',
      subtitle: 'Breathable Belgian linen · Midi cut',
      image: './assets/fashion-dress.jpg',
      tag: 'NEW DROP',
      tagTone: 'default',
      priceUsd: 46,
      stock: 8,
      description: 'Bias-cut midi slip crafted in warm rust-terracotta linen. Effortless from Sunday rooftop sessions to late courtyard dinners.',
      sizes: ['XS', 'S', 'M', 'L'],
      colors: ['Terracotta', 'Bone Sand'],
      fitNote: 'True to size with adjustable straps and subtle drape at the waist.'
    },
    {
      id: 'fash-sneakers',
      kind: 'fashion',
      category: 'fashion',
      sku: 'FSH-031',
      title: 'Court Low Suede Trainers',
      subtitle: 'Off-white tumbled leather & stone suede',
      image: './assets/fashion-sneakers.jpg',
      tag: 'RESTOCKED',
      tagTone: 'dark',
      priceUsd: 72,
      stock: 9,
      description: 'Minimal low-top silhouette on a stitched gum sole. Supple leather lining breaks in after one wear.',
      sizes: ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10'],
      colors: ['Stone / Bone'],
      fitNote: 'True to UK sizing. Half sizes should go up one size.'
    },
    {
      id: 'fash-linen',
      kind: 'fashion',
      category: 'fashion',
      sku: 'FSH-037',
      title: 'Olive Camp Collar Linen Shirt',
      subtitle: 'Relaxed short-sleeve · Natural horn buttons',
      image: './assets/fashion-linen.jpg',
      tag: 'NEW DROP',
      tagTone: 'default',
      priceUsd: 38,
      stock: 11,
      description: 'Airy open-weave linen shirt cut for December heat. Pairs effortlessly with cream pleated trousers or relaxed denim.',
      sizes: ['S', 'M', 'L', 'XL'],
      colors: ['Olive Sand', 'Chalk'],
      fitNote: 'Relaxed drape through the chest.'
    },
    {
      id: 'fash-cap',
      kind: 'fashion',
      category: 'fashion',
      sku: 'FSH-044',
      title: 'Espresso Cap & Canvas Tote Kit',
      subtitle: 'Washed twill 6-panel + heavy tote',
      image: './assets/fashion-cap.jpg',
      tag: 'BUNDLE',
      tagTone: 'default',
      priceUsd: 26,
      stock: 14,
      description: 'Daily carry set featuring our garment-dyed espresso dad cap with brass buckle and an unbleached heavyweight canvas tote.',
      sizes: ['ONE SIZE'],
      colors: ['Espresso / Natural'],
      fitNote: 'Adjustable brass strap fits 54–61cm.'
    },

    /* ---------- PERFUMES & DECANTS ---------- */
    {
      id: 'perf-oud',
      kind: 'perfume',
      category: 'perfumes',
      sku: 'PRF-102',
      title: 'Sovereign Oud Amber',
      subtitle: 'Authentic Eau de Parfum · Warm Woody',
      image: './assets/perfume-oud.jpg',
      tag: 'AUTHENTIC',
      tagTone: 'dark',
      authenticity: 'Authentic Sealed / Verified Decant',
      priceUsd: 18,
      stock: 16,
      description: 'Resinous amber wrapped around smooth cedarwood, roasted cardamom, and soft smoked vanilla. Leaves an unforgettable warm trail after dark.',
      notes: {
        top: 'Cardamom, Bergamot, Saffron',
        heart: 'Amber Resin, Smoked Cedar',
        base: 'Agarwood Oud, Madagascar Vanilla'
      },
      longevity: 92,
      volumes: [
        { label: '10ml Decant', priceUsd: 18 },
        { label: '50ml Bottle', priceUsd: 68 },
        { label: '100ml Bottle', priceUsd: 108 }
      ]
    },
    {
      id: 'perf-smoke',
      kind: 'perfume',
      category: 'perfumes',
      sku: 'PRF-108',
      title: 'Basalt & Black Fig Extrait',
      subtitle: 'Extrait de Parfum · Dark Aromatic',
      image: './assets/perfume-smoke.jpg',
      tag: 'NIGHT SCENT',
      tagTone: 'accent',
      authenticity: 'Authentic Sealed / Verified Decant',
      priceUsd: 22,
      stock: 10,
      description: 'Built for late nights and open air. Crisp dark fig meets charred vetiver, mineral incense, and soft suede musk.',
      notes: {
        top: 'Black Fig, Pink Pepper',
        heart: 'Frankincense, Iris Root',
        base: 'Charred Vetiver, Suede Musk'
      },
      longevity: 96,
      volumes: [
        { label: '10ml Decant', priceUsd: 22 },
        { label: '50ml Bottle', priceUsd: 82 },
        { label: '100ml Bottle', priceUsd: 128 }
      ]
    },
    {
      id: 'perf-decant',
      kind: 'perfume',
      category: 'perfumes',
      sku: 'PRF-115',
      title: 'Harare Weekend Decant Trio',
      subtitle: '3 × 10ml Glass Travel Atomizers',
      image: './assets/perfume-decant.jpg',
      tag: 'BEST VALUE',
      tagTone: 'default',
      authenticity: 'Hand-decanted from sealed originals',
      priceUsd: 39,
      stock: 12,
      description: 'Test three signature scents before committing to a full bottle: Sovereign Oud (Night), Basalt Fig (Late), and Vetiver Sun (Daytime).',
      notes: {
        top: 'Citrus Peel, Fig Leaf, Saffron',
        heart: 'Dry Vetiver, Cedar, Incense',
        base: 'Amber, Clean Musk, Tonka'
      },
      longevity: 88,
      volumes: [
        { label: '3 × 5ml Set', priceUsd: 24 },
        { label: '3 × 10ml Set', priceUsd: 39 }
      ]
    }
  ],

  bundle: {
    id: 'bundle-courtyard-night',
    title: 'The Courtyard Full Kit',
    subtitle: 'Ticket + Chore Jacket + 10ml Sovereign Oud',
    priceUsd: 82,
    wasUsd: 96,
    pieces: [
      { id: 'evt-courtyard', role: '01 · TICKET', name: 'Courtyard Live GA', image: './assets/hero-concert.jpg', variant: 'General Access' },
      { id: 'fash-jacket', role: '02 · FIT', name: 'Canvas Chore Jacket', image: './assets/fashion-jacket.jpg', variant: 'Size L · Charcoal' },
      { id: 'perf-oud', role: '03 · SCENT', name: 'Sovereign Oud 10ml', image: './assets/perfume-oud.jpg', variant: '10ml Decant' }
    ]
  },

  seedTickets: [
    {
      code: 'MOTO-CRT-8F42',
      eventId: 'evt-courtyard',
      eventTitle: 'The Courtyard Live: December Edition',
      tier: 'VIP Courtyard Deck',
      holder: 'Tendai Moyo',
      phone: '+263 77 412 8890',
      dateLabel: 'MON 28 DEC · 18:00',
      venue: 'The Brick Courtyard, Avondale West',
      used: false,
      usedAt: null,
      purchasedAt: '21 Dec 2026'
    }
  ],

  seedOrders: [
    {
      id: 'ORD-2641',
      date: '21 Dec 2026',
      status: 'Packed',
      fulfillment: 'CBD Pickup — Joina City Desk',
      payment: 'EcoCash USD',
      customer: 'Tendai Moyo',
      phone: '+263 77 412 8890',
      totalUsd: 63,
      items: [
        { title: 'The Courtyard Live — VIP Deck', qty: 1, kind: 'ticket' },
        { title: 'Sovereign Oud Amber (10ml Decant)', qty: 1, kind: 'perfume' }
      ]
    }
  ],

  /* ---------- MOTO. DINE — Curated Harare & Bulawayo Guide ---------- */
  restaurants: [
    {
      id: 'place-hre-courtyard-kitchen',
      city: 'Harare',
      suburb: 'Avondale West',
      name: 'The Olive Brick Courtyard',
      cuisine: 'Seasonal Bistro & Small Plates',
      image: './assets/dine-courtyard.jpg',
      featured: true,
      avgHeadUsd: 18,
      googleRating: 4.6,
      lat: -17.7982,
      lng: 31.0289,
      hours: 'Tue–Sun · 11:00–22:30',
      power: 'Full Solar + Gen',
      payments: ['USD Cash', 'EcoCash', 'InnBucks', 'Swipe'],
      parking: 'Guarded On-Site',
      wifi: true,
      whatsapp: '263717242424',
      vibes: ['DATE NIGHT', 'PRE-SHOW', 'SOLAR'],
      address: '14 Lomagundi Rd, Avondale West, Harare',
      summary: 'Sun-dappled brick garden serving charred citrus salads, slow-braised lamb, and cold-pressed spritzes—five minutes from The Brick Courtyard concert venue.',
      reviews: [
        {
          uid: 'seed-1',
          author: 'Rudo C.',
          rating: 5,
          pricePaidUsd: 20,
          date: '19 Dec 2026',
          tags: ['Backup Power', 'Great Vibe', 'Good Portions'],
          comment: 'Power went out in Avondale halfway through dinner and the lights didn’t even blink. Best pre-concert spot right now.'
        },
        {
          uid: 'seed-2',
          author: 'Tinashe M.',
          rating: 5,
          pricePaidUsd: 16,
          date: '12 Dec 2026',
          tags: ['Takes EcoCash', 'Safe Parking'],
          comment: 'Guard on the gate is sharp, seating under the olive tree hits at 4pm.'
        }
      ]
    },
    {
      id: 'place-hre-embers-braai',
      city: 'Harare',
      suburb: 'Belgravia',
      name: 'Embers & Stone Braai House',
      cuisine: 'Upscale Charcoal Grill',
      image: './assets/dine-braai.jpg',
      featured: false,
      avgHeadUsd: 14,
      googleRating: 4.5,
      lat: -17.8045,
      lng: 31.0442,
      hours: 'Daily · 12:00–23:30',
      power: 'Generator Backup',
      payments: ['USD Cash', 'EcoCash', 'ZiG Swipe'],
      parking: 'Guarded Lot',
      wifi: false,
      whatsapp: '263717242424',
      vibes: ['BRAAI & GRILL', 'LATE NIGHT', 'PRE-SHOW'],
      address: '2nd Street Ext, Belgravia, Harare',
      summary: 'Msasa-wood braai skewers, crisp roasted sadza bites, and smoked chili relish served late under warm tungsten rigs.',
      reviews: [
        {
          uid: 'seed-3',
          author: 'Kudzi N.',
          rating: 5,
          pricePaidUsd: 15,
          date: '20 Dec 2026',
          tags: ['Good Portions', 'Great Vibe'],
          comment: 'Their grilled sadza skewers with beef fillet are unmatched after a Friday gig.'
        }
      ]
    },
    {
      id: 'place-hre-travertine-roast',
      city: 'Harare',
      suburb: 'Mount Pleasant',
      name: 'Travertine Coffee Bar',
      cuisine: 'Specialty Espresso & Bakery',
      image: './assets/dine-cafe.jpg',
      featured: false,
      avgHeadUsd: 9,
      googleRating: 4.7,
      lat: -17.7751,
      lng: 31.0488,
      hours: 'Daily · 07:00–17:30',
      power: 'Full Solar',
      payments: ['USD Cash', 'EcoCash', 'InnBucks', 'Visa'],
      parking: 'On-Site Bays',
      wifi: true,
      whatsapp: '263717242424',
      vibes: ['CAFES & WIFI', 'SOLAR'],
      address: 'Arundel Village Wing, Mt Pleasant, Harare',
      summary: 'Quiet morning espresso bar with brass lever pulls, laminated butter croissants, and reliable Starlink Wi-Fi for remote work.',
      reviews: [
        {
          uid: 'seed-4',
          author: 'Chipo K.',
          rating: 5,
          pricePaidUsd: 8,
          date: '18 Dec 2026',
          tags: ['Fast Wi-Fi', 'Backup Power', 'Takes InnBucks'],
          comment: 'Worked here 4 hours straight during load-shedding—zero drops and the flat white is dialed in.'
        }
      ]
    },
    {
      id: 'place-hre-jacaranda-roof',
      city: 'Harare',
      suburb: 'Borrowdale',
      name: 'Highline Jacaranda Terrace',
      cuisine: 'Rooftop Tapas & Craft Bar',
      image: './assets/dine-rooftop.jpg',
      featured: false,
      avgHeadUsd: 24,
      googleRating: 4.4,
      lat: -17.7641,
      lng: 31.0846,
      hours: 'Wed–Sun · 15:00–00:30',
      power: 'Full Solar + Gen',
      payments: ['USD Cash', 'Visa', 'EcoCash'],
      parking: 'Basement Guarded',
      wifi: true,
      whatsapp: '263717242424',
      vibes: ['DATE NIGHT', 'LATE NIGHT', 'PRE-SHOW', 'SOLAR'],
      address: 'Borrowdale Rd, Harare',
      summary: 'Fifth-floor basalt terrace overlooking jacaranda canopies. Charred octopus, spiced flatbreads, and amber negronis at sundown.',
      reviews: [
        {
          uid: 'seed-5',
          author: 'Farai D.',
          rating: 4,
          pricePaidUsd: 26,
          date: '14 Dec 2026',
          tags: ['Great Vibe', 'Safe Parking'],
          comment: 'Views are crazy at sunset. Drinks take a minute when it’s packed so order early.'
        }
      ]
    },
    {
      id: 'place-hre-forno-rust',
      city: 'Harare',
      suburb: 'Greendale',
      name: 'Forno & Clay',
      cuisine: 'Wood-Fired Sourdough & Wine',
      image: './assets/dine-pizza.jpg',
      featured: false,
      avgHeadUsd: 16,
      googleRating: 4.6,
      lat: -17.8132,
      lng: 31.1165,
      hours: 'Tue–Sun · 11:30–22:00',
      power: 'Generator Backup',
      payments: ['USD Cash', 'EcoCash', 'ZiG Swipe'],
      parking: 'Guarded Yard',
      wifi: true,
      whatsapp: '263717242424',
      vibes: ['DATE NIGHT', 'CAFES & WIFI'],
      address: 'Kamfinsa Precinct, Greendale, Harare',
      summary: '48-hour fermented sourdough pies blistered in a terracotta dome oven, paired with charred broccolini and crisp Cape whites.',
      reviews: [
        {
          uid: 'seed-6',
          author: 'Nyasha G.',
          rating: 5,
          pricePaidUsd: 15,
          date: '11 Dec 2026',
          tags: ['Good Portions', 'Takes EcoCash'],
          comment: 'Legit leopard-spotted crust. Quiet enough to actually hear each other talk.'
        }
      ]
    },
    {
      id: 'place-byo-sandstone-veranda',
      city: 'Bulawayo',
      suburb: 'Hillside',
      name: 'The Sandstone Veranda',
      cuisine: 'Heritage Garden Dining',
      image: './assets/dine-veranda.jpg',
      featured: true,
      avgHeadUsd: 15,
      googleRating: 4.7,
      lat: -20.1945,
      lng: 28.6132,
      hours: 'Tue–Sun · 09:00–21:30',
      power: 'Full Solar + Gen',
      payments: ['USD Cash', 'EcoCash', 'InnBucks'],
      parking: 'Walled On-Site',
      wifi: true,
      whatsapp: '263717242424',
      vibes: ['DATE NIGHT', 'CAFES & WIFI', 'SOLAR'],
      address: 'Hillside Rd, Bulawayo',
      summary: 'Restored 1930s sandstone veranda draped in bougainvillea. Slow lunches, cold citrus press, and peaceful acacia shade.',
      reviews: [
        {
          uid: 'seed-7',
          author: 'Siphosethu N.',
          rating: 5,
          pricePaidUsd: 14,
          date: '17 Dec 2026',
          tags: ['Backup Power', 'Great Vibe', 'Safe Parking'],
          comment: 'Bulawayo’s calmest Sunday lunch spot. Solar runs everything effortlessly.'
        }
      ]
    },
    {
      id: 'place-byo-matobo-grill',
      city: 'Bulawayo',
      suburb: 'Burnside',
      name: 'Granite & Fire Kitchen',
      cuisine: 'Boma Grill & Craft Sides',
      image: './assets/dine-braai.jpg',
      featured: false,
      avgHeadUsd: 13,
      googleRating: 4.5,
      lat: -20.2141,
      lng: 28.6048,
      hours: 'Daily · 12:00–23:00',
      power: 'Generator Backup',
      payments: ['USD Cash', 'EcoCash', 'ZiG Swipe'],
      parking: 'Guarded On-Site',
      wifi: false,
      whatsapp: '263717242424',
      vibes: ['BRAAI & GRILL', 'LATE NIGHT', 'PRE-SHOW'],
      address: 'Burnside Rd, Bulawayo',
      summary: 'Open flame steaks, spicy chicken wings, and late-night platters built for big groups and weekend meetups.',
      reviews: [
        {
          uid: 'seed-8',
          author: 'Mthokozisi D.',
          rating: 5,
          pricePaidUsd: 12,
          date: '15 Dec 2026',
          tags: ['Good Portions', 'Takes EcoCash'],
          comment: 'Real generous portions for $12 and the atmosphere pops after 7pm.'
        }
      ]
    },
    {
      id: 'place-byo-linen-espresso',
      city: 'Bulawayo',
      suburb: 'Suburbs',
      name: 'Parkside Roastery & Bakehouse',
      cuisine: 'Coffee, Brunch & Co-Work',
      image: './assets/dine-cafe.jpg',
      featured: false,
      avgHeadUsd: 8,
      googleRating: 4.6,
      lat: -20.1632,
      lng: 28.5964,
      hours: 'Mon–Sat · 07:30–17:00',
      power: 'Full Solar',
      payments: ['USD Cash', 'EcoCash', 'InnBucks'],
      parking: 'Street + Guard',
      wifi: true,
      whatsapp: '263717242424',
      vibes: ['CAFES & WIFI', 'SOLAR'],
      address: 'Fife St / Suburbs Border, Bulawayo',
      summary: 'Bright morning coffee bar in leafy Suburbs with sourdough toasties, single-origin pour-overs, and dependable solar power.',
      reviews: [
        {
          uid: 'seed-9',
          author: 'Nokuthula M.',
          rating: 5,
          pricePaidUsd: 9,
          date: '10 Dec 2026',
          tags: ['Fast Wi-Fi', 'Backup Power'],
          comment: 'Go-to spot for morning calls in Byo. Wi-Fi actually flies.'
        }
      ]
    }
  ]
};
