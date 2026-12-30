import type { Timestamp } from 'firebase/firestore';

export type ThemeMode = 'light' | 'dark';
export type CurrencyCode = 'MMK' | 'USD' | 'THB';
export type OrderStatus = 'pending' | 'preparing' | 'ready' | 'served' | 'paid' | 'cancelled';
export type ServiceType = 'call_staff' | 'request_bill' | 'water_tissue' | 'clean_table' | 'custom';
export type ServiceRequestStatus = 'pending' | 'acknowledged' | 'completed';

// Verbatim Blueprint Validation Constants (synchronized with firebase-blueprint.json & firestore.rules)
export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  TABLE_CODE_MAX: 24,
  TABLE_CODE_PATTERN: /^[a-zA-Z0-9_-]+$/,
  ORDER_NUMBER_MAX: 16,
  ORDER_NUMBER_PATTERN: /^[A-Z0-9-]+$/,
  DISPLAY_NAME_MAX: 80,
  EMAIL_MAX: 160,
  SHOP_NAME_MAX: 80,
  TAGLINE_MAX: 160,
  CUISINE_MAX: 50,
  CITY_MAX: 60,
  IMAGE_URL_MAX: 300,
  ITEM_NAME_MAX: 80,
  ITEM_DESC_MAX: 240,
  CATEGORY_MAX: 40,
  PRICE_MAX: 10000000,
  SORT_ORDER_MAX: 1000,
  TABLE_LABEL_MAX: 40,
  TABLE_ZONE_MAX: 40,
  TABLE_SEATS_MIN: 1,
  TABLE_SEATS_MAX: 30,
  GUEST_LABEL_MAX: 40,
  ORDER_NOTE_MAX: 240,
  ITEM_NOTE_MAX: 120,
  ORDER_ITEMS_MAX: 30,
  ITEM_QTY_MAX: 50,
  TOTAL_AMOUNT_MAX: 50000000,
  SERVICE_NOTE_MAX: 120,
  GALLERY_LABEL_MAX: 80,
  GALLERY_DATA_URL_MAX: 250000,
  GALLERY_DIMENSION_MAX: 2048,
  ORDER_LINK_LABEL_MAX: 60,
  DELIVERY_PHONE_MAX: 30,
  DELIVERY_NOTE_MAX: 130,
  SHOP_PHONE_MAX: 30,
  RIDER_NAME_MAX: 60,
  RIDER_PHONE_MAX: 30,
  EXPENSE_TITLE_MAX: 80,
  EXPENSE_NOTE_MAX: 240,
  EXPENSE_DATE_PATTERN: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
} as const;

export const GALLERY_REF_PREFIX = 'gallery://';

export interface OwnerProfile {
  uid: string;
  displayName: string;
  email: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  lastActiveAt?: Timestamp | null;
}

export type MenuDesignId =
  | 'classic'
  | 'editorial'
  | 'grid'
  | 'minimal'
  | 'spotlight'
  | 'express'
  | 'gallery'
  | 'notebook'
  | 'split'
  | 'zen'
  | 'polaroid'
  | 'ribbon'
  | 'tasting'
  | 'mosaic'
  | 'slate'
  | 'lookbook'
  | 'nordic'
  | 'pop'
  | 'sakura'
  | 'saffron'
  | 'lavender'
  | 'citrus'
  | 'obsidian'
  | 'espresso'
  | 'monochrome'
  | 'jade'
  | 'indigo'
  | 'sand'
  | 'olive'
  | 'vermilion'
  | 'copper'
  | 'harbor'
  | 'pistachio'
  | 'amber'
  | 'berry'
  | 'cocoa'
  | 'mint'
  | 'bronze'
  | 'terracotta'
  | 'cobalt'
  | 'atelier'
  | 'kyoto'
  | 'riviera'
  | 'nocturne'
  | 'palazzo'
  | 'aurora'
  | 'deco'
  | 'rosewood'
  | 'sumi'
  | 'solstice'
  | 'cinema'
  | 'chalet'
  | 'opera'
  | 'delft'
  | 'emerald'
  | 'sienna'
  | 'blueprint'
  | 'platter'
  | 'rail'
  | 'folio'
  | 'receipt'
  | 'showcase'
  | 'timeline'
  | 'stack'
  | 'palm'
  | 'fold'
  | 'arch'
  | 'film'
  | 'linen'
  | 'prism'
  | 'pane'
  | 'stamp'
  | 'steps'
  | 'halo'
  | 'pleat'
  | 'eclipse'
  | 'reeldeck'
  | 'broadsheet'
  | 'collage'
  | 'flipindex'
  | 'matchbook'
  | 'chalkboard'
  | 'carousel'
  | 'dimsum'
  | 'bentostory'
  | 'swatchbook'
  | 'diptych'
  | 'pebble'
  | 'coupon'
  | 'plaza'
  | 'scallop'
  | 'chamfer'
  | 'storystack'
  | 'splitbook'
  | 'radialdial'
  | 'ledgerbar'
  | 'zinewall'
  | 'dishfeed'
  | 'cinestrip'
  | 'colorblock'
  | 'dockcard'
  | 'centerfold'
  | 'exhibit'
  | 'counter'
  | 'kiosk'
  | 'matboard'
  | 'cloudcafe'
  | 'scrapbook'
  | 'tagbook'
  | 'picnic'
  | 'lacquer'
  | 'tapestry'
  | 'lotus'
  | 'sandstone'
  | 'veranda'
  | 'monsoon'
  | 'bazaar'
  | 'celadon'
  | 'bamboo'
  | 'origami'
  | 'marine'
  | 'orchid'
  | 'graphite'
  | 'pomelo'
  | 'photowall'
  | 'coverflow'
  | 'storyrings'
  | 'photoslices'
  | 'dishpager'
  | 'swipestrip';

export type MenuDesignTier = 'default' | 'pro' | 'lifetime';

export interface MenuDesignMeta {
  id: MenuDesignId;
  name: string;
  subtitle: string;
  tier: MenuDesignTier;
}

export const MENU_DESIGNS: MenuDesignMeta[] = [
  {
    id: 'classic',
    name: 'Classic',
    subtitle: 'Rounded bistro cards & rows',
    tier: 'default',
  },
  {
    id: 'editorial',
    name: 'Editorial',
    subtitle: 'Magazine hero & large photos',
    tier: 'default',
  },
  {
    id: 'grid',
    name: 'Photo Grid',
    subtitle: '2-column quick-add showcase',
    tier: 'pro',
  },
  {
    id: 'minimal',
    name: 'Clean List',
    subtitle: 'Paper-menu hairline rows',
    tier: 'pro',
  },
  {
    id: 'spotlight',
    name: 'Spotlight',
    subtitle: 'Featured hero card & 2-col bento',
    tier: 'pro',
  },
  {
    id: 'express',
    name: 'Quick Order',
    subtitle: 'Compact rows for fast ordering',
    tier: 'pro',
  },
  {
    id: 'gallery',
    name: 'Showcase',
    subtitle: 'Swipeable portrait photo shelf',
    tier: 'pro',
  },
  {
    id: 'notebook',
    name: 'Cafe Menu',
    subtitle: 'Warm ledger with dotted prices',
    tier: 'pro',
  },
  {
    id: 'split',
    name: 'Side by Side',
    subtitle: 'Alternating editorial photo rows',
    tier: 'pro',
  },
  {
    id: 'zen',
    name: 'Poster Menu',
    subtitle: 'Full-photo cards with overlays',
    tier: 'pro',
  },
  {
    id: 'polaroid',
    name: 'Story Cards',
    subtitle: 'Framed square photo tiles & captions',
    tier: 'pro',
  },
  {
    id: 'ribbon',
    name: "Chef's Board",
    subtitle: 'Numbered signature board & rows',
    tier: 'pro',
  },
  {
    id: 'tasting',
    name: 'Tasting Menu',
    subtitle: 'Fine-dining emblem & circular photos',
    tier: 'pro',
  },
  {
    id: 'mosaic',
    name: 'Mosaic Grid',
    subtitle: 'Rhythmic wide & paired photo cards',
    tier: 'pro',
  },
  {
    id: 'slate',
    name: 'Bistro Slate',
    subtitle: 'Dark charcoal plates & amber accents',
    tier: 'pro',
  },
  {
    id: 'lookbook',
    name: 'Lookbook',
    subtitle: 'Tall portrait vertical photo grid',
    tier: 'pro',
  },
  {
    id: 'nordic',
    name: 'Nordic Blue',
    subtitle: 'Crisp navy header & cobalt pill cards',
    tier: 'pro',
  },
  {
    id: 'pop',
    name: 'Street Pop',
    subtitle: 'Bold ink frames & coral price stickers',
    tier: 'pro',
  },
  {
    id: 'sakura',
    name: 'Blush Cafe',
    subtitle: 'Soft rose bakery cards & corner prices',
    tier: 'pro',
  },
  {
    id: 'saffron',
    name: 'Spice House',
    subtitle: 'Terracotta banner & wide photo cards',
    tier: 'pro',
  },
  {
    id: 'lavender',
    name: 'Velvet Plum',
    subtitle: 'Deep plum accent & floating strip rows',
    tier: 'pro',
  },
  {
    id: 'citrus',
    name: 'Sunny Bistro',
    subtitle: 'Warm marigold hero & two-tone cards',
    tier: 'pro',
  },
  {
    id: 'obsidian',
    name: 'Midnight Teal',
    subtitle: 'Lagoon teal header & corner-curve cards',
    tier: 'lifetime',
  },
  {
    id: 'espresso',
    name: 'Roastery',
    subtitle: 'Coffee-bean theme & price-in-button rows',
    tier: 'lifetime',
  },
  {
    id: 'monochrome',
    name: 'Swiss Grid',
    subtitle: 'Pure monochrome sharp hairline grid',
    tier: 'lifetime',
  },
  {
    id: 'jade',
    name: 'Heritage Red',
    subtitle: 'Lacquer crimson & antique gold borders',
    tier: 'lifetime',
  },
  {
    id: 'indigo',
    name: 'Indigo Club',
    subtitle: 'Twilight indigo & split price-add bar',
    tier: 'lifetime',
  },
  {
    id: 'sand',
    name: 'Limestone',
    subtitle: 'Airy warm stone & wide editorial rows',
    tier: 'lifetime',
  },
  {
    id: 'olive',
    name: 'Olive Grove',
    subtitle: 'Warm olive-rail cards & clean linen rows',
    tier: 'lifetime',
  },
  {
    id: 'vermilion',
    name: 'Ramen Counter',
    subtitle: 'Vermilion seal stamp & numbered cards',
    tier: 'lifetime',
  },
  {
    id: 'copper',
    name: 'Copper Kettle',
    subtitle: 'Brushed copper arch cards & dashed tickets',
    tier: 'lifetime',
  },
  {
    id: 'harbor',
    name: 'Harbor Market',
    subtitle: 'Sea-glass coastal header & flush photo rows',
    tier: 'lifetime',
  },
  {
    id: 'pistachio',
    name: 'Gelato Bar',
    subtitle: 'Striped awning header & pistachio pill cards',
    tier: 'lifetime',
  },
  {
    id: 'amber',
    name: 'Night Izakaya',
    subtitle: 'Lantern-glow dark header & amber ticket rows',
    tier: 'lifetime',
  },
  {
    id: 'berry',
    name: 'Berry Lounge',
    subtitle: 'Velvet wine poster & capsule photo cards',
    tier: 'lifetime',
  },
  {
    id: 'cocoa',
    name: 'Clay Oven',
    subtitle: 'Stamp-border bakery header & framed cut-outs',
    tier: 'lifetime',
  },
  {
    id: 'mint',
    name: 'Tea Pavilion',
    subtitle: 'Porcelain celadon crest & serene tea cards',
    tier: 'lifetime',
  },
  {
    id: 'bronze',
    name: 'Vinyl Diner',
    subtitle: 'Checkered retro marquee & circular ring rows',
    tier: 'lifetime',
  },
  {
    id: 'terracotta',
    name: 'Desert Clay',
    subtitle: 'Arch-window hero & corner-ribbon clay rows',
    tier: 'lifetime',
  },
  {
    id: 'cobalt',
    name: 'Metro Press',
    subtitle: 'Royal cobalt broadsheet masthead & index grid',
    tier: 'lifetime',
  },
  {
    id: 'atelier',
    name: 'Atelier Noir',
    subtitle: 'Gold-foil framed tasting menu & signature stage',
    tier: 'lifetime',
  },
  {
    id: 'kyoto',
    name: 'Grand Sanctuary',
    subtitle: 'Floating resort folio & architectural bento grid',
    tier: 'lifetime',
  },
  {
    id: 'riviera',
    name: 'Riviera Club',
    subtitle: 'Amalfi coastal postcard & lemon-accent terrace',
    tier: 'lifetime',
  },
  {
    id: 'nocturne',
    name: 'Nocturne Bar',
    subtitle: 'Smoked-velvet lounge & rose-copper disc hero',
    tier: 'lifetime',
  },
  {
    id: 'palazzo',
    name: 'Palazzo Marble',
    subtitle: 'Venetian oval crest & bronze-framed brasserie',
    tier: 'lifetime',
  },
  {
    id: 'aurora',
    name: 'Glass Conservatory',
    subtitle: 'Frosted-glass Nordic pavilion & floating plaques',
    tier: 'lifetime',
  },
  {
    id: 'deco',
    name: 'Gala Deco',
    subtitle: 'Art Deco theatre marquee & brass sunburst playbill',
    tier: 'lifetime',
  },
  {
    id: 'rosewood',
    name: 'Maison Rose',
    subtitle: 'Parisian salon split cover & blush porcelain gallery',
    tier: 'lifetime',
  },
  {
    id: 'sumi',
    name: 'Sumi Ryokan',
    subtitle: 'Japanese ink-wash gallery & hanko washi scroll',
    tier: 'lifetime',
  },
  {
    id: 'solstice',
    name: 'Solstice Terrace',
    subtitle: 'Golden-hour Mediterranean dome & limestone arches',
    tier: 'lifetime',
  },
  {
    id: 'cinema',
    name: 'Kino Brasserie',
    subtitle: 'Widescreen film-frame hero & ticket-stub dining grid',
    tier: 'lifetime',
  },
  {
    id: 'chalet',
    name: 'Nordic Timber',
    subtitle: 'Alpine cedar-plank hero & hearthstone culinary shelf',
    tier: 'lifetime',
  },
  {
    id: 'opera',
    name: 'Grand Opera',
    subtitle: 'Arched velvet stage hero & champagne-gold folio cards',
    tier: 'lifetime',
  },
  {
    id: 'delft',
    name: 'Delft Salon',
    subtitle: 'Glazed cobalt-and-bone salon with medallion tasting plates',
    tier: 'lifetime',
  },
  {
    id: 'emerald',
    name: 'Emerald Orangerie',
    subtitle: 'Botanical glasshouse canopy with malachite & brass arches',
    tier: 'lifetime',
  },
  {
    id: 'sienna',
    name: 'Sienna Villa',
    subtitle: 'Tuscan travertine split-hero with burnt-sienna dining ledger',
    tier: 'lifetime',
  },
  {
    id: 'blueprint',
    name: 'Drafting Sheet',
    subtitle: 'Exposed cyanotype grid, ruler ticks & CAD schedule matrix',
    tier: 'lifetime',
  },
  {
    id: 'platter',
    name: 'Ceramic Table',
    subtitle: 'Cardless floating round plates in alternating table spread',
    tier: 'lifetime',
  },
  {
    id: 'rail',
    name: 'Index Directory',
    subtitle: 'Sticky chapter rail & wide Myanmar-friendly horizontal rows',
    tier: 'lifetime',
  },
  {
    id: 'folio',
    name: 'Poster Story',
    subtitle: 'Full-width widescreen plates & spacious caption bands',
    tier: 'lifetime',
  },
  {
    id: 'receipt',
    name: 'Order Slip',
    subtitle: 'Perforated tear-off receipt slip with Myanmar-friendly rows',
    tier: 'lifetime',
  },
  {
    id: 'showcase',
    name: 'Checkerboard',
    subtitle: 'Seamless alternating 50/50 full-bleed photo & text spreads',
    tier: 'lifetime',
  },
  {
    id: 'timeline',
    name: 'Tasting Path',
    subtitle: 'Connected vertical milestone spine with open Myanmar rows',
    tier: 'lifetime',
  },
  {
    id: 'stack',
    name: 'Offset Collage',
    subtitle: 'Sculptural curved photos overlapped by floating caption slabs',
    tier: 'lifetime',
  },
  {
    id: 'palm',
    name: 'Thumb Dock',
    subtitle: 'Mobile app-style cards with full-width bottom tap docks',
    tier: 'lifetime',
  },
  {
    id: 'fold',
    name: 'Tab Sheet',
    subtitle: 'Folder-tab sections with featured lead card & bottom tap bars',
    tier: 'lifetime',
  },
  {
    id: 'arch',
    name: 'Archway',
    subtitle: 'Sculpted Roman arch frames, airy porcelain & delicate hairline rings',
    tier: 'lifetime',
  },
  {
    id: 'film',
    name: 'Contact Sheet',
    subtitle: 'Sharp darkroom frame strips with editorial plates & fine captions',
    tier: 'lifetime',
  },
  {
    id: 'linen',
    name: 'Booklet',
    subtitle: 'Double-rule cookbook spreads with vertical spine & matted plates',
    tier: 'lifetime',
  },
  {
    id: 'prism',
    name: 'Ribbon Zine',
    subtitle: 'Angled color-band hero & softly tinted alternating ribbon rows',
    tier: 'lifetime',
  },
  {
    id: 'pane',
    name: 'Window Pane',
    subtitle: 'Greenhouse split-pane grid & sculpted leaf-curve photo frames',
    tier: 'lifetime',
  },
  {
    id: 'stamp',
    name: 'Postcard',
    subtitle: 'Airmail striped stationery & perforated postage-stamp photos',
    tier: 'lifetime',
  },
  {
    id: 'steps',
    name: 'Staircase',
    subtitle: 'Stepped offset rhythm with flat shadow blocks & big step numbers',
    tier: 'lifetime',
  },
  {
    id: 'halo',
    name: 'Halo',
    subtitle: 'Floating oval medallions inside whisper-thin concentric halo rings',
    tier: 'lifetime',
  },
  {
    id: 'pleat',
    name: 'Folded Fan',
    subtitle: 'Japanese byobu pleated panels with vertical crease & pine accents',
    tier: 'lifetime',
  },
  {
    id: 'eclipse',
    name: 'Eclipse',
    subtitle: 'Obsidian dome hero & alternating half-moon semicircle photo plates',
    tier: 'lifetime',
  },
  {
    id: 'reeldeck',
    name: 'Reel Deck',
    subtitle: 'Horizontal swipe-snap tall photo cards with overlaid captions',
    tier: 'lifetime',
  },
  {
    id: 'broadsheet',
    name: 'Type Index',
    subtitle: 'Full-width pure-type Michelin list with category photo triptych',
    tier: 'lifetime',
  },
  {
    id: 'collage',
    name: 'Editorial Spread',
    subtitle: 'Repeating 1-wide & 2-square magazine collage photo clusters',
    tier: 'lifetime',
  },
  {
    id: 'flipindex',
    name: 'Flip Index',
    subtitle: 'Compact tap-to-expand accordion ledger revealing photos inline',
    tier: 'lifetime',
  },
  {
    id: 'matchbook',
    name: 'Matchbook Deck',
    subtitle: 'Edge-to-edge full-bleed poster bands with oversized dish numbers',
    tier: 'lifetime',
  },
  {
    id: 'chalkboard',
    name: 'Tasting Board',
    subtitle: 'Two-column pinned masonry notes with varied photo aspect rhythm',
    tier: 'lifetime',
  },
  {
    id: 'carousel',
    name: 'Spotlight Stage',
    subtitle: 'Interactive large hero photo stage paired with a thumb filmstrip',
    tier: 'lifetime',
  },
  {
    id: 'dimsum',
    name: 'Stamp Sheet',
    subtitle: 'Compact circular-dish order ledger with dotted leaders & stamp boxes',
    tier: 'lifetime',
  },
  {
    id: 'bentostory',
    name: 'Bento Story',
    subtitle: 'Asymmetric photo & type bento mosaic with spacious Myanmar captions',
    tier: 'lifetime',
  },
  {
    id: 'swatchbook',
    name: 'Color Swatch',
    subtitle: 'Category color-coded cards with popular picks & spacious Myanmar type',
    tier: 'lifetime',
  },
  {
    id: 'diptych',
    name: 'Swiss Poster',
    subtitle: 'Sharp ink-framed marigold posters with hard shadows & bold price cells',
    tier: 'lifetime',
  },
  {
    id: 'pebble',
    name: 'River Pebble',
    subtitle: 'Cardless floating cobalt zigzag rows with organic pebble photo frames',
    tier: 'lifetime',
  },
  {
    id: 'coupon',
    name: 'Tear-Off Ticket',
    subtitle: 'Perforated burgundy meal stubs with punched side notches & price wing',
    tier: 'lifetime',
  },
  {
    id: 'plaza',
    name: 'Pop-Out Tray',
    subtitle: 'Floating circular dish platters raised above soft mint-fog café trays',
    tier: 'lifetime',
  },
  {
    id: 'scallop',
    name: 'Patisserie',
    subtitle: 'Striped bakery awning valance with navy & crimson bistro menu plaques',
    tier: 'lifetime',
  },
  {
    id: 'chamfer',
    name: 'Bevel Studio',
    subtitle: 'Industrial 45-degree beveled frames with titanium & signal-orange specs',
    tier: 'lifetime',
  },
  {
    id: 'storystack',
    name: 'Story Deck',
    subtitle: 'Swipeable stacked photo deck with story progress bar & quick text index',
    tier: 'lifetime',
  },
  {
    id: 'splitbook',
    name: 'Split Book',
    subtitle: 'Live master-detail photo stage paired with a pure-type Myanmar dish list',
    tier: 'lifetime',
  },
  {
    id: 'radialdial',
    name: 'Orbit Wheel',
    subtitle: 'Interactive circular dish turntable with swipe dial & satellite photo ring',
    tier: 'lifetime',
  },
  {
    id: 'ledgerbar',
    name: 'Receipt Slip',
    subtitle: 'Serrated paper order check with ink tally boxes & tap-to-peek photos',
    tier: 'lifetime',
  },
  {
    id: 'zinewall',
    name: 'Poster Zine',
    subtitle: 'Cardless indie food zine alternating wide spreads & twin portrait plates',
    tier: 'lifetime',
  },
  {
    id: 'dishfeed',
    name: 'Food Feed',
    subtitle: 'Full-width social dish posts with clean photo, caption & thumb action bar',
    tier: 'lifetime',
  },
  {
    id: 'cinestrip',
    name: 'Cinema Strip',
    subtitle: 'Ultra-wide letterbox film frames with divided price & order column',
    tier: 'lifetime',
  },
  {
    id: 'colorblock',
    name: 'Color Block',
    subtitle: 'Alternating duotone poster splits pairing full-bleed photos with pastel blocks',
    tier: 'lifetime',
  },
  {
    id: 'dockcard',
    name: 'Floating Dock',
    subtitle: 'Elevated price & order bar hovering across clean full-width photo frames',
    tier: 'lifetime',
  },
  {
    id: 'centerfold',
    name: 'Grand Menu',
    subtitle: 'Symmetrical double-ruled fine-dining sheet with pure-type centered Myanmar courses',
    tier: 'lifetime',
  },
  {
    id: 'exhibit',
    name: 'Gallery Wall',
    subtitle: 'Asymmetric museum masonry wall with unboxed placard labels & ultramarine accents',
    tier: 'lifetime',
  },
  {
    id: 'counter',
    name: 'Cafe Counter',
    subtitle: 'Swipeable top-picks strip paired with a crisp fast-order Myanmar price ledger',
    tier: 'lifetime',
  },
  {
    id: 'kiosk',
    name: 'Tile Kiosk',
    subtitle: 'Zero-gap fused hairline grid with flush photos & full-width mechanical order bars',
    tier: 'lifetime',
  },
  {
    id: 'matboard',
    name: 'Mat Board',
    subtitle: 'Wide museum-matted photobook sheets with alternating sage & sand paper margins',
    tier: 'lifetime',
  },
  {
    id: 'cloudcafe',
    name: 'Cloud Cafe',
    subtitle: 'Ultra-rounded stadium-pill food photos on dreamy oat-milk & matcha surfaces',
    tier: 'lifetime',
  },
  {
    id: 'scrapbook',
    name: 'Washi Note',
    subtitle: 'Gently tilted photo prints held with pastel washi tape on dot-grid sketchbook paper',
    tier: 'lifetime',
  },
  {
    id: 'tagbook',
    name: 'Hang Tag',
    subtitle: 'Boutique hang-tags with punched eyelet holes strung across horizontal café rails',
    tier: 'lifetime',
  },
  {
    id: 'picnic',
    name: 'Gingham Cafe',
    subtitle: 'Woven French-blue gingham table runners & stitched linen napkin dish mats',
    tier: 'lifetime',
  },
  {
    id: 'lacquer',
    name: 'Royal Lacquer',
    subtitle: 'Bagan lacquerware beveled frames, cinnabar & gold hairlines, Myanmar-friendly plates',
    tier: 'lifetime',
  },
  {
    id: 'tapestry',
    name: 'Silk Loom',
    subtitle: 'Woven jade & lotus monograph with diagonal leaf frames & uncramped Myanmar rows',
    tier: 'lifetime',
  },
  {
    id: 'lotus',
    name: 'Lotus Pond',
    subtitle: 'Mist-porcelain oval photo medallions & serene alternating Myanmar river rows',
    tier: 'lifetime',
  },
  {
    id: 'sandstone',
    name: 'Golden Courtyard',
    subtitle: 'Limestone & slate-indigo matted frames with spotlight lead & twin gallery grid',
    tier: 'lifetime',
  },
  {
    id: 'veranda',
    name: 'Teak Veranda',
    subtitle: 'Sunlit alabaster & Burmese teak split hero with arched portrait rows',
    tier: 'lifetime',
  },
  {
    id: 'monsoon',
    name: 'Monsoon Ink',
    subtitle: 'Deep storm-indigo masthead & cool rain-slate numbered index menu',
    tier: 'lifetime',
  },
  {
    id: 'bazaar',
    name: 'Night Market',
    subtitle: 'Dusk poster cover, lantern saffron accents & dotted-leader counter tickets',
    tier: 'lifetime',
  },
  {
    id: 'celadon',
    name: 'Celadon Tea',
    subtitle: 'Porcelain crest header, soft sage margins & circular tea-house plates',
    tier: 'lifetime',
  },
  {
    id: 'bamboo',
    name: 'Bamboo House',
    subtitle: 'Reed-linen woven frames, bamboo-node rules & alternating photo trays',
    tier: 'lifetime',
  },
  {
    id: 'origami',
    name: 'Origami Paper',
    subtitle: 'Folded-corner paper sheets, mulberry accents & spacious Myanmar plates',
    tier: 'lifetime',
  },
  {
    id: 'marine',
    name: 'Coastal Marine',
    subtitle: 'Harbor broadsheet rules, open salt-white ledger & buoy-coral accents',
    tier: 'lifetime',
  },
  {
    id: 'orchid',
    name: 'Orchid Salon',
    subtitle: 'Half-moon dome cover, pearl-lavender salon & sculpted dome-top plates',
    tier: 'lifetime',
  },
  {
    id: 'graphite',
    name: 'Graphite Studio',
    subtitle: 'Fused concrete hairline grid, studio-emerald accents & modular Myanmar plates',
    tier: 'lifetime',
  },
  {
    id: 'pomelo',
    name: 'Pomelo Terrace',
    subtitle: 'Morning-petal brunch cards, left-side hero window & coral bottom action docks',
    tier: 'lifetime',
  },
  {
    id: 'photowall',
    name: 'Tile Wall',
    subtitle: '3-col visual photo wall with live inline Myanmar reading drawer',
    tier: 'lifetime',
  },
  {
    id: 'coverflow',
    name: 'Cover Flow',
    subtitle: '3D-depth tilted photo stage with swipe browsing & centered Myanmar type',
    tier: 'lifetime',
  },
  {
    id: 'storyrings',
    name: 'Story Rings',
    subtitle: 'Circular story-avatar selector strip driving a spacious featured dish card',
    tier: 'lifetime',
  },
  {
    id: 'photoslices',
    name: 'Photo Slices',
    subtitle: 'Full-width photo ribbon slices that expand into spacious dish cards',
    tier: 'lifetime',
  },
  {
    id: 'dishpager',
    name: 'Dish Pager',
    subtitle: 'Horizontal Myanmar dish-name tabs driving a swipeable full-width showcase',
    tier: 'lifetime',
  },
  {
    id: 'swipestrip',
    name: 'Swipe Strip',
    subtitle: 'Smooth peek-edge horizontal dish cards with a one-tap list view switch',
    tier: 'lifetime',
  },
];

export function normalizeMenuDesignId(value: unknown): MenuDesignId {
  if (
    value === 'editorial' ||
    value === 'grid' ||
    value === 'minimal' ||
    value === 'spotlight' ||
    value === 'express' ||
    value === 'gallery' ||
    value === 'notebook' ||
    value === 'split' ||
    value === 'zen' ||
    value === 'polaroid' ||
    value === 'ribbon' ||
    value === 'tasting' ||
    value === 'mosaic' ||
    value === 'slate' ||
    value === 'lookbook' ||
    value === 'nordic' ||
    value === 'pop' ||
    value === 'sakura' ||
    value === 'saffron' ||
    value === 'lavender' ||
    value === 'citrus' ||
    value === 'obsidian' ||
    value === 'espresso' ||
    value === 'monochrome' ||
    value === 'jade' ||
    value === 'indigo' ||
    value === 'sand' ||
    value === 'olive' ||
    value === 'vermilion' ||
    value === 'copper' ||
    value === 'harbor' ||
    value === 'pistachio' ||
    value === 'amber' ||
    value === 'berry' ||
    value === 'cocoa' ||
    value === 'mint' ||
    value === 'bronze' ||
    value === 'terracotta' ||
    value === 'cobalt' ||
    value === 'atelier' ||
    value === 'kyoto' ||
    value === 'riviera' ||
    value === 'nocturne' ||
    value === 'palazzo' ||
    value === 'aurora' ||
    value === 'deco' ||
    value === 'rosewood' ||
    value === 'sumi' ||
    value === 'solstice' ||
    value === 'cinema' ||
    value === 'chalet' ||
    value === 'opera' ||
    value === 'delft' ||
    value === 'emerald' ||
    value === 'sienna' ||
    value === 'blueprint' ||
    value === 'platter' ||
    value === 'rail' ||
    value === 'folio' ||
    value === 'receipt' ||
    value === 'showcase' ||
    value === 'timeline' ||
    value === 'stack' ||
    value === 'palm' ||
    value === 'fold' ||
    value === 'arch' ||
    value === 'film' ||
    value === 'linen' ||
    value === 'prism' ||
    value === 'pane' ||
    value === 'stamp' ||
    value === 'steps' ||
    value === 'halo' ||
    value === 'pleat' ||
    value === 'eclipse' ||
    value === 'reeldeck' ||
    value === 'broadsheet' ||
    value === 'collage' ||
    value === 'flipindex' ||
    value === 'matchbook' ||
    value === 'chalkboard' ||
    value === 'carousel' ||
    value === 'dimsum' ||
    value === 'bentostory' ||
    value === 'swatchbook' ||
    value === 'diptych' ||
    value === 'pebble' ||
    value === 'coupon' ||
    value === 'plaza' ||
    value === 'scallop' ||
    value === 'chamfer' ||
    value === 'storystack' ||
    value === 'splitbook' ||
    value === 'radialdial' ||
    value === 'ledgerbar' ||
    value === 'zinewall' ||
    value === 'dishfeed' ||
    value === 'cinestrip' ||
    value === 'colorblock' ||
    value === 'dockcard' ||
    value === 'centerfold' ||
    value === 'exhibit' ||
    value === 'counter' ||
    value === 'kiosk' ||
    value === 'matboard' ||
    value === 'cloudcafe' ||
    value === 'scrapbook' ||
    value === 'tagbook' ||
    value === 'picnic' ||
    value === 'lacquer' ||
    value === 'tapestry' ||
    value === 'lotus' ||
    value === 'sandstone' ||
    value === 'veranda' ||
    value === 'monsoon' ||
    value === 'bazaar' ||
    value === 'celadon' ||
    value === 'bamboo' ||
    value === 'origami' ||
    value === 'marine' ||
    value === 'orchid' ||
    value === 'graphite' ||
    value === 'pomelo' ||
    value === 'photowall' ||
    value === 'coverflow' ||
    value === 'storyrings' ||
    value === 'photoslices' ||
    value === 'dishpager' ||
    value === 'swipestrip'
  ) {
    return value;
  }
  return 'classic';
}

export function getMenuDesignTier(designId: MenuDesignId): MenuDesignTier {
  return MENU_DESIGNS.find((d) => d.id === designId)?.tier ?? 'default';
}

export function isFreeMenuDesign(designId: MenuDesignId): boolean {
  return getMenuDesignTier(designId) === 'default';
}

export function isLifetimeMenuDesign(designId: MenuDesignId): boolean {
  return getMenuDesignTier(designId) === 'lifetime';
}

export function canUseMenuDesign(
  designId: MenuDesignId,
  isProPlan: boolean,
  isLifetimePro: boolean
): boolean {
  const tier = getMenuDesignTier(designId);
  if (tier === 'default') return true;
  if (tier === 'pro') return isProPlan || isLifetimePro;
  return isLifetimePro;
}

export type MenuDefaultTheme = 'light' | 'dark';

export function normalizeMenuDefaultTheme(value: unknown): MenuDefaultTheme {
  return value === 'dark' ? 'dark' : 'light';
}

export interface Restaurant {
  id: string;
  ownerId: string;
  name: string;
  tagline: string;
  cuisine: string;
  city: string;
  phone?: string;
  currency: CurrencyCode;
  coverImage: string;
  isActive: boolean;
  qrOrderingEnabled?: boolean;
  linkOrderingEnabled?: boolean;
  menuDesign?: MenuDesignId;
  menuDefaultTheme?: MenuDefaultTheme;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export function isQrOrderingEnabled(
  shop: Pick<Restaurant, 'isActive' | 'qrOrderingEnabled'>
): boolean {
  return Boolean(shop.isActive) && shop.qrOrderingEnabled !== false;
}

export function isLinkOrderingEnabled(
  shop: Pick<Restaurant, 'isActive' | 'linkOrderingEnabled'>
): boolean {
  return Boolean(shop.isActive) && shop.linkOrderingEnabled !== false;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  ownerId: string;
  name: string;
  nameEn: string;
  description: string;
  category: string;
  price: number;
  promoPrice?: number | null;
  imageUrl: string;
  isAvailable: boolean;
  isPopular: boolean;
  sortOrder: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface DiningTable {
  id: string;
  restaurantId: string;
  ownerId: string;
  code: string;
  label: string;
  seats: number;
  zone: string;
  isActive: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type PreviewCardLang = 'my' | 'en' | 'th';

export function normalizePreviewCardLang(value?: string | null): PreviewCardLang {
  const clean = (value ?? '').trim().toLowerCase();
  if (clean === 'my' || clean === 'mm') return 'my';
  if (clean === 'th') return 'th';
  return 'en';
}

export interface OrderLink {
  id: string;
  restaurantId: string;
  ownerId: string;
  code: string;
  label: string;
  isActive: boolean;
  /** Unix epoch ms when this link expires. 0 means never expires. */
  expiresAtMs: number;
  /** Optional social preview card language (loaded from companion system doc sys-pl-{id}). */
  previewLang?: PreviewCardLang;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface DeliveryOrderDetails {
  phone: string;
  address: string;
  lat: number | null;
  lng: number | null;
  mapsUrl: string;
  note: string;
}

export const DELIVERY_NOTE_PREFIX = 'DLV|';

const MAPS_URL_REGEX =
  /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|(?:www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)[^\s|]*/i;

const INLINE_COORDS_REGEX =
  /(?:[?&](?:q|ll|destination|query)=|@)(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/i;

const PURE_COORDS_REGEX =
  /^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/;

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  return /^https?:\/\/\S+$/i.test(trimmed);
}

export function extractLocationFromAddress(raw: string): {
  addressText: string;
  mapsUrl: string;
  coords: { lat: number; lng: number } | null;
} {
  const normalized = raw.replace(/[\r\n|]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return { addressText: '', mapsUrl: '', coords: null };
  }

  // Case 1: Pure "lat, lng"
  const pureMatch = normalized.match(PURE_COORDS_REGEX);
  if (pureMatch) {
    const lat = Number(pureMatch[1]);
    const lng = Number(pureMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return {
        addressText: '',
        mapsUrl: `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`,
        coords: { lat, lng },
      };
    }
  }

  // Case 2: Contains a Google Maps URL (possibly mixed with plain text address)
  const urlMatch = normalized.match(MAPS_URL_REGEX);
  if (urlMatch) {
    const rawUrl = urlMatch[0].replace(/[),.;]+$/, '');
    const remainingText = normalized
      .replace(urlMatch[0], ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[,.\-–—\s]+|[,.\-–—\s]+$/g, '')
      .trim();
    const coordsMatch = rawUrl.match(INLINE_COORDS_REGEX);
    if (coordsMatch) {
      const lat = Number(coordsMatch[1]);
      const lng = Number(coordsMatch[2]);
      if (isValidLatLng(lat, lng)) {
        return {
          addressText: remainingText,
          mapsUrl: `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`,
          coords: { lat, lng },
        };
      }
    }
    return {
      addressText: remainingText,
      mapsUrl: isSafeHttpUrl(rawUrl) ? rawUrl : '',
      coords: null,
    };
  }

  // Case 3: Plain text address (check if user typed coords anywhere inside it)
  const fallbackCoordsMatch = normalized.match(/(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/);
  if (fallbackCoordsMatch) {
    const lat = Number(fallbackCoordsMatch[1]);
    const lng = Number(fallbackCoordsMatch[2]);
    if (isValidLatLng(lat, lng)) {
      const remainingText = normalized
        .replace(fallbackCoordsMatch[0], ' ')
        .replace(/\s+/g, ' ')
        .replace(/^[,.\-–—\s]+|[,.\-–—\s]+$/g, '')
        .trim();
      return {
        addressText: remainingText,
        mapsUrl: `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`,
        coords: { lat, lng },
      };
    }
  }

  return {
    addressText: normalized,
    mapsUrl: '',
    coords: null,
  };
}

export function encodeDeliveryNote(input: {
  phone: string;
  address?: string;
  lat?: number | null;
  lng?: number | null;
  note: string;
}): string {
  const cleanPhone = input.phone
    .replace(/[\r\n|]+/g, ' ')
    .trim()
    .slice(0, BLUEPRINT_LIMITS.DELIVERY_PHONE_MAX);
  const extracted = extractLocationFromAddress(input.address ?? '');
  const lat =
    typeof input.lat === 'number' && Number.isFinite(input.lat)
      ? input.lat
      : extracted.coords?.lat ?? null;
  const lng =
    typeof input.lng === 'number' && Number.isFinite(input.lng)
      ? input.lng
      : extracted.coords?.lng ?? null;

  const parts: string[] = [`${DELIVERY_NOTE_PREFIX}P:${cleanPhone}`];
  const usedLength = () => parts.join('|').length;
  const maxLen = BLUEPRINT_LIMITS.ORDER_NOTE_MAX;

  if (lat !== null && lng !== null) {
    parts.push(`GPS:${lat.toFixed(5)},${lng.toFixed(5)}`);
  } else if (extracted.mapsUrl) {
    const mapToken = `MAP:${extracted.mapsUrl}`;
    if (usedLength() + 1 + mapToken.length <= maxLen) {
      parts.push(mapToken);
    } else {
      // Fallback: store truncated URL if abnormally long
      const avail = Math.max(0, maxLen - usedLength() - 5);
      if (avail > 10) {
        parts.push(`MAP:${extracted.mapsUrl.slice(0, avail)}`);
      }
    }
  }

  const cleanNote = input.note.replace(/[\r\n|]+/g, ' ').replace(/\s+/g, ' ').trim();
  const cleanAddress = extracted.addressText;

  // Allocate remaining character budget cleanly between Address and Delivery Note
  if (cleanAddress && cleanNote) {
    const budget = Math.max(0, maxLen - usedLength() - 6); // 2 delimiters + "A:" + "N:"
    if (budget > 0) {
      const noteBudget = Math.min(cleanNote.length, Math.max(24, Math.floor(budget * 0.4)));
      const addrBudget = Math.max(0, budget - noteBudget);
      const finalAddr = cleanAddress.slice(0, addrBudget);
      const extraNoteBudget = Math.max(0, budget - finalAddr.length);
      const finalNote = cleanNote.slice(0, extraNoteBudget);
      if (finalAddr) parts.push(`A:${finalAddr}`);
      if (finalNote) parts.push(`N:${finalNote}`);
    }
  } else if (cleanAddress) {
    const addrBudget = Math.max(0, maxLen - usedLength() - 3);
    if (addrBudget > 0) {
      parts.push(`A:${cleanAddress.slice(0, addrBudget)}`);
    }
  } else if (cleanNote) {
    const noteBudget = Math.max(0, maxLen - usedLength() - 3);
    if (noteBudget > 0) {
      parts.push(`N:${cleanNote.slice(0, noteBudget)}`);
    }
  }

  return parts.join('|').slice(0, maxLen);
}

export function parseDeliveryNote(rawNote: string | null | undefined): DeliveryOrderDetails | null {
  if (!rawNote || !rawNote.startsWith(DELIVERY_NOTE_PREFIX)) {
    return null;
  }
  const parts = rawNote.slice(DELIVERY_NOTE_PREFIX.length).split('|');
  let phone = '';
  let address = '';
  let mapsUrl = '';
  let lat: number | null = null;
  let lng: number | null = null;
  const noteParts: string[] = [];

  for (const part of parts) {
    if (part.startsWith('P:')) {
      phone = part.slice(2).trim();
    } else if (part.startsWith('GPS:')) {
      const coords = part.slice(4).trim().split(',');
      if (coords.length === 2) {
        const pLat = Number(coords[0]);
        const pLng = Number(coords[1]);
        if (isValidLatLng(pLat, pLng)) {
          lat = pLat;
          lng = pLng;
        }
      }
    } else if (part.startsWith('MAP:')) {
      const candidate = part.slice(4).trim();
      if (isSafeHttpUrl(candidate)) {
        mapsUrl = candidate;
      }
    } else if (part.startsWith('A:')) {
      address = part.slice(2).trim();
    } else if (part.startsWith('N:')) {
      const n = part.slice(2).trim();
      if (n) noteParts.push(n);
    } else if (part.trim()) {
      // Backward compatibility for older orders without A:/N: prefixes
      noteParts.push(part.trim());
    }
  }

  if (!phone && !address && !mapsUrl && lat === null && lng === null) return null;
  if (!mapsUrl && lat !== null && lng !== null) {
    mapsUrl = `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
  }
  return {
    phone,
    address,
    lat,
    lng,
    mapsUrl,
    note: noteParts.join(' · '),
  };
}

export function parseGpsInput(raw: string): { lat: number; lng: number } | null {
  return extractLocationFromAddress(raw).coords;
}

export function isOrderLinkExpired(link: Pick<OrderLink, 'expiresAtMs'>, nowMs: number = Date.now()): boolean {
  return link.expiresAtMs > 0 && link.expiresAtMs <= nowMs;
}

export interface OrderItem {
  itemId: string;
  name: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  note: string;
}

export interface Order {
  id: string;
  restaurantId: string;
  orderNumber: string;
  tableCode: string;
  guestLabel: string;
  note: string;
  items: OrderItem[];
  totalAmount: number;
  currency: CurrencyCode;
  status: OrderStatus;
  riderName?: string;
  riderPhone?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface DeliveryRider {
  id: string;
  restaurantId: string;
  ownerId: string;
  name: string;
  phone: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export type ExpenseCategory =
  | 'ingredients'
  | 'packaging'
  | 'delivery'
  | 'utilities'
  | 'rent'
  | 'salary'
  | 'marketing'
  | 'other';

export const EXPENSE_CATEGORIES: Array<{
  id: ExpenseCategory;
  label: string;
}> = [
  { id: 'ingredients', label: 'Ingredients' },
  { id: 'packaging', label: 'Packaging' },
  { id: 'delivery', label: 'Delivery' },
  { id: 'utilities', label: 'Utilities' },
  { id: 'rent', label: 'Rent' },
  { id: 'salary', label: 'Salary' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'other', label: 'Other' },
];

export function getExpenseCategoryLabel(category: ExpenseCategory): string {
  return EXPENSE_CATEGORIES.find((c) => c.id === category)?.label || 'Other';
}

export interface Expense {
  id: string;
  restaurantId: string;
  ownerId: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  currency: CurrencyCode;
  expenseDate: string; // YYYY-MM-DD
  note: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export function isOnlineDeliveryOrder(
  order: Pick<Order, 'tableCode' | 'note'>
): boolean {
  const code = (order.tableCode || '').trim().toUpperCase();
  if (code.startsWith('OL-')) return true;
  if (order.note && order.note.startsWith(DELIVERY_NOTE_PREFIX)) return true;
  if (order.note && order.note.trim() === 'Online Delivery Order') return true;
  return false;
}

export interface ServiceRequest {
  id: string;
  restaurantId: string;
  tableCode: string;
  serviceType: ServiceType;
  note: string;
  status: ServiceRequestStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface GalleryImage {
  id: string;
  restaurantId: string;
  ownerId: string;
  label: string;
  mimeType: 'image/webp' | 'image/jpeg' | 'image/png';
  dataUrl: string;
  width: number;
  height: number;
  isSample?: boolean;
  sampleId?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CartEntry {
  item: MenuItem;
  quantity: number;
  note: string;
}

export const GENERATED_ASSETS = {
  hero: '/src/assets/images/hero_restaurant_qr_1797378042910.jpg',
  mohinga: '/src/assets/images/dish_mohinga_bowl_1797378043681.jpg',
  teaLeafSalad: '/src/assets/images/dish_tea_leaf_salad_1797378042372.jpg',
  shanNoodles: '/src/assets/images/dish_shan_noodles_1797378045784.jpg',
  grilledPorkRice: '/src/assets/images/dish_grilled_pork_rice_1797378043051.jpg',
  icedBurmeseTea: '/src/assets/images/dish_iced_burmese_tea_1797378044177.jpg',
} as const;

export const IMAGE_PRESETS = [
  { id: 'mohinga', label: 'Mohinga', url: GENERATED_ASSETS.mohinga },
  { id: 'teaLeaf', label: 'Tea Leaf Salad', url: GENERATED_ASSETS.teaLeafSalad },
  { id: 'shan', label: 'Shan Noodles', url: GENERATED_ASSETS.shanNoodles },
  { id: 'porkRice', label: 'Grilled Pork Rice', url: GENERATED_ASSETS.grilledPorkRice },
  { id: 'milkTea', label: 'Iced Milk Tea', url: GENERATED_ASSETS.icedBurmeseTea },
  { id: 'hero', label: 'Bistro Table', url: GENERATED_ASSETS.hero },
] as const;

export const DEFAULT_CATEGORIES = [
  'Noodles & Soups',
  'Rice & Mains',
  'Salads & Starters',
  'Drinks & Tea',
  'Desserts',
] as const;

export const SAMPLE_MENU_ITEMS = [
  {
    name: 'Signature Yangon Mohinga',
    nameEn: 'Traditional Fish Noodle Soup',
    description: 'Rich catfish & lemongrass broth with rice noodles, crispy lentil fritter, boiled duck egg, and fresh cilantro.',
    category: 'Noodles & Soups',
    price: 4500,
    imageUrl: GENERATED_ASSETS.mohinga,
    isAvailable: true,
    isPopular: true,
    sortOrder: 1,
  },
  {
    name: 'Artisanal Laphet Thoke',
    nameEn: 'Fermented Tea Leaf Salad',
    description: 'Hand-pressed fermented tea leaves tossed with roasted peanuts, toasted sesame, garlic crisps, and vine tomatoes.',
    category: 'Salads & Starters',
    price: 5500,
    imageUrl: GENERATED_ASSETS.teaLeafSalad,
    isAvailable: true,
    isPopular: true,
    sortOrder: 2,
  },
  {
    name: 'Taunggyi Chicken Shan Noodles',
    nameEn: 'Shan Rice Noodles',
    description: 'Silky Shan noodles glazed in spiced tomato-chicken ragu with crushed peanuts, pickled mustard greens, and chili oil.',
    category: 'Noodles & Soups',
    price: 5000,
    imageUrl: GENERATED_ASSETS.shanNoodles,
    isAvailable: true,
    isPopular: true,
    sortOrder: 3,
  },
  {
    name: 'Charcoal Grilled Pork Belly Rice',
    nameEn: 'Honey-Glazed Pork Belly',
    description: 'Smoky honey-glazed pork belly served with fragrant Shan jasmine rice and tangy house chili dipping sauce.',
    category: 'Rice & Mains',
    price: 8500,
    imageUrl: GENERATED_ASSETS.grilledPorkRice,
    isAvailable: true,
    isPopular: true,
    sortOrder: 4,
  },
  {
    name: 'Iced Burmese Milk Tea & Pastry',
    nameEn: 'Sweet Black Tea & Flaky Paratha',
    description: 'Strong-brewed black tea swirled with creamy condensed milk over crushed ice, paired with warm flaky paratha.',
    category: 'Drinks & Tea',
    price: 3500,
    imageUrl: GENERATED_ASSETS.icedBurmeseTea,
    isAvailable: true,
    isPopular: false,
    sortOrder: 5,
  },
] as const;

export const SAMPLE_TABLES = [
  { code: 'T-01', label: 'Table 1', seats: 4, zone: 'Main Hall' },
  { code: 'T-02', label: 'Table 2', seats: 4, zone: 'Main Hall' },
  { code: 'T-03', label: 'Window Table 3', seats: 2, zone: 'Window' },
  { code: 'VIP-1', label: 'VIP Room 1', seats: 8, zone: 'VIP Room' },
] as const;

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  if (currency === 'MMK') {
    return `${safeAmount.toLocaleString('en-US')} Ks`;
  }
  if (currency === 'THB') {
    return `฿${safeAmount.toLocaleString('en-US')}`;
  }
  return `$${safeAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function hasValidPromoPrice(
  price: number,
  promoPrice?: number | null
): promoPrice is number {
  return (
    typeof promoPrice === 'number' &&
    Number.isFinite(promoPrice) &&
    promoPrice >= 0 &&
    Number.isFinite(price) &&
    promoPrice < price
  );
}

export function getEffectiveItemPrice(
  item: Pick<MenuItem, 'price' | 'promoPrice'>
): number {
  return hasValidPromoPrice(item.price, item.promoPrice) ? item.promoPrice : item.price;
}

export function getItemDiscountPercent(
  originalPrice: number,
  effectivePrice?: number | null
): number {
  if (
    typeof effectivePrice !== 'number' ||
    !Number.isFinite(effectivePrice) ||
    !Number.isFinite(originalPrice) ||
    originalPrice <= 0 ||
    effectivePrice < 0 ||
    effectivePrice >= originalPrice
  ) {
    return 0;
  }
  const pct = Math.round(((originalPrice - effectivePrice) / originalPrice) * 100);
  return Math.max(1, Math.min(99, pct));
}

export function getOrderDiscountSummary(
  order: Pick<Order, 'items' | 'totalAmount'>
): {
  originalSubtotal: number;
  discountTotal: number;
  hasDiscount: boolean;
} {
  let discountTotal = 0;
  for (const item of order.items) {
    if (
      typeof item.originalPrice === 'number' &&
      Number.isFinite(item.originalPrice) &&
      item.originalPrice > item.price
    ) {
      discountTotal += (item.originalPrice - item.price) * item.quantity;
    }
  }
  const roundedDiscount = Math.max(0, Math.round(discountTotal * 100) / 100);
  const netTotal = Number.isFinite(order.totalAmount) ? order.totalAmount : 0;
  const originalSubtotal = Math.round((netTotal + roundedDiscount) * 100) / 100;
  return {
    originalSubtotal,
    discountTotal: roundedDiscount,
    hasDiscount: roundedDiscount > 0,
  };
}

// --- SaaS 2-Plan System (Strictly Free Plan & Pro Plan, dynamically adjustable by Admin) ---

export type PlanKey = 'free' | 'pro';
export type UserAccountStatus = 'active' | 'suspended';

export interface PlanFeatures {
  allowCustomGalleryUpload: boolean;
  allowLiveServiceCalls: boolean;
  allowQrPosterDownload: boolean;
  allowFullAnalytics: boolean;
  hidePoweredByBadge: boolean;
}

export interface PlanConfig {
  key: PlanKey;
  name: string;
  tagline: string;
  badgeText: string;
  monthlyPriceMmk: number;
  yearlyPriceMmk: number;
  lifetimePriceMmk: number;
  /** -1 means Unlimited */
  maxShops: number;
  /** -1 means Unlimited */
  maxTablesPerShop: number;
  /** -1 means Unlimited */
  maxMenuItemsPerShop: number;
  /** -1 means Unlimited (counts custom uploaded photos) */
  maxGalleryPhotos: number;
  /** -1 means Unlimited */
  maxOrderLinksPerShop: number;
  features: PlanFeatures;
}

export type PaymentChannelMethod = 'kpay' | 'wave';

export interface PaymentChannelConfig {
  enabled: boolean;
  accountName: string;
  phoneNumber: string;
  note: string;
}

export interface PlatformPaymentChannels {
  kpay: PaymentChannelConfig;
  wave: PaymentChannelConfig;
  supportHoursNote: string;
  verificationSlaNote: string;
}

export interface PlatformPlansConfig {
  free: PlanConfig;
  pro: PlanConfig;
  paymentChannels?: PlatformPaymentChannels;
  updatedAtMs: number;
  updatedBy: string;
}

export interface UserSubscription {
  uid: string;
  email: string;
  displayName: string;
  plan: PlanKey;
  status: UserAccountStatus;
  expiresAtMs: number | null;
  adminNote: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export const CURRENT_POLICY_VERSION = '2026-12-v3';

export interface AdminDeleteAccountResult {
  uid: string;
  deletedShops: number;
  deletedSubDocs: number;
  deletedGalleryImages: number;
  deletedChatRoom: boolean;
  deletedSystemDocs: number;
  deletedOwnerProfile: boolean;
  warnings: string[];
}

export type PolicyLanguage = 'my' | 'en' | 'th';
export type PolicyAcceptanceSource = 'pre_auth_landing' | 'post_auth_gate' | 'reconsent_update';
export type PolicyConsentId = 'privacy' | 'terms' | 'billing' | 'acceptableUse';

export interface UserPolicyAgreement {
  uid: string;
  version: string;
  acceptedAtMs: number;
  policies: PolicyConsentId[];
  acceptedLanguage?: PolicyLanguage;
  acceptanceSource?: PolicyAcceptanceSource;
  userAgent?: string;
}

export interface AdminGrantRecord {
  docId: string;
  uid: string;
  email: string;
  displayName: string;
  grantedBy: string;
  grantedAtMs: number;
}

export type ActivityBucket = 'online' | 'today' | 'week' | 'month' | 'inactive' | 'unknown';
export type UserSetupStatus = 'complete' | 'no_shop' | 'no_menu' | 'no_table_or_link';

export interface AdminShopStats {
  shopId: string;
  ownerId: string;
  name: string;
  city: string;
  cuisine: string;
  currency: CurrencyCode;
  isActive: boolean;
  qrOrderingEnabled: boolean | null;
  linkOrderingEnabled: boolean | null;
  menuDesign: MenuDesignId | null;
  menuDefaultTheme: MenuDefaultTheme | null;
  hasCoverImage: boolean;
  hasCustomCoverImage: boolean;
  menuTotal: number;
  menuAvailable: number;
  menuSoldOut: number;
  menuPopular: number;
  menuPromo: number;
  categoryCount: number;
  menuWithImage: number;
  menuWithCustomImage: number;
  menuWithPresetImage: number;
  menuMissingImage: number;
  tablesTotal: number;
  tablesActive: number;
  tablesInactive: number;
  totalSeats: number;
  linksTotal: number;
  linksActive: number;
  linksExpired: number;
  linksDisabled: number;
  galleryImagesCount: number;
  galleryStorageBytes: number;
  ordersTotal: number;
  ordersPending: number;
  ordersPreparing: number;
  ordersReady: number;
  ordersServed: number;
  ordersPaid: number;
  ordersCancelled: number;
  ordersQrCount: number;
  ordersOnlineCount: number;
  paidRevenue: number;
  serviceCallsTotal: number;
  serviceCallsPending: number;
  ridersCount: number;
  expensesCount: number;
  expensesTotalAmount: number;
  lastActivityMs: number;
  createdAtMs: number;
  updatedAtMs: number;
  restrictedSections: string[];
}

export interface AdminUserMetrics {
  lastActiveAtMs: number;
  lastActiveSource: string;
  activityBucket: ActivityBucket;
  setupStatus: UserSetupStatus;
  shopsTotal: number;
  shopsOpen: number;
  shopsPaused: number;
  menuTotal: number;
  menuAvailable: number;
  menuSoldOut: number;
  menuPopular: number;
  menuPromo: number;
  menuWithImage: number;
  menuMissingImage: number;
  menuWithCustomImage: number;
  tablesTotal: number;
  tablesActive: number;
  totalSeats: number;
  linksTotal: number;
  linksActive: number;
  linksExpired: number;
  linksDisabled: number;
  galleryImagesCount: number;
  rootGalleryImagesCount: number;
  galleryStorageBytes: number;
  coverImagesCount: number;
  ordersTotal: number;
  ordersPaid: number;
  ordersCancelled: number;
  ordersPending: number;
  salesByCurrency: Partial<Record<CurrencyCode, number>>;
  serviceCallsTotal: number;
  serviceCallsPending: number;
  ridersCount: number;
  expensesCount: number;
  expensesByCurrency: Partial<Record<CurrencyCode, number>>;
  shopStats: AdminShopStats[];
}

export interface AdminPlatformTotals {
  usersTotal: number;
  usersOnline: number;
  usersActiveToday: number;
  usersActive7d: number;
  usersActive30d: number;
  usersInactive: number;
  usersUnknownActivity: number;
  usersNoShop: number;
  usersNoMenu: number;
  usersNoTableOrLink: number;
  usersSetupComplete: number;
  proExpiring7d: number;
  proExpired: number;
  proLifetime: number;
  proTimed: number;
  policyUpToDate: number;
  policyNeedsReconsent: number;
  shopsTotal: number;
  shopsOpen: number;
  shopsPaused: number;
  shopsQrEnabled: number;
  shopsLinkEnabled: number;
  shopsWithCover: number;
  shopsWithCustomCover: number;
  menuTotal: number;
  menuAvailable: number;
  menuSoldOut: number;
  menuPopular: number;
  menuPromo: number;
  totalCategories: number;
  menuWithImage: number;
  menuWithCustomImage: number;
  menuWithPresetImage: number;
  menuMissingImage: number;
  tablesTotal: number;
  tablesActive: number;
  tablesInactive: number;
  totalSeats: number;
  linksTotal: number;
  linksActive: number;
  linksExpired: number;
  linksDisabled: number;
  galleryImagesCount: number;
  rootGalleryImagesCount: number;
  galleryStorageBytes: number;
  ordersTotal: number;
  ordersPending: number;
  ordersPreparing: number;
  ordersReady: number;
  ordersServed: number;
  ordersPaid: number;
  ordersCancelled: number;
  ordersQrCount: number;
  ordersOnlineCount: number;
  salesByCurrency: Partial<Record<CurrencyCode, number>>;
  serviceCallsTotal: number;
  serviceCallsPending: number;
  ridersCount: number;
  expensesCount: number;
  expensesByCurrency: Partial<Record<CurrencyCode, number>>;
  designUsage: Array<{ designId: MenuDesignId; count: number }>;
  themeUsage: { light: number; dark: number; unknown: number };
  allShops: AdminShopStats[];
  warnings: string[];
  loadedAtMs: number;
}

export interface AdminUserSummary {
  uid: string;
  email: string;
  displayName: string;
  plan: PlanKey;
  effectivePlan: PlanKey;
  isExpired: boolean;
  status: UserAccountStatus;
  expiresAtMs: number | null;
  adminNote: string;
  createdAtMs: number;
  updatedAtMs: number;
  hasRegisteredSub: boolean;
  isPrimaryAdmin: boolean;
  hasAdminAccess: boolean;
  adminGrantedBy?: string;
  adminGrantDocId?: string;
  policyAcceptedAtMs?: number | null;
  policyVersion?: string | null;
  policyLanguage?: PolicyLanguage | null;
  policyAcceptanceSource?: PolicyAcceptanceSource | null;
  ownerLastActiveAtMs?: number | null;
  ownerCreatedAtMs?: number | null;
  ownerUpdatedAtMs?: number | null;
  rootGalleryImagesCount?: number;
  shops: Restaurant[];
}

export const PLATFORM_CONFIG_SHOP_ID = 'sys-sarpwe-platform';
export const PLATFORM_PLAN_DOC_ID = 'plan-config-v1';

export const ADMIN_EMAILS: readonly string[] = ['zla264995@gmail.com'];

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return ADMIN_EMAILS.some((admin) => admin.toLowerCase() === normalized);
}

export const DEFAULT_PAYMENT_CHANNELS: PlatformPaymentChannels = {
  kpay: {
    enabled: true,
    accountName: '',
    phoneNumber: '',
    note: 'Include your Shop Name or Gmail in the transfer note.',
  },
  wave: {
    enabled: true,
    accountName: '',
    phoneNumber: '',
    note: 'Include your Shop Name or Gmail in the transfer note.',
  },
  supportHoursNote: 'Daily 9:00 AM – 9:00 PM (MMT)',
  verificationSlaNote: 'Usually verified within 15–30 minutes',
};

export const DEFAULT_PLATFORM_PLANS: PlatformPlansConfig = {
  free: {
    key: 'free',
    name: 'Free Plan',
    tagline: 'Starter digital QR menu for small cafes & single stalls',
    badgeText: 'FREE',
    monthlyPriceMmk: 0,
    yearlyPriceMmk: 0,
    lifetimePriceMmk: 0,
    maxShops: 1,
    maxTablesPerShop: 4,
    maxMenuItemsPerShop: 12,
    maxGalleryPhotos: 5,
    maxOrderLinksPerShop: 4,
    features: {
      allowCustomGalleryUpload: true,
      allowLiveServiceCalls: true,
      allowQrPosterDownload: true,
      allowFullAnalytics: false,
      hidePoweredByBadge: false,
    },
  },
  pro: {
    key: 'pro',
    name: 'Pro Plan',
    tagline: 'Unlimited tables & dishes, multi-day analytics + CSV & multi-branch control',
    badgeText: 'PRO',
    monthlyPriceMmk: 15000,
    yearlyPriceMmk: 150000,
    lifetimePriceMmk: 450000,
    maxShops: 5,
    maxTablesPerShop: -1,
    maxMenuItemsPerShop: -1,
    maxGalleryPhotos: -1,
    maxOrderLinksPerShop: -1,
    features: {
      allowCustomGalleryUpload: true,
      allowLiveServiceCalls: true,
      allowQrPosterDownload: true,
      allowFullAnalytics: true,
      hidePoweredByBadge: true,
    },
  },
  paymentChannels: {
    kpay: { ...DEFAULT_PAYMENT_CHANNELS.kpay },
    wave: { ...DEFAULT_PAYMENT_CHANNELS.wave },
    supportHoursNote: DEFAULT_PAYMENT_CHANNELS.supportHoursNote,
    verificationSlaNote: DEFAULT_PAYMENT_CHANNELS.verificationSlaNote,
  },
  updatedAtMs: 0,
  updatedBy: 'system',
};

export function resolveEffectivePlanKey(
  sub: Pick<UserSubscription, 'plan' | 'expiresAtMs'> | null | undefined,
  nowMs: number = Date.now()
): { effectivePlan: PlanKey; isExpired: boolean } {
  if (!sub || sub.plan !== 'pro') {
    return { effectivePlan: 'free', isExpired: false };
  }
  if (sub.expiresAtMs !== null && sub.expiresAtMs <= nowMs) {
    return { effectivePlan: 'free', isExpired: true };
  }
  return { effectivePlan: 'pro', isExpired: false };
}

export function isLifetimeProSubscription(
  sub: Pick<UserSubscription, 'plan' | 'expiresAtMs'> | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!sub || sub.plan !== 'pro') return false;
  if (sub.expiresAtMs !== null) return false;
  return resolveEffectivePlanKey(sub, nowMs).effectivePlan === 'pro';
}

export function isWithinPlanLimit(currentCount: number, maxLimit: number): boolean {
  if (maxLimit < 0) return true;
  return currentCount < maxLimit;
}

function safeTimestampMillis(ts: { toMillis?: () => number } | null | undefined): number {
  if (ts && typeof ts.toMillis === 'function') {
    return ts.toMillis();
  }
  return Number.MAX_SAFE_INTEGER;
}

export function getAllowedShopIdsByPlan(
  shops: ReadonlyArray<Pick<Restaurant, 'id' | 'isActive' | 'createdAt'>>,
  maxShops: number
): Set<string> | null {
  if (maxShops < 0) return null;
  if (maxShops === 0) return new Set();
  const activeOldestFirst = shops
    .filter((s) => s.isActive)
    .sort((a, b) => {
      const diff = safeTimestampMillis(a.createdAt) - safeTimestampMillis(b.createdAt);
      return diff !== 0 ? diff : a.id.localeCompare(b.id);
    });
  return new Set(activeOldestFirst.slice(0, maxShops).map((s) => s.id));
}

export function getAllowedTableIdsByPlan(
  tables: ReadonlyArray<Pick<DiningTable, 'id' | 'code' | 'isActive' | 'createdAt'>>,
  maxTables: number
): Set<string> | null {
  if (maxTables < 0) return null;
  if (maxTables === 0) return new Set();
  const activeOldestFirst = tables
    .filter((t) => t.isActive)
    .sort((a, b) => {
      const diff = safeTimestampMillis(a.createdAt) - safeTimestampMillis(b.createdAt);
      if (diff !== 0) return diff;
      const codeDiff = a.code.localeCompare(b.code);
      return codeDiff !== 0 ? codeDiff : a.id.localeCompare(b.id);
    });
  return new Set(activeOldestFirst.slice(0, maxTables).map((t) => t.id));
}

export function getAllowedMenuItemIdsByPlan(
  items: ReadonlyArray<Pick<MenuItem, 'id' | 'sortOrder' | 'createdAt'>>,
  maxDishes: number
): Set<string> | null {
  if (maxDishes < 0) return null;
  if (maxDishes === 0) return new Set();
  const ordered = [...items].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    const diff = safeTimestampMillis(a.createdAt) - safeTimestampMillis(b.createdAt);
    return diff !== 0 ? diff : a.id.localeCompare(b.id);
  });
  return new Set(ordered.slice(0, maxDishes).map((i) => i.id));
}

// --- Multi-Admin Support & Pro Upgrade Live Chat + History Management ---

export type SupportChatSenderRole = 'owner' | 'admin';
export type SupportChatStatus = 'open' | 'pending_upgrade' | 'resolved' | 'archived';
export type SupportChatPriority = 'normal' | 'high' | 'urgent';

export const SUPPORT_CHAT_TAG_OPTIONS = [
  'Pro Upgrade',
  'Payment Checking',
  'Setup Help',
  'Technical Support',
  'VIP',
] as const;

export type SupportChatEventType =
  | 'status_change'
  | 'priority_change'
  | 'tag_toggle'
  | 'claim_ticket'
  | 'delete_message'
  | 'restore_message'
  | 'clear_history'
  | 'pin_message'
  | 'unpin_message';

export interface SupportChatMessage {
  id: string;
  roomId: string;
  customerUid: string;
  senderUid: string;
  senderName: string;
  senderEmail: string;
  senderRole: SupportChatSenderRole;
  isPrimaryAdmin: boolean;
  text: string;
  createdAtMs: number;
  imageDataUrl?: string;
  imageWidth?: number;
  imageHeight?: number;
  imageMimeType?: 'image/webp' | 'image/jpeg' | 'image/png';
  replyToId?: string;
  replyToSnippet?: string;
  replyToSender?: string;
}

export interface SupportChatHistoryEvent {
  id: string;
  roomId: string;
  customerUid: string;
  eventType: SupportChatEventType;
  actorUid: string;
  actorName: string;
  actorRole: SupportChatSenderRole;
  createdAtMs: number;
  status?: SupportChatStatus;
  priority?: SupportChatPriority;
  tag?: string;
  assignedAdminUid?: string | null;
  assignedAdminName?: string | null;
  targetMessageId?: string;
  clearedBeforeMs?: number;
}

export interface SupportChatRoomMeta {
  status: SupportChatStatus;
  priority: SupportChatPriority;
  tags: string[];
  assignedAdminUid: string | null;
  assignedAdminName: string | null;
  pinnedMessageId: string | null;
  clearedBeforeMs: number;
  deletedMessages: Record<string, { deletedByName: string; deletedAtMs: number }>;
  eventLog: SupportChatHistoryEvent[];
}

export interface SupportChatAdminParticipant {
  uid: string;
  name: string;
  email: string;
  isPrimaryAdmin: boolean;
}

export interface SupportChatRoomSummary {
  roomId: string;
  customerUid: string;
  customerName: string;
  customerEmail: string;
  lastMessageText: string;
  lastMessageHasImage?: boolean;
  lastSenderRole: SupportChatSenderRole | null;
  lastSenderName: string;
  lastMessageAtMs: number;
  totalMessageCount: number;
  activeMessageCount: number;
  archivedMessageCount: number;
  adminParticipants: SupportChatAdminParticipant[];
  meta: SupportChatRoomMeta;
}


