/* ==========================================================================
   Mister Chicken — demo data
   Frontend-only prototype. No backend, no authentication, no prices.
   ========================================================================== */
(function () {
  'use strict';

  const STORAGE = {
    orders: 'mrchicken.orders.v2',
    basket: 'mrchicken.basket.v2',
    note: 'mrchicken.note.v2',
    customer: 'mrchicken.customer.v2',
    lang: 'mrchicken.lang.v2'
  };

  const categories = [
    { id: 'whole', label: { fr: 'Poulet entier', en: 'Whole chicken', ar: 'دجاج كامل' } },
    { id: 'cuts', label: { fr: 'Morceaux', en: 'Cuts', ar: 'قطع الدجاج' } },
    { id: 'offal', label: { fr: 'Abats', en: 'Offal', ar: 'الأحشاء' } },
    { id: 'nuggets', label: { fr: 'Nuggets', en: 'Nuggets', ar: 'ناجتس' } },
    { id: 'prepared', label: { fr: 'Préparations', en: 'Prepared products', ar: 'محضّرات' } },
    { id: 'skewers', label: { fr: 'Brochettes', en: 'Skewers', ar: 'أسياخ' } }
  ];

  /* Images live in imgs/products/ (web-optimised copies of the original
     imgs/*.webp assets, which are kept untouched). */
  const products = [
    {
      id: 1,
      category: 'whole',
      image: 'poulet_cellophane.40a5c8eb8a1c',
      name: { fr: 'Poulet entier emballé', en: 'Whole packaged chicken', ar: 'دجاج كامل مغلف' },
      desc: {
        fr: 'Poulet entier conditionné sous film, prêt pour vos préparations en cuisine.',
        en: 'Whole chicken wrapped for professional kitchen preparation.',
        ar: 'دجاج كامل مغلف وجاهز لتحضيرات المطبخ.'
      }
    },
    {
      id: 2,
      category: 'cuts',
      image: 'filet_poulet.a1186532e150',
      name: { fr: 'Filet de poulet', en: 'Chicken breast fillet', ar: 'صدر الدجاج (فيليه)' },
      desc: {
        fr: 'Filets de poulet conditionnés, adaptés à vos menus et à vos préparations.',
        en: 'Packaged chicken breast fillets, suited to your menus and recipes.',
        ar: 'شرائح صدر دجاج مغلفة، مناسبة لقوائمكم وتحضيراتكم.'
      }
    },
    {
      id: 3,
      category: 'cuts',
      image: 'cuisse_poulet.764275715151',
      name: { fr: 'Cuisses de poulet', en: 'Chicken thighs', ar: 'أفخاذ الدجاج' },
      desc: {
        fr: 'Cuisses de poulet conditionnées, disponibles au kilo pour les professionnels.',
        en: 'Packaged chicken thighs, available by the kilogram for professionals.',
        ar: 'أفخاذ دجاج مغلفة، متوفرة بالكيلوغرام للمهنيين.'
      }
    },
    {
      id: 4,
      category: 'cuts',
      image: 'aileron_poulet.88008e30449b',
      name: { fr: 'Ailerons de poulet', en: 'Chicken wings', ar: 'أجنحة الدجاج' },
      desc: {
        fr: 'Ailerons de poulet conditionnés, pour vos menus et vos grillades.',
        en: 'Packaged chicken wings, for your menus and grills.',
        ar: 'أجنحة دجاج مغلفة، لقوائمكم ومشاويِّكم.'
      }
    },
    {
      id: 5,
      category: 'cuts',
      image: 'chicken_neck.c12cc8726075',
      name: { fr: 'Cou de poulet', en: 'Chicken neck', ar: 'رقبة الدجاج' },
      desc: {
        fr: 'Cou de poulet conditionné, pour vos préparations et vos bouillons.',
        en: 'Packaged chicken neck, for your recipes and stocks.',
        ar: 'رقبة دجاج مغلفة، لتحضيراتكم ومرقاتكم.'
      }
    },
    {
      id: 6,
      category: 'cuts',
      image: 'manchonnette_poulet.531092039b83',
      name: { fr: 'Manchonnettes de poulet', en: 'Chicken drumettes', ar: 'مانشونيت الدجاج' },
      desc: {
        fr: 'Manchonnettes de poulet conditionnées, adaptées aux menus et aux grillades.',
        en: 'Packaged chicken drumettes, suited to menus and grills.',
        ar: 'مانشونيت دجاج مغلفة، مناسبة للقوائم والمشاوي.'
      }
    },
    {
      id: 7,
      category: 'cuts',
      image: 'pilon_poulet.be374245775c',
      name: { fr: 'Pilons de poulet', en: 'Chicken drumsticks', ar: 'أفخاذ الدجاج السفلية' },
      desc: {
        fr: 'Pilons de poulet conditionnés, disponibles au kilo pour vos menus.',
        en: 'Packaged chicken drumsticks, available by the kilogram for your menus.',
        ar: 'أفخاذ دجاج سفلية مغلفة، متوفرة بالكيلوغرام لقوائمكم.'
      }
    },
    {
      id: 8,
      category: 'offal',
      image: 'Foie_poulet.e390edc7cfa0',
      name: { fr: 'Foie de poulet', en: 'Chicken liver', ar: 'كبد الدجاج' },
      desc: {
        fr: 'Foie de poulet conditionné, pour vos recettes et préparations.',
        en: 'Packaged chicken liver, for your recipes and preparations.',
        ar: 'كبد دجاج مغلف، لوصفاتكم وتحضيراتكم.'
      }
    },
    {
      id: 9,
      category: 'skewers',
      image: 'brochettes_poulet.6efba612e656',
      name: { fr: 'Brochettes de poulet', en: 'Chicken skewers', ar: 'أسياخ الدجاج' },
      desc: {
        fr: 'Brochettes de poulet prêtes à cuire, conditionnées pour les professionnels.',
        en: 'Chicken skewers ready to cook, packaged for professionals.',
        ar: 'أسياخ دجاج جاهزة للطهي، مغلفة للمهنيين.'
      }
    },
    {
      id: 10,
      category: 'nuggets',
      image: 'burger_nuggets.69548b3a10d3',
      name: { fr: 'Burger nuggets', en: 'Chicken burger nuggets', ar: 'ناجتس برغر الدجاج' },
      desc: {
        fr: 'Nuggets de poulet en format burger, conditionnés pour vos menus.',
        en: 'Burger-format chicken nuggets, packaged for your menus.',
        ar: 'ناجتس دجاج بحجم البرغر، مغلفة لقوائمكم.'
      }
    },
    {
      id: 11,
      category: 'nuggets',
      image: 'finger_nuggets.5abb5119ceda',
      name: { fr: 'Finger nuggets', en: 'Chicken finger nuggets', ar: 'أصابع ناجتس الدجاج' },
      desc: {
        fr: 'Nuggets de poulet en format doigt, prêts à cuire.',
        en: 'Finger-format chicken nuggets, ready to cook.',
        ar: 'ناجتس دجاج على شكل أصابع، جاهزة للطهي.'
      }
    },
    {
      id: 12,
      category: 'nuggets',
      image: 'nuggets_petits.12f20a552365',
      name: { fr: 'Petits nuggets', en: 'Small chicken nuggets', ar: 'ناجتس دجاج صغيرة' },
      desc: {
        fr: 'Petits nuggets de poulet, conditionnés pour le service et les menus.',
        en: 'Small chicken nuggets, packaged for service and menus.',
        ar: 'ناجتس دجاج صغيرة، مغلفة للخدمة والقوائم.'
      }
    },
    {
      id: 13,
      category: 'nuggets',
      image: 'nuggets_rond.1df01673b08f',
      name: { fr: 'Nuggets ronds', en: 'Round chicken nuggets', ar: 'ناجتس دجاج دائرية' },
      desc: {
        fr: 'Nuggets de poulet de forme ronde, conditionnés au kilo.',
        en: 'Round-shaped chicken nuggets, packaged by the kilogram.',
        ar: 'ناجتس دجاج دائرية الشكل، مغلفة بالكيلوغرام.'
      }
    },
    {
      id: 14,
      category: 'prepared',
      image: 'Merguez_poulet.432f80e8879a',
      name: { fr: 'Merguez de poulet', en: 'Chicken merguez', ar: 'مرقاز الدجاج' },
      desc: {
        fr: 'Merguez de poulet conditionnées, prêtes à cuire.',
        en: 'Packaged chicken merguez, ready to cook.',
        ar: 'مرقاز دجاج مغلف، جاهز للطهي.'
      }
    },
    {
      id: 15,
      category: 'prepared',
      image: 'HACHE_DE_POULET.6d8ca62cc6ac',
      name: { fr: 'Haché de poulet', en: 'Minced chicken', ar: 'دجاج مفروم' },
      desc: {
        fr: 'Haché de poulet conditionné, pour vos recettes et préparations.',
        en: 'Packaged minced chicken, for your recipes and preparations.',
        ar: 'دجاج مفروم مغلف، لوصفاتكم وتحضيراتكم.'
      }
    },
  ];

  /* ----------------------------------------------------------------------
     Fictional demonstration requests.
     They are clearly flagged as examples in the interface and can be reset.
     ---------------------------------------------------------------------- */
  function seedOrders(now) {
    const base = now || Date.now();
    const at = (minutesAgo) => new Date(base - minutesAgo * 60000).toISOString();
    const dateIn = (days) => {
      const d = new Date(base + days * 86400000);
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return d.getFullYear() + '-' + m + '-' + day;
    };
    const note = (fr, en, ar) => ({ fr: fr, en: en, ar: ar });

    return [
      {
        id: 'demo-1048', ref: 'MC-2026-1048', demo: true,
        business: 'Restaurant Al Bahri', contact: 'Youssef El Amrani', phone: '06 12 34 56 78',
        city: 'Tanger', address: 'Avenue Mohammed VI, Tanger', preferredDate: dateIn(1),
        notes: note('Livraison avant 10h si possible.', 'Delivery before 10am if possible.', 'يُفضّل التسليم قبل الساعة 10 صباحاً.'),
        items: [{ id: 1, qty: 25 }, { id: 2, qty: 12 }, { id: 4, qty: 8 }],
        status: 'preparing', createdAt: at(300), updatedAt: at(70),
        history: [
          { status: 'new', at: at(300), by: 'customer' },
          { status: 'review', at: at(285), by: 'supplier' },
          { status: 'confirmed', at: at(240), by: 'supplier' },
          { status: 'preparing', at: at(70), by: 'supplier' }
        ]
      },
      {
        id: 'demo-1047', ref: 'MC-2026-1047', demo: true,
        business: 'Snack Le Gourmet', contact: 'Sara Benali', phone: '06 23 45 67 89',
        city: 'Tanger', address: 'Rue de la Liberté, Tanger', preferredDate: dateIn(2),
        notes: note('Merci de confirmer la disponibilité des cuisses.', 'Please confirm thigh availability.', 'يرجى تأكيد توفر الأفخاذ.'),
        items: [{ id: 3, qty: 15, proposedQty: 12 }, { id: 6, qty: 10 }, { id: 4, qty: 8 }],
        status: 'proposal', createdAt: at(1740), updatedAt: at(1500),
        proposal: {
          at: at(1500),
          note: note(
            'Nous disposons de 12 kg de cuisses pour cette semaine. Les autres quantités sont confirmées.',
            'We have 12 kg of thighs available this week. The other quantities are confirmed.',
            'لدينا 12 كغ من الأفخاذ هذا الأسبوع. الكميات الأخرى مؤكدة.'
          )
        },
        history: [
          { status: 'new', at: at(1740), by: 'customer' },
          { status: 'review', at: at(1730), by: 'supplier' },
          { status: 'proposal', at: at(1500), by: 'supplier' }
        ]
      },
      {
        id: 'demo-1046', ref: 'MC-2026-1046', demo: true,
        business: 'Restaurant Al Medina', contact: 'Amine Tazi', phone: '06 34 56 78 90',
        city: 'Tanger', address: 'Boulevard Pasteur, Tanger', preferredDate: dateIn(1),
        notes: note('Commande pour le service du soir.', 'Order for the evening service.', 'طلب لخدمة الفترة المسائية.'),
        items: [{ id: 1, qty: 30 }, { id: 5, qty: 18 }],
        status: 'new', createdAt: at(35), updatedAt: at(35),
        history: [{ status: 'new', at: at(35), by: 'customer' }]
      },
      {
        id: 'demo-1045', ref: 'MC-2026-1045', demo: true,
        business: 'Traiteur Kasbah', contact: 'Nadia Bennis', phone: '06 45 67 89 01',
        city: 'Tanger', address: 'Zone Malabata, Tanger', preferredDate: dateIn(0),
        notes: null,
        items: [{ id: 9, qty: 20 }, { id: 10, qty: 15 }, { id: 14, qty: 10 }],
        status: 'ready', createdAt: at(2880), updatedAt: at(120),
        history: [
          { status: 'new', at: at(2880), by: 'customer' },
          { status: 'review', at: at(2860), by: 'supplier' },
          { status: 'confirmed', at: at(2800), by: 'supplier' },
          { status: 'preparing', at: at(2600), by: 'supplier' },
          { status: 'ready', at: at(120), by: 'supplier' }
        ]
      },
      {
        id: 'demo-1044', ref: 'MC-2026-1044', demo: true,
        business: 'Café Maure', contact: 'Karim Idrissi', phone: '06 56 78 90 12',
        city: 'Tanger', address: 'Petit Socco, Tanger', preferredDate: dateIn(-2),
        notes: null,
        items: [{ id: 6, qty: 8 }, { id: 11, qty: 12 }, { id: 15, qty: 10 }],
        status: 'delivered', createdAt: at(5760), updatedAt: at(3000),
        history: [
          { status: 'new', at: at(5760), by: 'customer' },
          { status: 'review', at: at(5750), by: 'supplier' },
          { status: 'confirmed', at: at(5700), by: 'supplier' },
          { status: 'preparing', at: at(5600), by: 'supplier' },
          { status: 'ready', at: at(5400), by: 'supplier' },
          { status: 'delivered', at: at(3000), by: 'supplier' }
        ]
      },
      {
        id: 'demo-1043', ref: 'MC-2026-1043', demo: true,
        business: 'Riad Tanja', contact: 'Leila Fassi', phone: '06 67 89 01 23',
        city: 'Tanger', address: 'Médina, Tanger', preferredDate: dateIn(1),
        notes: note('Prévoir des conditionnements de 5 kg.', 'Please prepare 5 kg packs.', 'يرجى تجهيز عبوات من 5 كغ.'),
        items: [{ id: 2, qty: 12 }, { id: 7, qty: 20 }, { id: 13, qty: 12 }],
        status: 'confirmed', createdAt: at(1500), updatedAt: at(1380),
        proposal: {
          at: at(1450),
          note: note('12 kg de filets sont disponibles, le reste de la demande est confirmé.', '12 kg of fillets are available; the rest of the request is confirmed.', 'يتوفر 12 كغ من الصدور، وباقي الطلب مؤكد.')
        },
        history: [
          { status: 'new', at: at(1500), by: 'customer' },
          { status: 'review', at: at(1490), by: 'supplier' },
          { status: 'proposal', at: at(1450), by: 'supplier' },
          { status: 'accepted', at: at(1400), by: 'customer' },
          { status: 'confirmed', at: at(1380), by: 'supplier' }
        ]
      },
      {
        id: 'demo-1042', ref: 'MC-2026-1042', demo: true,
        business: 'Boucherie Centrale', contact: 'Omar Chraibi', phone: '06 78 90 12 34',
        city: 'Tanger', address: 'Marché central, Tanger', preferredDate: dateIn(2),
        notes: null,
        items: [{ id: 5, qty: 12, proposedQty: 8 }, { id: 8, qty: 10 }],
        status: 'proposal_rejected', createdAt: at(3480), updatedAt: at(3300),
        proposal: {
          at: at(3400),
          note: note('8 kg de cou sont disponibles pour cette commande.', '8 kg of neck are available for this order.', 'يتوفر 8 كغ من الرقبة لهذا الطلب.')
        },
        history: [
          { status: 'new', at: at(3480), by: 'customer' },
          { status: 'review', at: at(3470), by: 'supplier' },
          { status: 'proposal', at: at(3400), by: 'supplier' },
          { status: 'proposal_rejected', at: at(3300), by: 'customer' }
        ]
      }
    ];
  }


  window.MC_DATA = {
    STORAGE: STORAGE,
    categories: categories,
    products: products,
    statuses: ['new', 'review', 'proposal', 'accepted', 'proposal_rejected', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled'],
    statusGroups: {
      new: ['new', 'review'],
      awaiting: ['proposal', 'accepted', 'proposal_rejected'],
      preparing: ['confirmed', 'preparing'],
      ready: ['ready'],
      delivered: ['delivered']
    },
    seedOrders: seedOrders
  };
})();
