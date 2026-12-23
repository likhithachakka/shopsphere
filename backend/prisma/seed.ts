import 'dotenv/config';
import {
  PrismaClient,
  Role,
  DiscountType,
  OrderStatus,
  PaymentStatus,
  NotificationType,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding ShopSphere database...');

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@shopsphere.dev';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@ShopSphere2026!';
  const customerEmail = process.env.SEED_CUSTOMER_EMAIL || 'customer@shopsphere.dev';
  const customerPassword = process.env.SEED_CUSTOMER_PASSWORD || 'Customer@ShopSphere2026!';

  const [adminHash, customerHash] = await Promise.all([
    bcrypt.hash(adminPassword, 12),
    bcrypt.hash(customerPassword, 12),
  ]);

  // 1. Users
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      passwordHash: adminHash,
      firstName: 'Elena',
      lastName: 'Vance',
      phone: '+1 (415) 555-0100',
      role: Role.ADMIN,
      isEmailVerified: true,
      isActive: true,
    },
  });

  const customer = await prisma.user.upsert({
    where: { email: customerEmail },
    update: {},
    create: {
      email: customerEmail,
      passwordHash: customerHash,
      firstName: 'Maya',
      lastName: 'Lin',
      phone: '+1 (415) 555-0142',
      role: Role.CUSTOMER,
      isEmailVerified: true,
      isActive: true,
    },
  });

  const extraCustomers = await Promise.all([
    prisma.user.upsert({
      where: { email: 'lucas.moreau@example.com' },
      update: {},
      create: {
        email: 'lucas.moreau@example.com',
        passwordHash: customerHash,
        firstName: 'Lucas',
        lastName: 'Moreau',
        phone: '+1 (212) 555-0188',
        role: Role.CUSTOMER,
        isEmailVerified: true,
        isActive: true,
      },
    }),
    prisma.user.upsert({
      where: { email: 'priya.nair@example.com' },
      update: {},
      create: {
        email: 'priya.nair@example.com',
        passwordHash: customerHash,
        firstName: 'Priya',
        lastName: 'Nair',
        phone: '+1 (206) 555-0193',
        role: Role.CUSTOMER,
        isEmailVerified: true,
        isActive: true,
      },
    }),
    prisma.user.upsert({
      where: { email: 'david.chen@example.com' },
      update: {},
      create: {
        email: 'david.chen@example.com',
        passwordHash: customerHash,
        firstName: 'David',
        lastName: 'Chen',
        phone: '+1 (310) 555-0167',
        role: Role.CUSTOMER,
        isEmailVerified: true,
        isActive: true,
      },
    }),
  ]);

  // 2. Addresses (idempotent check)
  const existingAddrCount = await prisma.address.count({ where: { userId: customer.id } });
  let customerAddr = await prisma.address.findFirst({ where: { userId: customer.id } });
  if (existingAddrCount === 0) {
    customerAddr = await prisma.address.create({
      data: {
        userId: customer.id,
        label: 'Home Studio',
        fullName: 'Maya Lin',
        phone: '+1 (415) 555-0142',
        streetLine1: '742 Valencia Street',
        streetLine2: 'Apt 4B',
        city: 'San Francisco',
        state: 'CA',
        postalCode: '94110',
        country: 'United States',
        isDefault: true,
      },
    });
  }

  // 3. Categories
  const categoryDefs = [
    {
      name: 'Audio',
      slug: 'audio',
      description: 'Precision wireless acoustics crafted for focused listening and calm spaces.',
      imageUrl: '/images/headphones.jpg',
      sortOrder: 1,
    },
    {
      name: 'Home & Living',
      slug: 'home-living',
      description: 'Sculptural lighting, stoneware, and daily ritual objects for modern interiors.',
      imageUrl: '/images/ceramic-lamp.jpg',
      sortOrder: 2,
    },
    {
      name: 'Apparel',
      slug: 'apparel',
      description: 'Enduring wardrobe staples woven from organic cotton and extra-fine merino wool.',
      imageUrl: '/images/merino-sweater.jpg',
      sortOrder: 3,
    },
    {
      name: 'Accessories',
      slug: 'accessories',
      description: 'Timeless watches, vegetable-tanned leather goods, and handcrafted eyewear.',
      imageUrl: '/images/field-watch.jpg',
      sortOrder: 4,
    },
    {
      name: 'Workspace',
      slug: 'workspace',
      description: 'Tactile desk instruments and lighting designed to elevate everyday craft.',
      imageUrl: '/images/mechanical-keyboard.jpg',
      sortOrder: 5,
    },
  ];

  const categories = new Map<string, string>();
  for (const cat of categoryDefs) {
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        imageUrl: cat.imageUrl,
        sortOrder: cat.sortOrder,
        isActive: true,
      },
      create: cat,
    });
    categories.set(cat.slug, record.id);
  }

  // 4. Products (12 curated products using our generated editorial photography)
  const productDefs = [
    {
      categorySlug: 'audio',
      name: 'Sora ANC Studio Headphones',
      slug: 'sora-anc-studio-headphones',
      sku: 'SS-AUD-001',
      brand: 'Sora Audio',
      shortDescription: 'Adaptive active noise cancellation with machined aluminum hinges and 38-hour battery.',
      description:
        'Engineered for effortless all-day listening, the Sora ANC Studio Headphones pair custom 40mm beryllium-coated drivers with memory-foam lambskin ear cushions. Dual-beamforming microphones isolate your voice on calls while adaptive cancellation silences commutes without pressure fatigue. Charges to 80% in 25 minutes via USB-C.',
      price: 349.0,
      compareAtPrice: 399.0,
      isFeatured: true,
      isTrending: true,
      isNewArrival: false,
      image: '/images/headphones.jpg',
      tags: ['wireless', 'noise-cancelling', 'bluetooth', 'studio'],
      specifications: {
        'Battery Life': '38 hours (ANC on)',
        'Drivers': '40mm Beryllium Dynamic',
        'Connectivity': 'Bluetooth 5.4 / USB-C / 3.5mm',
        'Weight': '254g',
      },
      stock: 34,
      variants: [
        { name: 'Matte Charcoal', sku: 'SS-AUD-001-CHR', attributes: { color: 'Matte Charcoal' }, stock: 22 },
        { name: 'Warm Sand', sku: 'SS-AUD-001-SND', attributes: { color: 'Warm Sand' }, stock: 12 },
      ],
    },
    {
      categorySlug: 'audio',
      name: 'Kova Pebble Wireless Earbuds',
      slug: 'kova-pebble-wireless-earbuds',
      sku: 'SS-AUD-002',
      brand: 'Sora Audio',
      shortDescription: 'Featherweight matte acoustic earbuds in a sculpted stone-touch charging case.',
      description:
        'Designed to disappear into your daily routine, the Kova Pebble earbuds deliver crisp spatial sound and transparent ambient awareness in a sweat-resistant matte shell. Multipoint pairing transitions seamlessly between phone and laptop.',
      price: 169.0,
      compareAtPrice: null,
      isFeatured: false,
      isTrending: true,
      isNewArrival: true,
      image: '/images/wireless-earbuds.jpg',
      tags: ['earbuds', 'wireless', 'compact', 'anc'],
      specifications: {
        'Playback': '8h earbuds / 30h with case',
        'Water Resistance': 'IPX5',
        'Charging': 'USB-C & Qi Wireless',
      },
      stock: 48,
      variants: [
        { name: 'Pebble Beige', sku: 'SS-AUD-002-BGE', attributes: { color: 'Pebble Beige' }, stock: 30 },
        { name: 'Graphite', sku: 'SS-AUD-002-GRF', attributes: { color: 'Graphite' }, stock: 18 },
      ],
    },
    {
      categorySlug: 'audio',
      name: 'Nordic Field Portable Speaker',
      slug: 'nordic-field-portable-speaker',
      sku: 'SS-AUD-003',
      brand: 'Vesper Sound',
      shortDescription: 'Woven acoustic-fabric Bluetooth speaker with anodized carry handle and warm room-filling bass.',
      description:
        'Built for balconies, kitchens, and weekend cabins, the Nordic Field Speaker wraps a dual-passive-radiator acoustic chamber in breathable Danish wool-blend textile. Delivers balanced 360-degree clarity for up to 18 hours per charge.',
      price: 229.0,
      compareAtPrice: 269.0,
      isFeatured: true,
      isTrending: false,
      isNewArrival: true,
      image: '/images/portable-speaker.jpg',
      tags: ['speaker', 'portable', 'bluetooth', 'fabric'],
      specifications: {
        'Output': '45W RMS Class-D',
        'Battery': '18 hours',
        'Ingress Rating': 'IP64 Dust & Splash',
      },
      stock: 6, // Intentionally low stock
      lowStockThreshold: 10,
      variants: [],
    },
    {
      categorySlug: 'home-living',
      name: 'Aalto Ceramic Table Lamp',
      slug: 'aalto-ceramic-table-lamp',
      sku: 'SS-HOM-001',
      brand: 'Solstice Home',
      shortDescription: 'Hand-finished stoneware lamp base paired with a warm unbleached linen drum shade.',
      description:
        'Thrown in small batches and finished in a velvety matte alabaster glaze, the Aalto Table Lamp softens evening rooms with a diffused amber glow. Includes a braided cotton cord, solid brass rotary dimmer, and warm 2700K LED bulb.',
      price: 185.0,
      compareAtPrice: null,
      isFeatured: true,
      isTrending: true,
      isNewArrival: false,
      image: '/images/ceramic-lamp.jpg',
      tags: ['lighting', 'ceramic', 'lamp', 'linen'],
      specifications: {
        'Dimensions': '28cm Ø × 46cm H',
        'Material': 'Matte Stoneware & Linen',
        'Bulb': 'E26 LED 2700K (included)',
      },
      stock: 21,
      variants: [],
    },
    {
      categorySlug: 'home-living',
      name: 'Sable Electric Pour-Over Kettle',
      slug: 'sable-electric-pourover-kettle',
      sku: 'SS-HOM-002',
      brand: 'Solstice Home',
      shortDescription: 'Precision gooseneck kettle with variable PID temperature control and walnut handle.',
      description:
        'Calibrated for ritual coffee and loose-leaf tea, the Sable Kettle pairs a matte carbon-black stainless steel body with a counterbalanced American walnut handle. Its slim spout produces an uninterrupted vertical pour, while the hidden base holds your exact temperature for 60 minutes.',
      price: 148.0,
      compareAtPrice: 175.0,
      isFeatured: true,
      isTrending: true,
      isNewArrival: true,
      image: '/images/pourover-kettle.jpg',
      tags: ['coffee', 'kettle', 'kitchen', 'walnut'],
      specifications: {
        'Capacity': '0.9 Liters',
        'Temperature Range': '40°C – 100°C (1° precision)',
        'Power': '1200W Fast Boil',
      },
      stock: 19,
      variants: [],
    },
    {
      categorySlug: 'apparel',
      name: 'Oatmeal Merino Crewneck Sweater',
      slug: 'oatmeal-merino-crewneck-sweater',
      sku: 'SS-APP-001',
      brand: 'Kestrel Knit',
      shortDescription: 'Breathable 100% RWS extra-fine merino wool knit with relaxed architectural shoulders.',
      description:
        'Knitted on vintage flatbed looms from ethically sourced Australian merino, this medium-weight crewneck regulates warmth indoors and layers seamlessly under coats. Double-linked ribbing along the collar and cuffs retains its crisp silhouette season after season.',
      price: 158.0,
      compareAtPrice: null,
      isFeatured: true,
      isTrending: false,
      isNewArrival: true,
      image: '/images/merino-sweater.jpg',
      tags: ['sweater', 'merino', 'wool', 'knitwear'],
      specifications: {
        'Material': '100% Extra-Fine Merino Wool',
        'Fit': 'Relaxed tailored',
        'Care': 'Cold hand wash, dry flat',
      },
      stock: 42,
      variants: [
        { name: 'Small / Oatmeal', sku: 'SS-APP-001-S', attributes: { size: 'S', color: 'Oatmeal' }, stock: 10 },
        { name: 'Medium / Oatmeal', sku: 'SS-APP-001-M', attributes: { size: 'M', color: 'Oatmeal' }, stock: 16 },
        { name: 'Large / Oatmeal', sku: 'SS-APP-001-L', attributes: { size: 'L', color: 'Oatmeal' }, stock: 16 },
      ],
    },
    {
      categorySlug: 'apparel',
      name: 'Field Canvas Chore Jacket',
      slug: 'field-canvas-chore-jacket',
      sku: 'SS-APP-002',
      brand: 'Kestrel Knit',
      shortDescription: 'Garment-washed organic cotton twill utility jacket finished with natural horn buttons.',
      description:
        'Inspired by classic French workwear and refined for modern cities, the Field Chore Jacket is cut from substantial 11oz organic cotton canvas that softens with every wear. Three deep patch pockets and a concealed interior notebook pocket keep daily essentials close.',
      price: 195.0,
      compareAtPrice: 230.0,
      isFeatured: false,
      isTrending: true,
      isNewArrival: false,
      image: '/images/chore-jacket.jpg',
      tags: ['jacket', 'cotton', 'olive', 'outerwear'],
      specifications: {
        'Fabric': '11oz Organic Cotton Canvas',
        'Hardware': 'Natural Corozo/Horn Buttons',
        'Pockets': '3 Exterior, 1 Interior',
      },
      stock: 27,
      variants: [
        { name: 'Medium / Moss Olive', sku: 'SS-APP-002-M', attributes: { size: 'M', color: 'Moss Olive' }, stock: 12 },
        { name: 'Large / Moss Olive', sku: 'SS-APP-002-L', attributes: { size: 'L', color: 'Moss Olive' }, stock: 15 },
      ],
    },
    {
      categorySlug: 'accessories',
      name: 'Meridian Steel Dress Watch',
      slug: 'meridian-steel-dress-watch',
      sku: 'SS-ACC-001',
      brand: 'Atelier Mercer',
      shortDescription: 'Slim 38mm brushed stainless steel case, domed sapphire crystal, and espresso bridle strap.',
      description:
        'Stripped down to pure proportion, the Meridian balances a sunray ivory dial with baton indices and a Swiss Ronda quartz movement inside an ultra-slim 7.2mm case. Paired with a quick-release Italian espresso leather strap that patinates gracefully.',
      price: 289.0,
      compareAtPrice: null,
      isFeatured: true,
      isTrending: true,
      isNewArrival: false,
      image: '/images/field-watch.jpg',
      tags: ['watch', 'minimalist', 'steel', 'leather'],
      specifications: {
        'Case': '38mm 316L Stainless Steel',
        'Crystal': 'Anti-reflective Sapphire',
        'Water Resistance': '5 ATM (50m)',
      },
      stock: 5, // Intentionally low stock
      lowStockThreshold: 8,
      variants: [],
    },
    {
      categorySlug: 'accessories',
      name: 'Siena Vegetable-Tanned Tote',
      slug: 'siena-vegetable-tanned-tote',
      sku: 'SS-ACC-002',
      brand: 'Atelier Mercer',
      shortDescription: 'Structured full-grain cognac leather carryall tailored to fit a 16-inch laptop.',
      description:
        'Cut from Italian vegetable-tanned hides and stitched with waxed linen thread, the Siena Tote maintains its crisp architectural posture while aging into a rich amber hue. Lined in unbleached cotton canvas with a suspended zip pouch and rolled leather handles.',
      price: 265.0,
      compareAtPrice: 310.0,
      isFeatured: false,
      isTrending: false,
      isNewArrival: true,
      image: '/images/leather-tote.jpg',
      tags: ['bag', 'tote', 'leather', 'cognac'],
      specifications: {
        'Dimensions': '36cm W × 38cm H × 13cm D',
        'Material': 'Full-grain Italian Leather',
        'Capacity': 'Fits up to 16" laptop',
      },
      stock: 14,
      variants: [],
    },
    {
      categorySlug: 'accessories',
      name: 'Cortina Tortoise Sunglasses',
      slug: 'cortina-tortoise-sunglasses',
      sku: 'SS-ACC-003',
      brand: 'Atelier Mercer',
      shortDescription: 'Hand-polished bio-acetate frames fitted with polarized warm amber UV400 lenses.',
      description:
        'Carved from plant-based Italian Mazzucchelli acetate and anchored by riveted five-barrel steel hinges, the Cortina frames provide effortless everyday clarity with 100% UVA/UVB protection and an anti-scratch mineral tint.',
      price: 145.0,
      compareAtPrice: null,
      isFeatured: false,
      isTrending: true,
      isNewArrival: true,
      image: '/images/acetate-sunglasses.jpg',
      tags: ['sunglasses', 'eyewear', 'acetate', 'polarized'],
      specifications: {
        'Frame': 'Italian Bio-Acetate',
        'Lenses': 'Polarized Amber UV400',
        'Fit': '50-21-145 Medium',
      },
      stock: 31,
      variants: [],
    },
    {
      categorySlug: 'workspace',
      name: 'Mono 65% Mechanical Keyboard',
      slug: 'mono-65-mechanical-keyboard',
      sku: 'SS-WRK-001',
      brand: 'Forma Studio',
      shortDescription: 'CNC-milled aluminum 65% gasket-mounted keyboard with terracotta accent PBT keycaps.',
      description:
        'Built like a precision drafting instrument, the Mono 65% combines a bead-blasted aluminum chassis with hot-swappable tactile switches and dual-shot matte PBT keycaps. Supports tri-mode connectivity across Mac, Windows, and Linux with QMK/VIA programmability.',
      price: 219.0,
      compareAtPrice: 249.0,
      isFeatured: true,
      isTrending: true,
      isNewArrival: false,
      image: '/images/mechanical-keyboard.jpg',
      tags: ['keyboard', 'mechanical', 'aluminum', 'desk'],
      specifications: {
        'Layout': '65% Compact (67 keys)',
        'Body': 'CNC 6063 Aluminum',
        'Connectivity': 'USB-C / Bluetooth 5.2 / 2.4GHz',
      },
      stock: 18,
      variants: [
        { name: 'Tactile Brown Switch', sku: 'SS-WRK-001-BRN', attributes: { switch: 'Tactile Brown' }, stock: 10 },
        { name: 'Linear Red Switch', sku: 'SS-WRK-001-RED', attributes: { switch: 'Linear Red' }, stock: 8 },
      ],
    },
    {
      categorySlug: 'workspace',
      name: 'Draft Brass Architect Lamp',
      slug: 'draft-brass-architect-lamp',
      sku: 'SS-WRK-002',
      brand: 'Forma Studio',
      shortDescription: 'Articulated matte olive task lamp with solid brushed brass tension joints.',
      description:
        'Counterbalanced for effortless single-hand positioning, the Draft Architect Lamp focuses high-CRI daylight right over sketches, keyboards, and reading material without glare. Features a weighted steel base and knurled brass stepless dimmer.',
      price: 174.0,
      compareAtPrice: null,
      isFeatured: false,
      isTrending: false,
      isNewArrival: true,
      image: '/images/architect-lamp.jpg',
      tags: ['lamp', 'desk', 'brass', 'workspace'],
      specifications: {
        'Finish': 'Matte Olive & Brushed Brass',
        'CRI Rating': '95+ High-Color Accuracy',
        'Color Temp': '3000K Warm Neutral',
      },
      stock: 23,
      variants: [],
    },
  ];

  const productsBySlug = new Map<string, { id: string; name: string; slug: string; sku: string; price: number; image: string }>();

  for (const def of productDefs) {
    const categoryId = categories.get(def.categorySlug)!;
    const existing = await prisma.product.findUnique({ where: { slug: def.slug } });
    if (existing) {
      productsBySlug.set(def.slug, {
        id: existing.id,
        name: existing.name,
        slug: existing.slug,
        sku: existing.sku,
        price: Number(existing.price),
        image: def.image,
      });
      continue;
    }

    const created = await prisma.product.create({
      data: {
        categoryId,
        name: def.name,
        slug: def.slug,
        sku: def.sku,
        brand: def.brand,
        shortDescription: def.shortDescription,
        description: def.description,
        price: def.price,
        compareAtPrice: def.compareAtPrice,
        isFeatured: def.isFeatured,
        isTrending: def.isTrending,
        isNewArrival: def.isNewArrival,
        isActive: true,
        tags: def.tags,
        specifications: def.specifications,
        images: {
          create: [
            {
              url: def.image,
              altText: def.name,
              sortOrder: 0,
              isPrimary: true,
            },
          ],
        },
      },
    });

    if (def.variants.length > 0) {
      for (const v of def.variants) {
        const variant = await prisma.productVariant.create({
          data: {
            productId: created.id,
            name: v.name,
            sku: v.sku,
            attributes: v.attributes,
            isActive: true,
          },
        });
        await prisma.inventory.create({
          data: {
            productId: created.id,
            variantId: variant.id,
            quantity: v.stock,
            lowStockThreshold: def.lowStockThreshold ?? 8,
          },
        });
      }
    } else {
      await prisma.inventory.create({
        data: {
          productId: created.id,
          variantId: null,
          quantity: def.stock,
          lowStockThreshold: def.lowStockThreshold ?? 8,
        },
      });
    }

    productsBySlug.set(def.slug, {
      id: created.id,
      name: created.name,
      slug: created.slug,
      sku: created.sku,
      price: def.price,
      image: def.image,
    });
  }

  // 5. Coupons
  const coupons = [
    {
      code: 'WELCOME10',
      description: '10% off your first ShopSphere order.',
      discountType: DiscountType.PERCENTAGE,
      discountValue: 10,
      minOrderAmount: 50,
      maxDiscountAmount: 100,
      usageLimit: 500,
      perUserLimit: 2,
      isActive: true,
    },
    {
      code: 'SPRING20',
      description: '20% off orders over $250.',
      discountType: DiscountType.PERCENTAGE,
      discountValue: 20,
      minOrderAmount: 250,
      maxDiscountAmount: 150,
      usageLimit: 200,
      perUserLimit: 1,
      isActive: true,
    },
    {
      code: 'SAVE30',
      description: '$30 flat discount on orders over $150.',
      discountType: DiscountType.FIXED,
      discountValue: 30,
      minOrderAmount: 150,
      maxDiscountAmount: null,
      usageLimit: 300,
      perUserLimit: 2,
      isActive: true,
    },
  ];

  const welcomeCoupon = await prisma.coupon.upsert({
    where: { code: coupons[0].code },
    update: {},
    create: coupons[0],
  });
  await prisma.coupon.upsert({ where: { code: coupons[1].code }, update: {}, create: coupons[1] });
  await prisma.coupon.upsert({ where: { code: coupons[2].code }, update: {}, create: coupons[2] });

  // 6. Seed historical orders for realistic analytics & verified-purchase reviews
  const existingOrderCount = await prisma.order.count();
  if (existingOrderCount === 0 && customerAddr) {
    const now = Date.now();
    const day = 86400000;
    const sampleOrders = [
      {
        orderNumber: 'SS-2026-1001',
        userId: customer.id,
        daysAgo: 24,
        status: OrderStatus.DELIVERED,
        paymentStatus: PaymentStatus.SUCCEEDED,
        items: [
          { slug: 'sora-anc-studio-headphones', qty: 1 },
          { slug: 'aalto-ceramic-table-lamp', qty: 1 },
        ],
        useCoupon: true,
      },
      {
        orderNumber: 'SS-2026-1002',
        userId: customer.id,
        daysAgo: 9,
        status: OrderStatus.SHIPPED,
        paymentStatus: PaymentStatus.SUCCEEDED,
        items: [{ slug: 'sable-electric-pourover-kettle', qty: 1 }],
        trackingNumber: '1Z999AA10123456784',
      },
      {
        orderNumber: 'SS-2026-1003',
        userId: extraCustomers[0].id,
        daysAgo: 18,
        status: OrderStatus.DELIVERED,
        paymentStatus: PaymentStatus.SUCCEEDED,
        items: [
          { slug: 'mono-65-mechanical-keyboard', qty: 1 },
          { slug: 'draft-brass-architect-lamp', qty: 1 },
        ],
      },
      {
        orderNumber: 'SS-2026-1004',
        userId: extraCustomers[1].id,
        daysAgo: 12,
        status: OrderStatus.DELIVERED,
        paymentStatus: PaymentStatus.SUCCEEDED,
        items: [
          { slug: 'meridian-steel-dress-watch', qty: 1 },
          { slug: 'cortina-tortoise-sunglasses', qty: 1 },
        ],
      },
      {
        orderNumber: 'SS-2026-1005',
        userId: extraCustomers[2].id,
        daysAgo: 5,
        status: OrderStatus.PROCESSING,
        paymentStatus: PaymentStatus.SUCCEEDED,
        items: [
          { slug: 'oatmeal-merino-crewneck-sweater', qty: 2 },
          { slug: 'field-canvas-chore-jacket', qty: 1 },
        ],
      },
      {
        orderNumber: 'SS-2026-1006',
        userId: extraCustomers[0].id,
        daysAgo: 2,
        status: OrderStatus.CONFIRMED,
        paymentStatus: PaymentStatus.SUCCEEDED,
        items: [
          { slug: 'siena-vegetable-tanned-tote', qty: 1 },
          { slug: 'kova-pebble-wireless-earbuds', qty: 1 },
        ],
      },
      {
        orderNumber: 'SS-2026-1007',
        userId: extraCustomers[1].id,
        daysAgo: 1,
        status: OrderStatus.PENDING,
        paymentStatus: PaymentStatus.PENDING,
        items: [{ slug: 'nordic-field-portable-speaker', qty: 1 }],
      },
    ];

    for (const o of sampleOrders) {
      const createdAt = new Date(now - o.daysAgo * day);
      let subtotal = 0;
      const itemCreates = o.items.map((entry) => {
        const prod = productsBySlug.get(entry.slug)!;
        const lineTotal = prod.price * entry.qty;
        subtotal += lineTotal;
        return {
          productId: prod.id,
          productName: prod.name,
          productSlug: prod.slug,
          sku: prod.sku,
          imageUrl: prod.image,
          unitPrice: prod.price,
          quantity: entry.qty,
          totalPrice: lineTotal,
        };
      });

      const discountAmount = o.useCoupon ? Number((subtotal * 0.1).toFixed(2)) : 0;
      const shippingCost = subtotal >= 150 ? 0 : 12;
      const taxAmount = Number(((subtotal - discountAmount) * 0.08).toFixed(2));
      const totalAmount = Number((subtotal - discountAmount + shippingCost + taxAmount).toFixed(2));

      const order = await prisma.order.create({
        data: {
          orderNumber: o.orderNumber,
          userId: o.userId,
          addressId: o.userId === customer.id ? customerAddr.id : null,
          shippingAddressSnapshot: {
            fullName: o.userId === customer.id ? 'Maya Lin' : 'Verified Customer',
            phone: '+1 (415) 555-0142',
            streetLine1: '742 Valencia Street',
            city: 'San Francisco',
            state: 'CA',
            postalCode: '94110',
            country: 'United States',
          },
          shippingMethod: subtotal >= 150 ? 'EXPRESS' : 'STANDARD',
          status: o.status,
          paymentStatus: o.paymentStatus,
          subtotal,
          discountAmount,
          shippingCost,
          taxAmount,
          totalAmount,
          couponId: o.useCoupon ? welcomeCoupon.id : null,
          couponCode: o.useCoupon ? welcomeCoupon.code : null,
          trackingNumber: o.trackingNumber ?? null,
          paidAt: o.paymentStatus === PaymentStatus.SUCCEEDED ? createdAt : null,
          shippedAt:
            o.status === OrderStatus.SHIPPED || o.status === OrderStatus.DELIVERED
              ? new Date(createdAt.getTime() + day * 2)
              : null,
          deliveredAt:
            o.status === OrderStatus.DELIVERED ? new Date(createdAt.getTime() + day * 5) : null,
          createdAt,
          items: { create: itemCreates },
          payments: {
            create: {
              stripePaymentIntentId: `pi_seed_${o.orderNumber.toLowerCase()}`,
              amount: totalAmount,
              currency: 'usd',
              status: o.paymentStatus,
              paymentMethodType: 'card',
              paidAt: o.paymentStatus === PaymentStatus.SUCCEEDED ? createdAt : null,
              createdAt,
            },
          },
        },
      });

      if (o.useCoupon) {
        await prisma.couponUsage.create({
          data: {
            couponId: welcomeCoupon.id,
            userId: o.userId,
            orderId: order.id,
            discountAmount,
            createdAt,
          },
        });
        await prisma.coupon.update({
          where: { id: welcomeCoupon.id },
          data: { usageCount: { increment: 1 } },
        });
      }

      if (o.paymentStatus === PaymentStatus.SUCCEEDED) {
        for (const item of itemCreates) {
          await prisma.product.update({
            where: { id: item.productId },
            data: { salesCount: { increment: item.quantity } },
          });
        }
      }
    }
  }

  // 7. Reviews & Rating Aggregation
  const seedReviews = [
    {
      slug: 'sora-anc-studio-headphones',
      userId: customer.id,
      rating: 5,
      title: 'Calm silence and studio-grade clarity',
      comment:
        'The anodized aluminum frame feels built to last a decade. Noise cancellation handles flights effortlessly without any cabin pressure feeling.',
      isVerifiedPurchase: true,
    },
    {
      slug: 'sora-anc-studio-headphones',
      userId: extraCustomers[0].id,
      rating: 5,
      title: 'Worth every penny',
      comment:
        'Battery life is genuinely absurd — charged twice in a full month of daily work calls and evening vinyl-style playlists.',
      isVerifiedPurchase: true,
    },
    {
      slug: 'aalto-ceramic-table-lamp',
      userId: customer.id,
      rating: 5,
      title: 'Transforms our reading corner',
      comment:
        'The unglazed stoneware texture catches daylight beautifully during the afternoon and casts a soft warm glow at night.',
      isVerifiedPurchase: true,
    },
    {
      slug: 'mono-65-mechanical-keyboard',
      userId: extraCustomers[0].id,
      rating: 5,
      title: 'Best typing feel I have owned',
      comment:
        'Solid aluminum heft with zero hollow ping. The terracotta accent caps match my walnut desk setup seamlessly.',
      isVerifiedPurchase: true,
    },
    {
      slug: 'meridian-steel-dress-watch',
      userId: extraCustomers[1].id,
      rating: 4,
      title: 'Timeless proportion',
      comment:
        'Slips neatly under a shirt cuff and the ivory dial is crisp in all lighting. Strap started slightly firm and softened in three days.',
      isVerifiedPurchase: true,
    },
    {
      slug: 'sable-electric-pourover-kettle',
      userId: extraCustomers[2].id,
      rating: 5,
      title: 'Consistent morning pour',
      comment:
        'Precise temperature hold and a perfectly balanced spout make morning V60 brews effortless.',
      isVerifiedPurchase: false,
    },
  ];

  for (const r of seedReviews) {
    const prod = productsBySlug.get(r.slug);
    if (!prod) continue;
    await prisma.review.upsert({
      where: { productId_userId: { productId: prod.id, userId: r.userId } },
      update: {},
      create: {
        productId: prod.id,
        userId: r.userId,
        rating: r.rating,
        title: r.title,
        comment: r.comment,
        isVerifiedPurchase: r.isVerifiedPurchase,
      },
    });
  }

  // Recalculate product rating aggregates from real Review rows
  const allProducts = await prisma.product.findMany({ select: { id: true } });
  for (const p of allProducts) {
    const agg = await prisma.review.aggregate({
      where: { productId: p.id },
      _avg: { rating: true },
      _count: { rating: true },
    });
    await prisma.product.update({
      where: { id: p.id },
      data: {
        averageRating: agg._avg.rating ? Number(agg._avg.rating.toFixed(2)) : 0,
        reviewCount: agg._count.rating,
      },
    });
  }

  // 8. Notifications
  const notifCount = await prisma.notification.count();
  if (notifCount === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: admin.id,
          type: NotificationType.INVENTORY,
          title: 'Low stock alert',
          message: 'Meridian Steel Dress Watch (5 units) and Nordic Field Speaker (6 units) are below threshold.',
          link: '/admin/products',
        },
        {
          userId: customer.id,
          type: NotificationType.ORDER,
          title: 'Order SS-2026-1002 shipped',
          message: 'Your Sable Electric Pour-Over Kettle is on its way via Express Courier.',
          link: '/account/orders',
        },
      ],
    });
  }

  console.log('Seed complete.');
  console.log(`  Admin:    ${adminEmail} / ${adminPassword}`);
  console.log(`  Customer: ${customerEmail} / ${customerPassword}`);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
