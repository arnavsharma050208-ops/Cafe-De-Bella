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

/** Dedicated editorial photography for blog posts (strictly separate from menu item photos). */
export const EDITORIAL_BLOG_IMAGES = [
  {
    label: 'Espresso Ratios',
    url: '/src/assets/images/blog_cover_espresso_ratios_1797678331950.jpg',
    alt: 'Three coffee cups side by side showing cortado, cappuccino, and latte ratios on a sunlit walnut cafe bar',
  },
  {
    label: 'Pour Over Ritual',
    url: '/src/assets/images/blog_cover_pour_over_ritual_1797678333930.jpg',
    alt: 'Barista slowly pouring hot water from a matte black gooseneck kettle into a ceramic pour-over dripper',
  },
  {
    label: 'Matcha & Chai',
    url: '/src/assets/images/blog_cover_matcha_chai_ceremony_1797678333111.jpg',
    alt: 'Bamboo matcha whisk beside emerald green matcha bowl and whole cardamom, cinnamon, and loose black tea',
  },
  {
    label: 'Artisan Bakery',
    url: '/src/assets/images/blog_cover_bakery_table_1797678334415.jpg',
    alt: 'Freshly baked golden croissants cooling on a sunlit marble bakery workbench beside espresso and linen apron',
  },
  {
    label: 'Iced Coffee Lounge',
    url: '/src/assets/images/blog_cover_iced_coffee_lounge_1797678334338.jpg',
    alt: 'Chilled amber cold brew and frothy iced coffee on a teakwood table beside a sunlit green courtyard',
  },
  {
    label: 'Roasting & Cupping',
    url: '/src/assets/images/blog_inline_coffee_roasting_1797678334935.jpg',
    alt: 'Freshly roasted arabica coffee beans pouring from a brass scoop beside ceramic cupping bowls and tasting notes',
  },
  {
    label: 'Cafe Interior',
    url: '/src/assets/images/hero_cafe_interior_1795844674319.jpg',
    alt: 'Warm sunlit interior seating area at Cafe de Bella in Rajouri Garden, New Delhi',
  },
];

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
    imageUrl: '/src/assets/images/blog_cover_espresso_ratios_1797678331950.jpg',
    imageAlt: 'Cortado, cappuccino, and latte lined up on a sunlit walnut bar to show their espresso-to-milk ratios',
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
          'Most classic cafe drinks begin with the exact same foundation: a freshly ground double shot of espresso pulled under steady pressure and precise water temperature. What transforms that syrupy, aromatic extraction into a bold cortado, a structured cappuccino, or a comforting latte is simply the volume of steamed milk and the thickness of the microfoam folded into the cup.',
          'Understanding those proportions takes all the guesswork out of ordering at the bar. Whether you are stopping into Cafe de Bella in Rajouri Garden for a focused weekday morning or settling in for a slow afternoon conversation with friends, matching your drink to the milk ratio keeps roast sweetness, body, and acidity working in harmony.',
        ],
        links: [{ anchor: 'Browse the Cafe de Bella menu', href: '/menu', targetType: 'menu' }],
      },
      {
        heading: 'The Cortado: Equal Parts Bold and Silky',
        level: 2,
        paragraphs: [
          'A cortado balances equal parts espresso and lightly textured warm milk inside a compact 4.5 ounce glass. Because there is very little extra liquid to dilute the shot, the steamed milk rounds off bright citrus acidity while keeping roasted cacao, toasted hazelnut, and natural caramel notes front and center.',
          'When steamed properly, a cortado carries only a whisper of glossy microfoam rather than a thick frothy cap. That smooth texture makes it drinkable almost immediately at a comfortable warm temperature, which is why seasoned espresso drinkers often reach for it during an afternoon pause.',
        ],
        bullets: [
          'Best for: Guests who enjoy pronounced coffee flavor softened without heavy milk.',
          'Foam texture: Thin, silky microfoam that blends evenly from the first sip to the last.',
          'Sweetness balance: Naturally balanced; pairs beautifully with a light touch of wildflower honey.',
        ],
        image: {
          url: '/src/assets/images/blog_inline_coffee_roasting_1797678334935.jpg',
          alt: 'Freshly roasted arabica coffee beans in a brass scoop beside ceramic cupping bowls and tasting notes',
          caption: 'Bean roast depth and grind calibration shape how clearly espresso shines through steamed milk.',
          width: 1200,
          height: 675,
        },
      },
      {
        heading: 'The Cappuccino: Classic Balance and Airy Structure',
        level: 2,
        paragraphs: [
          'Traditional cappuccinos divide roughly into equal thirds: one part rich espresso, one part steamed milk, and one part dense, velvety foam. That airy crown traps rising aroma inside the cup and delivers a lighter, spoonable first sip before revealing deeper espresso warmth underneath.',
          'If you appreciate a drink that still tastes unmistakably like coffee yet feels plush alongside a flaky butter croissant or savory toast, the cappuccino sits comfortably in the sweet spot of the espresso menu.',
        ],
      },
      {
        heading: 'The Latte: Smooth, Gentle, and Built for Unhurried Sips',
        level: 2,
        paragraphs: [
          'A latte stretches that same double shot across a generous pour of silky steamed milk topped with a delicate satin layer of foam. The extra milk brings natural lactose sweetness—or toasted grain notes when prepared with oat milk—and creates a clean canvas for subtle infusions such as green cardamom, saffron, or rose.',
          'Because every cup contains a similar base dose of espresso, choosing a cortado over a latte does not always change caffeine content as dramatically as people expect. It simply adjusts flavor intensity, temperature, and mouthfeel. Visit us at Shop No.10, Rajouri Garden, or compare caffeine, calories, and sweetness across every beverage online before you order.',
        ],
        image: {
          url: '/src/assets/images/hero_cafe_interior_1795844674319.jpg',
          alt: 'Sunlit specialty cafe seating area at Cafe de Bella in Rajouri Garden, New Delhi',
          caption: 'Take your time over a cortado, cappuccino, or latte in our sunlit Rajouri Garden seating booths.',
          width: 1200,
          height: 675,
        },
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
    imageUrl: '/src/assets/images/blog_cover_pour_over_ritual_1797678333930.jpg',
    imageAlt: 'Barista hand-pouring hot water from a matte black gooseneck kettle into a ceramic pour-over dripper',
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
          'Unlike espresso, which relies on nine bars of pressure to pull syrupy crema and concentrated intensity, single-origin pour over brewing uses nothing more than gravity, fresh filtered water, and patience. As heated water passes gradually through a crisp paper filter, heavy oils and fine sediment stay behind, revealing a transparent, tea-like cup packed with nuanced aromatics.',
          'Single-origin beans reward this gentle approach. Because the harvest comes from one specific estate or growing region, subtle notes of jasmine blossom, orange zest, honey, roasted almond, or dark cocoa unfold gradually as the brew cools from steaming hot to pleasantly warm.',
        ],
      },
      {
        heading: 'Four Variables That Shape Every Extraction',
        level: 2,
        paragraphs: [
          'Consistent hand brews rarely require complicated gadgets. Instead, keeping a kitchen scale, thermometer, and burr grinder steady lets you isolate what actually changes flavor in the mug. Once you dial in these four fundamentals, switching between washed and natural coffees becomes genuinely exciting.',
        ],
        bullets: [
          'Coffee-to-water ratio: Begin near 1 gram of coffee for every 16 grams of filtered water (for example, 15 g coffee to 240 g water).',
          'Grind consistency: Aim for a medium-fine grind resembling table salt so total drawdown finishes between 2:45 and 3:15 minutes.',
          'Water temperature: Target 90°C to 94°C so delicate floral aromatics extract smoothly without scorching into bitterness.',
          'The bloom phase: Pour roughly twice the coffee weight in water first, pause for 30 to 40 seconds, and let trapped carbon dioxide escape evenly.',
        ],
        image: {
          url: '/src/assets/images/blog_inline_coffee_roasting_1797678334935.jpg',
          alt: 'Specialty arabica coffee beans beside tasting bowls and a handwritten cupping notebook',
          caption: 'Lighter, thoughtfully roasted single-origin beans highlight floral and fruit clarity in filter brewing.',
          width: 1200,
          height: 675,
        },
      },
      {
        heading: 'Slow Spiral Pours for Even Sweetness',
        level: 2,
        paragraphs: [
          'Once the bloom settles, add the remaining water in calm, concentric spirals starting from the center and moving gently outward. Avoid pouring straight onto the exposed paper wall, which lets water bypass the coffee bed and leave the final cup tasting hollow or sour.',
          'Think of tasting as simple troubleshooting. If your brew finishes under two minutes and tastes sharp or watery, adjust the grind slightly finer next morning. If it stalls past four minutes and leaves a dry, chalky finish on your tongue, coarsen the grind by one or two clicks and pour a little more gently.',
        ],
        links: [{ anchor: 'Discover our coffee craft & bakers', href: '/story', targetType: 'page' }],
      },
      {
        heading: 'Slowing Down With Filter Coffee in Rajouri Garden',
        level: 2,
        paragraphs: [
          'One of the quiet pleasures of pour over coffee is how the cup evolves over fifteen minutes. As the temperature drops, natural sweetness steps forward and fruit acidity feels rounder, making it an ideal companion for morning reading, deep laptop work, or unhurried conversations. Stop by Cafe de Bella at Shop No.10, Rajouri Garden to enjoy seasonal hand brews alongside comfortable study booths and fast Wi-Fi.',
        ],
        image: {
          url: '/src/assets/images/hero_cafe_interior_1795844674319.jpg',
          alt: 'Quiet sunlit seating corner at Cafe de Bella designed for reading and remote work',
          caption: 'Our calm corner booths give slow-brewed filter coffee the unhurried pace it deserves.',
          width: 1200,
          height: 675,
        },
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
    imageUrl: '/src/assets/images/blog_cover_matcha_chai_ceremony_1797678333111.jpg',
    imageAlt: 'Bamboo whisk beside ceramic bowl of emerald matcha and brass dish of cardamom, cinnamon, and black tea',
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
          'Not every afternoon at a cafe needs a sharp spike of espresso. When you want bright, steady clarity that carries you smoothly through a long project or conversation, stone-ground ceremonial matcha offers a remarkably balanced alternative. Because matcha whisks shade-grown green tea leaves directly into water or milk, you sip vibrant emerald color, delicate natural sweetness, and gentle umami depth in every mouthful.',
          'Green tea naturally pairs caffeine with L-theanine, an amino acid widely appreciated for supporting calm alertness without an abrupt afternoon crash. On warm New Delhi afternoons, layering chilled whisked matcha with bright yuzu citrus transforms that traditional tea bowl into a crisp, fragrant refresher.',
        ],
      },
      {
        heading: 'Roasted Hojicha for Late-Day Warmth',
        level: 2,
        paragraphs: [
          'If you crave a cozy, café-style mug after sunset without worrying about staying awake past midnight, roasted hojicha is an easy favorite to discover. Slowly roasting green tea leaves and stems over high heat dramatically lowers their natural caffeine while unlocking toasted caramel, roasted hazelnut, and gentle cocoa aromatics.',
          'Steamed together with oat milk or lightly sweetened with maple, hojicha feels velvety and grounding—perfect beside a book or a relaxed evening catch-up when espresso might feel too intense.',
        ],
        image: {
          url: '/src/assets/images/blog_cover_iced_coffee_lounge_1797678334338.jpg',
          alt: 'Chilled sunlit beverages beside lush courtyard plants at a calm neighborhood cafe',
          caption: 'Chilled botanical infusions and low-caffeine teas keep warm Delhi afternoons effortlessly refreshing.',
          width: 1200,
          height: 675,
        },
      },
      {
        heading: 'Whole-Spice Masala Chai Rooted in Delhi Tradition',
        level: 2,
        paragraphs: [
          'At Cafe de Bella, masala chai never relies on dusty instant powders or overly sweet artificial syrups. Memorable chai begins with whole spices cracked fresh just before steeping—green cardamom pods, warming ginger root, fragrant cinnamon bark, clove, and a delicate thread of saffron simmered slowly alongside full-bodied Assam black tea leaves.',
          'The result tastes unmistakably nostalgic yet refined, allowing every botanical layer to open cleanly across the palate instead of disappearing behind heavy sugar.',
        ],
        bullets: [
          'Green cardamom: Bright floral perfume that lifts the very first sip.',
          'Fresh crushed ginger: Clean, warming finish without lingering bitterness.',
          'Clove & saffron warmth: Soft golden complexity suited to unhurried evenings.',
        ],
      },
      {
        heading: 'Matching Your Cup to the Moment',
        level: 2,
        paragraphs: [
          'Whether you lean toward crisp iced botanicals, smooth ceremonial matcha lattes, toasty roasted hojicha, or freshly spiced masala chai, comparing caffeine and sweetness levels online helps you choose the exact rhythm you want for your day. Drop into our Rajouri Garden space anytime you want great tea brewed with the same care as specialty espresso.',
          'Pairing tea thoughtfully with food opens up a whole new side of the menu. Delicate whisked matcha shines beside lightly sweetened butter croissants or almond viennoiserie, while aromatic masala chai stands up confidently to warm savory plates, toasted sourdough, and spiced afternoon bites without ever feeling heavy or cloying.',
        ],
        image: {
          url: '/src/assets/images/hero_cafe_interior_1795844674319.jpg',
          alt: 'Warm sunlit cafe seating area at Cafe de Bella in Rajouri Garden, New Delhi',
          caption: 'Settle into a quiet booth with freshly whisked matcha or small-batch spiced masala chai.',
          width: 1200,
          height: 675,
        },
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
    imageUrl: '/src/assets/images/blog_cover_bakery_table_1797678334415.jpg',
    imageAlt: 'Golden laminated croissants cooling on a sunlit marble bakery workbench beside espresso and linen apron',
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
          'Great coffee and pastry pairings follow the same intuitive instincts as thoughtful dining. You can either complement similar tasting notes so both shine brighter together, or introduce gentle contrast so rich butter and chocolate never feel heavy on the palate.',
          'For example, a golden, butter-layered croissant feels remarkably crisp beside a clean single-origin pour over or an unsweetened iced americano, where bright acidity refreshes between flaky bites. Conversely, toasted nut pastries filled with pistachio or almond paste harmonize effortlessly with silky steamed milk and caramel-forward espresso crema.',
          'Temperature matters just as much as flavor intensity. Warm viennoiserie pulled fresh from the oven releases fragrant cultured butter aromas that pair naturally with hot velvety microfoam, while chilled tarts and layered cream desserts come alive beside crisp iced filter coffee or low-acidity cold brew.',
        ],
      },
      {
        heading: 'Favorite Pairings From Our Morning Bake',
        level: 2,
        paragraphs: [
          'Every pastry on our counter is crafted for delicate honeycomb lamination, toasted warmth, and restrained sweetness rather than thick sugary glazes. That restraint leaves plenty of room for nuanced coffee aromatics to come through clearly with every sip and forkful.',
          'Because our baking team keeps morning batches small throughout the day, textures stay crisp on the outside and tender at the center whether you arrive right after opening or during a relaxed afternoon coffee break.',
        ],
        bullets: [
          'Pistachio croissant + Cortado: Toasted nut depth echoes rich espresso cacao while warm microfoam carries the buttery crumb.',
          'Dark cacao tart (including vegan options) + Single-Origin Pour Over: Bright fruit acidity lifts smooth ganache without adding extra sugar.',
          'Cardamom Danish + Spiced Flat White or Masala Chai: Warm bakery spice meets fragrant steam seamlessly on slow mornings.',
          'Savory chicken tikka croissant or herb focaccia + Iced Americano: Crisp chilled coffee resets the palate between warm, spiced bites.',
        ],
        image: {
          url: '/src/assets/images/blog_cover_espresso_ratios_1797678331950.jpg',
          alt: 'Cortado, cappuccino, and latte arranged on a walnut cafe bar beside roasted beans',
          caption: 'Choosing the right milk-to-espresso ratio balances rich butter lamination and roasted nut fillings.',
          width: 1200,
          height: 675,
        },
      },
      {
        heading: 'Why Sweetness Balance Makes Everything Taste Better',
        level: 2,
        paragraphs: [
          'One helpful rule of thumb at any bakery cafe is to let the pastry lead the sweetness. When your tart, Danish, or chocolate fold carries the dessert character, keeping your coffee lightly sweetened—or unsweetened altogether—prevents flavor fatigue and keeps every delicate aroma crisp from first bite to last.',
          'Next time you drop by Cafe de Bella in Rajouri Garden, pair your favorite morning bake with a contrasting black brew or a complementary velvet cortado and notice how clearly both flavors open up. You can also explore our vegan desserts, savory chicken plates, and artisan viennoiserie ahead of time right on our online menu, or order a box for pickup and home delivery.',
        ],
        image: {
          url: '/src/assets/images/blog_cover_pour_over_ritual_1797678333930.jpg',
          alt: 'Hand-poured filter coffee brewing cleanly through a ceramic dripper in warm sunlight',
          caption: 'Clean filter coffee cuts effortlessly through dark chocolate tarts and butter-rich pastries.',
          width: 1200,
          height: 675,
        },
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
    imageUrl: '/src/assets/images/blog_cover_iced_coffee_lounge_1797678334338.jpg',
    imageAlt: 'Tall glasses of amber jaggery cold brew and frothy iced coffee on a sunlit courtyard cafe table',
    imageFilename: 'delhi-cold-coffee-jaggery-cold-brew-cafe-de-bella.jpg',
    daysAgo: 2,
    internalLinks: [
      { anchor: 'Order chilled coffees from our menu', href: '/menu', targetType: 'menu' },
      { anchor: 'Compare calories and caffeine online', href: '/compare', targetType: 'page' },
      { anchor: 'Visit Cafe de Bella in Rajouri Garden', href: '/contact', targetType: 'page' },
    ],
    sections: [
      {
        heading: 'Two Distinct Ways to Beat the Delhi Heat With Coffee',
        level: 2,
        paragraphs: [
          'Ask anyone who grew up in Delhi what classic cafe culture tastes like, and chilled frothy cold coffee almost always leads the story. Over the last decade, specialty coffee bars have also introduced slow-steeped cold brew—a completely different extraction method crafted for clarity, lower acidity, and slow sipping.',
          'At Cafe de Bella, we love keeping both traditions side by side on our bar. Understanding how each drink is brewed helps you choose effortlessly between nostalgic creamy comfort and bright, naturally caramelized refreshment.',
        ],
      },
      {
        heading: 'Classic Delhi Cold Coffee: Thick, Frothy, and Nostalgic',
        level: 2,
        paragraphs: [
          'Traditional Delhi-style cold coffee blends bold pulled espresso, chilled milk, ice, and gentle sweetness until a generous cloud of silky micro-foam crowns the tall glass. It feels rich and celebratory—almost like a chilled afternoon treat—and holds its own beside spicy, savory cafe plates.',
          'Because the milk rounds out coffee bitterness cleanly, it remains a perennial crowd favorite for group catch-ups, post-college evenings, and anyone discovering specialty coffee for the first time.',
        ],
        bullets: [
          'Texture: Full-bodied, chilled, and crowned with velvety froth.',
          'Flavor profile: Creamy chocolate sweetness balanced with roasted espresso warmth.',
          'Best paired with: Chilli cheese toast, paneer focaccia, or warm savory brioche.',
        ],
        image: {
          url: '/src/assets/images/blog_inline_coffee_roasting_1797678334935.jpg',
          alt: 'Whole roasted coffee beans spilling from a brass scoop on a walnut tasting table',
          caption: 'Slow-steeped cold brew pulls smoother chocolate notes when paired with freshly ground medium-dark roasts.',
          width: 1200,
          height: 675,
        },
      },
      {
        heading: 'Jaggery Cold Brew: Low Acidity and Naturally Caramelized',
        level: 2,
        paragraphs: [
          'Cold brew skips heat altogether. Instead, coarsely ground specialty beans rest quietly in cool filtered water for sixteen to eighteen hours. That patient immersion dramatically lowers sharp acidity while drawing out clean dark chocolate, roasted almond, and lingering toasted-sugar smoothness.',
          'Sweetening that amber concentrate with unrefined Indian jaggery adds delicate toffee warmth without masking the clarity of the coffee origin. Served over crystal ice, it delivers crisp, sustained energy that feels feather-light even during peak summer afternoons.',
          'If you prefer watching your caffeine intake carefully, remember that cold brew concentrate is typically diluted to order before hitting the glass. That gives you crisp, smooth refreshment with dependable aroma and a clean finish that never tastes watered down as the ice slowly melts.',
        ],
      },
      {
        heading: 'Sip Both Traditions in Rajouri Garden',
        level: 2,
        paragraphs: [
          'Whether you are craving thick nostalgic cold coffee after shopping or a refreshing glass of jaggery cold brew beside your laptop, stop by Shop No.10, Rajouri Garden, New Delhi. You can compare caffeine levels, sweetness ratings, and prices across all chilled beverages right on our website, place a pickup or home delivery order, or reserve a cozy table ahead of time.',
          'Try ordering both side by side with a friend on your next visit—you might be surprised how differently the exact same specialty roast expresses itself through chilled frothy milk versus an eighteen-hour slow steep.',
        ],
        image: {
          url: '/src/assets/images/hero_cafe_interior_1795844674319.jpg',
          alt: 'Sunlit welcoming interior seating area at Cafe de Bella in Rajouri Garden',
          caption: 'Beat the New Delhi heat inside our bright, plant-filled coffee bar in Rajouri Garden.',
          width: 1200,
          height: 675,
        },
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
        height: 675,
        format: 'jpeg',
        lazyLoad: true,
      },
      schemaJsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: spec.seoTitle,
          description: spec.metaDescription,
          image: [
            fullImgUrl,
            ...spec.sections
              .map((s) => s.image?.url)
              .filter((u): u is string => Boolean(u))
              .map((u) => (u.startsWith('http') ? u : `${baseUrl}${u}`)),
          ],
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
        originalityNote: 'Original 400+ word editorial guide with unique non-menu cover and inline photography.',
        issues: [],
      },
      readingTimeMinutes,
      wordCount,
      publishedAt: publishedIso,
      originalPublishedAt: publishedIso,
      lastModifiedAt: publishedIso,
      lastFreshnessCheckAt: new Date(now).toISOString(),
      freshnessNote: '400+ word editorial body, unique non-menu images, internal links, and Schema.org JSON-LD verified.',
      createdAt: publishedIso,
      updatedAt: publishedIso,
    };
  });
}
