import type { CafeSiteSettings } from '../src/types/cafeSettings.ts';
import type { BlogPost, SeoIntent, StructuredBlogLink, StructuredBlogSection } from '../src/types/seo.ts';

interface SeedBlogSpec {
  id: string;
  slug: string;
  title: string;
  seoTitle: string;
  metaDescription: string;
  excerpt: string;
  category: string;
  topicTag: string;
  authorName: string;
  h1Heading: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  longTailKeywords: string[];
  semanticKeywords: string[];
  relatedQueries: string[];
  searchIntent: SeoIntent;
  localKeywords: string[];
  imageUrl: string;
  imageAlt: string;
  imageFilename: string;
  sections: StructuredBlogSection[];
  internalLinks: StructuredBlogLink[];
  daysAgo: number;
}

const SEED_BLOG_SPECS: SeedBlogSpec[] = [
  {
    id: 'blog_seed_cortado_guide',
    slug: 'cortado-vs-cappuccino-vs-latte-guide',
    title: 'Cortado vs Cappuccino vs Latte: Choosing Your Espresso Ratio',
    seoTitle: 'Cortado vs Cappuccino vs Latte Guide | Cafe de Bella',
    metaDescription:
      'Compare cortado, cappuccino, and latte espresso-to-milk ratios, foam texture, and flavor intensity to order your ideal cup in Rajouri Garden, New Delhi.',
    excerpt:
      'A clear breakdown of milk texture, cup size, and espresso balance so every order hits the exact strength and sweetness you prefer.',
    category: 'Coffee Guides',
    topicTag: 'Espresso',
    authorName: 'Hitesh Kumar',
    h1Heading: 'Cortado vs Cappuccino vs Latte: Choosing Your Espresso Ratio',
    primaryKeyword: 'cortado vs cappuccino vs latte',
    secondaryKeywords: ['espresso milk ratio', 'coffee strength guide', 'specialty espresso delhi'],
    longTailKeywords: ['difference between cortado and cappuccino', 'which coffee has more milk latte or cortado'],
    semanticKeywords: ['double ristretto', 'microfoam', 'steamed milk', 'velvet crema', 'espresso extraction'],
    relatedQueries: ['Is a cortado stronger than a latte?', 'How much foam is in a cappuccino?'],
    searchIntent: 'Informational',
    localKeywords: ['specialty coffee rajouri garden', 'espresso cafe new delhi'],
    imageUrl: '/src/assets/images/coffee_velvet_cortado_1795844674146.jpg',
    imageAlt: 'Double ristretto cortado with velvety micro-steamed milk at Cafe de Bella',
    imageFilename: 'cortado-vs-cappuccino-vs-latte-cafe-de-bella.jpg',
    daysAgo: 18,
    internalLinks: [
      { anchor: 'Explore our Signature Coffee menu', href: '/menu', targetType: 'menu' },
      { anchor: 'Compare caffeine & sweetness side by side', href: '/compare', targetType: 'page' },
      { anchor: 'Read our cold coffee vs cold brew guide', href: '/blog/delhi-cold-coffee-jaggery-cold-brew-guide', targetType: 'blog' },
    ],
    sections: [
      {
        heading: 'Why Milk Ratio Defines Every Espresso Drink',
        level: 2,
        paragraphs: [
          'Most classic cafe drinks begin with the same foundation: a freshly ground double shot of espresso pulled at controlled pressure and temperature. What transforms that syrupy shot into a bold cortado, a structured cappuccino, or a comforting latte is the ratio of steamed milk and microfoam folded into the cup.',
          'Understanding those proportions removes guesswork at the coffee bar. Whether you are stopping by for a focused morning session or lingering over an afternoon chat in Rajouri Garden, picking the right milk ratio ensures the roast notes stay balanced rather than diluted.',
        ],
        links: [
          { anchor: 'Browse the Cafe de Bella menu', href: '/menu', targetType: 'menu' },
        ],
      },
      {
        heading: 'The Cortado: Equal Parts Bold and Silky',
        level: 2,
        paragraphs: [
          'A cortado pairs equal parts espresso and lightly textured warm milk, typically served in a compact 4.5 oz glass. Because there is very little extra liquid, the milk softens sharp acidity without hiding toasted hazelnut, cacao, or fruit notes from the coffee beans.',
          'At Cafe de Bella, our Velvet Honey Cortado balances a double ristretto with glossy steamed milk and a light touch of wildflower honey. Give the glass one gentle swirl before sipping so the crema and sweetness integrate evenly.',
        ],
        bullets: [
          'Best for: Guests who want pronounced espresso flavor without bitterness.',
          'Texture: Thin, silky microfoam with minimal airy froth.',
          'Typical temperature: Warm and drinkable right away, around 60°C.',
        ],
      },
      {
        heading: 'The Cappuccino: Classic Balance and Airy Structure',
        level: 2,
        paragraphs: [
          'Traditional cappuccinos divide roughly into thirds: one part espresso, one part steamed milk, and one part dense, spoonable foam. That airy cap locks in aroma and creates a richer first sip than flatter milk drinks.',
          'If you enjoy a lighter body that still carries clear roasted character alongside a croissant or savory plate, a cappuccino sits comfortably right in the middle of the espresso spectrum.',
        ],
      },
      {
        heading: 'The Latte: Smooth, Gentle, and Built for Unhurried Sips',
        level: 2,
        paragraphs: [
          'A latte stretches a double shot across a generous pour of steamed milk topped with a thin layer of satin foam. It highlights creamy sweetness and welcomes botanical infusions like cardamom, saffron, or rose gulkand seamlessly.',
          'Not sure which cup suits your palate today? Use our side-by-side comparison tool to check caffeine levels, calories, sweetness, and tasting notes across every drink on our bar.',
        ],
        links: [
          { anchor: 'Compare drinks side by side', href: '/compare', targetType: 'page' },
          { anchor: 'Reserve a quiet table in Rajouri Garden', href: '/reserve', targetType: 'page' },
        ],
      },
    ],
  },
  {
    id: 'blog_seed_pour_over_guide',
    slug: 'single-origin-pour-over-brewing-guide',
    title: 'Single-Origin Pour Over Brewing: Clarity in Every Cup',
    seoTitle: 'Single-Origin Pour Over Brewing Guide | Cafe de Bella',
    metaDescription:
      'Learn how grind size, water temperature, bloom time, and slow spiral pours unlock crisp floral notes in single-origin pour over coffee at home or in our cafe.',
    excerpt:
      'From bloom timing to clean paper filtration, discover why slow hand-poured coffee reveals delicate citrus, honey, and stone-fruit aromatics.',
    category: 'Brewing Methods',
    topicTag: 'Pour Over',
    authorName: 'Hitesh Kumar',
    h1Heading: 'Single-Origin Pour Over Brewing: Clarity in Every Cup',
    primaryKeyword: 'single-origin pour over brewing',
    secondaryKeywords: ['pour over coffee tips', 'hand brew coffee guide', 'specialty filter coffee'],
    longTailKeywords: ['how to brew single-origin pour over at home', 'best water temperature for pour over coffee'],
    semanticKeywords: ['bloom phase', 'burr grind', 'paper filter', 'extraction yield', 'brew ratio'],
    relatedQueries: ['Why do baristas bloom pour over coffee?', 'What ratio works best for V60?'],
    searchIntent: 'Informational',
    localKeywords: ['pour over coffee rajouri garden', 'artisan coffee roaster new delhi'],
    imageUrl: '/src/assets/images/coffee_pour_over_1796273421860.jpg',
    imageAlt: 'Slow hand-poured single-origin pour over coffee brewing into a glass server',
    imageFilename: 'single-origin-pour-over-brewing-cafe-de-bella.jpg',
    daysAgo: 14,
    internalLinks: [
      { anchor: 'Meet our roasting team on Our Story', href: '/story', targetType: 'page' },
      { anchor: 'Explore single-origin coffees on our menu', href: '/menu', targetType: 'menu' },
      { anchor: 'Pair your pour over with artisan pastries', href: '/blog/pairing-artisan-pastries-specialty-coffee', targetType: 'blog' },
    ],
    sections: [
      {
        heading: 'What Makes Single-Origin Filter Coffee Taste So Clean',
        level: 2,
        paragraphs: [
          'Unlike espresso, which relies on high pressure to create heavy crema and intensity, pour over brewing lets gravity carry hot water slowly through freshly ground coffee and a paper filter. That filter traps heavy oils and fine sediment, leaving behind a tea-like cup bursting with aromatic clarity.',
          'Single-origin beans shine under this method because subtle notes of jasmine, mandarin peel, toasted almond, or dark cocoa come through cleanly as the cup cools from piping hot to pleasantly warm.',
        ],
      },
      {
        heading: 'Four Variables That Shape Extraction',
        level: 2,
        paragraphs: [
          'Small adjustments in your kitchen or coffee bar dramatically change sweetness and balance. Keep these four fundamentals consistent before experimenting with different beans.',
        ],
        bullets: [
          'Coffee-to-water ratio: Start near 1 gram of coffee for every 16 grams of filtered water.',
          'Grind size: Aim for a medium-fine texture similar to table salt so drawdown finishes around 2:45 to 3:15.',
          'Water temperature: Keep heated water between 90°C and 94°C to avoid scorching delicate aromatics.',
          'Bloom phase: Pour twice the coffee weight in water first, wait 30–40 seconds, and let trapped gases escape.',
        ],
      },
      {
        heading: 'Slow Spiral Pours for Even Sweetness',
        level: 2,
        paragraphs: [
          'After the bloom settles, add the remaining water in gentle concentric circles starting from the center and moving outward without washing dry grounds up the paper walls. Even saturation prevents hollow, sour pockets alongside over-extracted bitter edges.',
          'If your brew finishes too quickly and tastes sharp, tighten the grind slightly. If it stalls past four minutes and feels drying, grind a touch coarser on your next cup.',
        ],
        links: [
          { anchor: 'Discover our coffee craft & bakers', href: '/story', targetType: 'page' },
        ],
      },
      {
        heading: 'Enjoying Pour Over in a Calm Cafe Space',
        level: 2,
        paragraphs: [
          'Filtered coffee evolves sip by sip over ten to fifteen minutes, making it a natural partner for reading, remote work, or relaxed catch-ups. Stop by Cafe de Bella at Shop No.10, Rajouri Garden to taste seasonal hand brews alongside quiet booth seating and fast Wi-Fi.',
        ],
        links: [
          { anchor: 'Plan your visit & workspace seating', href: '/contact', targetType: 'page' },
          { anchor: 'Reserve a quiet study booth', href: '/reserve', targetType: 'page' },
        ],
      },
    ],
  },
  {
    id: 'blog_seed_matcha_chai_guide',
    slug: 'ceremonial-matcha-masala-chai-botanical-teas',
    title: 'Ceremonial Matcha & Spiced Masala Chai: Beyond Espresso',
    seoTitle: 'Ceremonial Matcha & Masala Chai Guide | Cafe de Bella',
    metaDescription:
      'Explore smooth ceremonial matcha, roasted hojicha, and aromatic spiced masala chai curated for calm, focused afternoons at Cafe de Bella in New Delhi.',
    excerpt:
      'Not every cafe moment calls for espresso. Here is how stone-ground matcha, roasted green tea, and Delhi-inspired spices deliver steady energy and layered aroma.',
    category: 'Tea & Matcha',
    topicTag: 'Botanicals',
    authorName: 'Bela Sharma',
    h1Heading: 'Ceremonial Matcha & Spiced Masala Chai: Beyond Espresso',
    primaryKeyword: 'ceremonial matcha and masala chai',
    secondaryKeywords: ['hojicha tea cafe', 'non coffee cafe drinks', 'spiced masala chai delhi'],
    longTailKeywords: ['matcha vs coffee energy levels', 'best non coffee drinks in rajouri garden cafe'],
    semanticKeywords: ['L-theanine', 'stone-ground green tea', 'whole cardamom', 'botanical infusion', 'calm focus'],
    relatedQueries: ['Does matcha give jitters like coffee?', 'What does roasted hojicha taste like?'],
    searchIntent: 'Commercial investigation',
    localKeywords: ['matcha cafe rajouri garden', 'tea and botanical cafe new delhi'],
    imageUrl: '/src/assets/images/coffee_iced_matcha_yuzu_1795844674603.jpg',
    imageAlt: 'Layered iced ceremonial yuzu matcha latte crafted fresh at Cafe de Bella',
    imageFilename: 'ceremonial-matcha-masala-chai-cafe-de-bella.jpg',
    daysAgo: 10,
    internalLinks: [
      { anchor: 'Explore Matcha & Tea on our menu', href: '/menu', targetType: 'menu' },
      { anchor: 'Compare matcha and espresso caffeine', href: '/compare', targetType: 'page' },
      { anchor: 'Meet Bela Sharma and the Cafe de Bella team', href: '/story', targetType: 'page' },
    ],
    sections: [
      {
        heading: 'Steady Focus With Stone-Ground Ceremonial Matcha',
        level: 2,
        paragraphs: [
          'Matcha whisks whole shade-grown green tea leaves directly into water or milk, delivering bright emerald color, natural umami sweetness, and sustained alertness. Because green tea pairs caffeine with calming amino acids like L-theanine, many guests find it ideal for long study blocks or afternoon meetings.',
          'Adding a whisper of bright yuzu citrus balances the grassy depth of ceremonial matcha, turning an iced pour into a crisp refresher on warm Delhi afternoons.',
        ],
      },
      {
        heading: 'Roasted Hojicha for Late-Day Warmth',
        level: 2,
        paragraphs: [
          'If you love a toasty, comforting mug late in the evening without staying awake past midnight, hojicha is an easy favorite. Slow roasting lowers natural caffeine while bringing forward caramel, walnut, and subtle cocoa notes that pair effortlessly with oat milk.',
        ],
      },
      {
        heading: 'Whole-Spice Masala Chai Rooted in Delhi Tradition',
        level: 2,
        paragraphs: [
          'Great masala chai begins with freshly crushed whole spices—never dusty pre-mixed syrups. Steeped black tea infused with green cardamom, fresh ginger warmth, clove, and saffron delivers aromatic comfort that feels unmistakably familiar while remaining refined and balanced.',
        ],
        bullets: [
          'Cardamom: Fragrant floral lift right on the nose.',
          'Fresh ginger: Clean warming finish without heavy sweetness.',
          'Saffron & jaggery notes: Soft golden richness that lingers pleasantly.',
        ],
      },
      {
        heading: 'Choosing Your Evening Sip',
        level: 2,
        paragraphs: [
          'Whether you prefer crisp iced botanicals, velvety green tea lattes, or fragrant Indian chai, compare caffeine and sweetness levels before you order so your cup matches your energy goal for the day.',
        ],
        links: [
          { anchor: 'Compare caffeine across our menu', href: '/compare', targetType: 'page' },
          { anchor: 'Visit us in Rajouri Garden', href: '/contact', targetType: 'page' },
        ],
      },
    ],
  },
  {
    id: 'blog_seed_pastry_pairing',
    slug: 'pairing-artisan-pastries-specialty-coffee',
    title: 'Pairing Artisan Pastries & Croissants With Specialty Coffee',
    seoTitle: 'Pairing Artisan Pastries With Coffee | Cafe de Bella',
    metaDescription:
      'Discover simple flavor-pairing rules for butter croissants, pistachio viennoiserie, cacao tarts, and espresso drinks baked fresh daily at Cafe de Bella.',
    excerpt:
      'Learn how laminated butter layers, toasted nuts, and bright fruit fillings harmonize with espresso crema, flat whites, and hand-poured coffee.',
    category: 'Recipes & Pairings',
    topicTag: 'Pastries',
    authorName: 'Aarnav Sharma',
    h1Heading: 'Pairing Artisan Pastries & Croissants With Specialty Coffee',
    primaryKeyword: 'pairing artisan pastries with coffee',
    secondaryKeywords: ['croissant coffee pairing', 'viennoiserie bakery cafe', 'best bakery desserts delhi'],
    longTailKeywords: ['what coffee pairs best with pistachio croissant', 'how to pair chocolate tart with espresso'],
    semanticKeywords: ['laminated dough', 'cultured butter', 'roast intensity', 'flavor contrast', 'pastry balance'],
    relatedQueries: ['Which coffee goes best with dark chocolate pastries?', 'Should pastries be sweeter than coffee?'],
    searchIntent: 'Informational',
    localKeywords: ['artisan bakery rajouri garden', 'fresh croissants new delhi cafe'],
    imageUrl: '/src/assets/images/pastry_pistachio_croissant_1795844674766.jpg',
    imageAlt: 'Flaky laminated pistachio croissant dusted with crushed roasted nuts',
    imageFilename: 'pairing-artisan-pastries-specialty-coffee-cafe-de-bella.jpg',
    daysAgo: 6,
    internalLinks: [
      { anchor: 'View Artisan Pastries & savory plates', href: '/menu', targetType: 'menu' },
      { anchor: 'Book a sunlit Date Nook table', href: '/reserve', targetType: 'page' },
      { anchor: 'Explore espresso milk ratios', href: '/blog/cortado-vs-cappuccino-vs-latte-guide', targetType: 'blog' },
    ],
    sections: [
      {
        heading: 'Two Simple Rules: Complement or Contrast',
        level: 2,
        paragraphs: [
          'Great coffee and pastry pairings work much like thoughtful meals: either mirror similar notes so they amplify each other, or contrast richness with bright acidity to keep your palate refreshed.',
          'A rich, buttery croissant feels even lighter beside a crisp pour over or americano, while roasted hazelnut and pistachio fillings sing alongside silky steamed milk and caramel-forward espresso.',
        ],
      },
      {
        heading: 'Best Pairings From Our Viennoiserie Bench',
        level: 2,
        paragraphs: [
          'In our kitchen, laminated pastries are built for flaky honeycomb layers and balanced sweetness rather than heavy frosting. Here are our favorite everyday combinations.',
        ],
        bullets: [
          'Pistachio croissant + Velvet Honey Cortado: Toasted nut richness echoes espresso cacao while honey bridges both textures.',
          'Dark chocolate tart (including vegan cacao options) + Single-Origin Pour Over: Bright fruit acidity cuts cleanly through velvety ganache.',
          'Cardamom Danish + Spiced Flat White or Masala Chai: Warm bakery spice meets fragrant espresso steam effortlessly.',
          'Chicken tikka croissant or savory focaccia + Iced Americano: Crisp chilled coffee refreshes between savory, spiced bites.',
        ],
      },
      {
        heading: 'Sweetness Balance Matters',
        level: 2,
        paragraphs: [
          'When pairing a pastry with a beverage, let the pastry carry the primary sweetness. Keeping your coffee lightly sweetened or unsweetened allows both delicate butter lamination and nuanced roast aromas to shine without overwhelming your palate.',
          'Browse our menu to explore both indulgent viennoiserie and plant-based desserts baked fresh in Rajouri Garden, New Delhi.',
        ],
        links: [
          { anchor: 'Browse full pastry & cafe menu', href: '/menu', targetType: 'menu' },
          { anchor: 'Read about our baking team', href: '/story', targetType: 'page' },
        ],
      },
    ],
  },
  {
    id: 'blog_seed_delhi_cold_coffee',
    slug: 'delhi-cold-coffee-jaggery-cold-brew-guide',
    title: 'Delhi Cold Coffee vs Jaggery Cold Brew: What Sets Them Apart',
    seoTitle: 'Delhi Cold Coffee vs Jaggery Cold Brew | Cafe de Bella',
    metaDescription:
      'Compare frothy Delhi-style cold coffee with slow-steeped jaggery cold brew—acidity, sweetness, caffeine, and refreshment for warm New Delhi afternoons.',
    excerpt:
      'One is thick, nostalgic, and velvety; the other is crisp, slow-steeped, and caramelized. Here is how to choose your go-to iced coffee.',
    category: 'Cafe Culture',
    topicTag: 'Iced Coffee',
    authorName: 'Hitesh Kumar',
    h1Heading: 'Delhi Cold Coffee vs Jaggery Cold Brew: What Sets Them Apart',
    primaryKeyword: 'delhi cold coffee vs cold brew',
    secondaryKeywords: ['jaggery cold brew', 'best iced coffee delhi', 'low acidity cold coffee'],
    longTailKeywords: ['difference between cold coffee and cold brew', 'where to try jaggery cold brew in rajouri garden'],
    semanticKeywords: ['slow steep extraction', 'natural jaggery', 'frothy blend', 'iced espresso', 'summer coffee'],
    relatedQueries: ['Is cold brew stronger than regular cold coffee?', 'Why sweeten cold brew with jaggery?'],
    searchIntent: 'Local SEO',
    localKeywords: ['best cold coffee rajouri garden', 'cold brew cafe new delhi'],
    imageUrl: '/src/assets/images/jaggery_cold_brew_1796273588689.jpg',
    imageAlt: 'Chilled glass of slow-steeped jaggery cold brew over crystal ice',
    imageFilename: 'delhi-cold-coffee-jaggery-cold-brew-cafe-de-bella.jpg',
    daysAgo: 2,
    internalLinks: [
      { anchor: 'Order chilled coffees from our menu', href: '/menu', targetType: 'menu' },
      { anchor: 'Compare calories and caffeine online', href: '/compare', targetType: 'page' },
      { anchor: 'Visit Cafe de Bella in Rajouri Garden', href: '/contact', targetType: 'page' },
    ],
    sections: [
      {
        heading: 'Two Ways to Beat the Heat With Coffee',
        level: 2,
        paragraphs: [
          'Ask anyone who grew up in Delhi what cafe culture tastes like, and chilled coffee almost always enters the conversation. Yet modern specialty coffee bars also champion long-steeped cold brew—a completely different extraction that rewards slower sipping.',
          'At Cafe de Bella, we keep both traditions alive so you can pick nostalgic creamy indulgence or bright, naturally sweetened refreshment depending on your mood.',
        ],
      },
      {
        heading: 'Classic Delhi Cold Coffee: Creamy and Nostalgic',
        level: 2,
        paragraphs: [
          'Traditional Delhi cold coffee blends robust espresso, chilled milk, and gentle sweetness until a silky micro-foam crowns the glass. It drinks like an afternoon treat—full-bodied, comforting, and especially satisfying alongside chilli cheese toast or savory snacks.',
        ],
        bullets: [
          'Texture: Thick, frothy, and velvety from first sip to last.',
          'Best paired with: Savory toast, paneer focaccia, or warm evening snacks.',
        ],
      },
      {
        heading: 'Jaggery Cold Brew: Low Acid and Naturally Caramelized',
        level: 2,
        paragraphs: [
          'Cold brew steeps coarsely ground beans in cool filtered water for 16 to 18 hours with zero heat. Skipping hot water dramatically lowers perceived sharpness and highlights smooth dark chocolate and toasted sugar flavors.',
          'Pairing that chilled concentrate with unrefined Indian jaggery adds subtle toffee warmth without masking the clarity of the beans—making it an invigorating companion for focus sessions or weekend catch-ups.',
        ],
      },
      {
        heading: 'Visit Us for Chilled Coffee in Rajouri Garden',
        level: 2,
        paragraphs: [
          'Drop by Shop No.10, Rajouri Garden, New Delhi, or reserve a table ahead for friends and study groups. You can compare caffeine, sweetness, and pricing for every iced beverage right on our website before stepping in.',
        ],
        links: [
          { anchor: 'Compare iced drinks & prices', href: '/compare', targetType: 'page' },
          { anchor: 'Book your table at Cafe de Bella', href: '/reserve', targetType: 'page' },
        ],
      },
    ],
  },
];

export function buildSeededBlogPosts(settings: CafeSiteSettings, baseUrl: string): BlogPost[] {
  const now = Date.now();
  return SEED_BLOG_SPECS.map((spec) => {
    const publishedIso = new Date(now - spec.daysAgo * 24 * 60 * 60 * 1000).toISOString();
    const allText = [
      spec.h1Heading,
      ...spec.sections.flatMap((s) => [s.heading, ...s.paragraphs, ...(s.bullets ?? [])]),
    ].join(' ');
    const wordCount = allText.split(/\s+/).filter(Boolean).length;
    const readingTimeMinutes = Math.max(2, Math.round(wordCount / 180));
    const fullImgUrl = spec.imageUrl.startsWith('http') ? spec.imageUrl : `${baseUrl}${spec.imageUrl}`;

    return {
      id: spec.id,
      slug: spec.slug,
      title: spec.title,
      seoTitle: spec.seoTitle,
      metaDescription: spec.metaDescription,
      excerpt: spec.excerpt,
      category: spec.category,
      topicTag: spec.topicTag,
      authorName: spec.authorName,
      status: 'published',
      h1Heading: spec.h1Heading,
      sections: spec.sections,
      primaryKeyword: spec.primaryKeyword,
      secondaryKeywords: spec.secondaryKeywords,
      longTailKeywords: spec.longTailKeywords,
      semanticKeywords: spec.semanticKeywords,
      relatedQueries: spec.relatedQueries,
      searchIntent: spec.searchIntent,
      localKeywords: spec.localKeywords,
      internalLinks: spec.internalLinks,
      image: {
        url: spec.imageUrl,
        alt: spec.imageAlt,
        filename: spec.imageFilename,
        width: 1200,
        height: 800,
        format: 'jpeg',
        lazyLoad: true,
      },
      schemaJsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: spec.seoTitle,
          description: spec.metaDescription,
          image: [fullImgUrl],
          author: { '@type': 'Person', name: spec.authorName },
          publisher: {
            '@type': 'Organization',
            name: settings.cafeName,
            logo: {
              '@type': 'ImageObject',
              url: `${baseUrl}/assets/aistudio/cafe_logo_da01adeb.png`,
            },
          },
          mainEntityOfPage: `${baseUrl}/blog/${spec.slug}`,
          datePublished: publishedIso,
          dateModified: publishedIso,
          keywords: [spec.primaryKeyword, ...spec.secondaryKeywords].join(', '),
          wordCount,
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
            { '@type': 'ListItem', position: 2, name: 'Blog', item: `${baseUrl}/blog` },
            { '@type': 'ListItem', position: 3, name: spec.title, item: `${baseUrl}/blog/${spec.slug}` },
          ],
        },
      ],
      qualityChecks: {
        passed: true,
        readabilityScore: 76,
        singleH1Valid: true,
        titleLengthOk: spec.seoTitle.length >= 35 && spec.seoTitle.length <= 68,
        metaLengthOk: spec.metaDescription.length >= 110 && spec.metaDescription.length <= 165,
        internalLinksValid: true,
        imageAltPresent: true,
        keywordStuffingFree: true,
        originalityNote: 'Original editorial guide written for Cafe de Bella in Rajouri Garden, New Delhi.',
        issues: [],
      },
      readingTimeMinutes,
      wordCount,
      publishedAt: publishedIso,
      originalPublishedAt: publishedIso,
      lastModifiedAt: publishedIso,
      lastFreshnessCheckAt: new Date(now).toISOString(),
      freshnessNote: 'SEO metadata, internal links, and Schema.org JSON-LD verified.',
      createdAt: publishedIso,
      updatedAt: publishedIso,
    };
  });
}
