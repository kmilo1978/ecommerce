import fs from "node:fs";
import path from "node:path";
import { CreateInventoryLevelInput, ExecArgs } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils";
import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  createApiKeysWorkflow,
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateStoresStep,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows";

type SeedVariant = {
  title: string;
  sku: string;
  option_value: string;
  color: string;
  price_usd: number;
  compare_at_price_usd: number | null;
  price_cop: number;
  compare_at_price_cop: number | null;
  discount_pct: number;
  simulated_inventory_qty: number;
  weight_grams: number;
};

type SeedProduct = {
  base_sku: string;
  handle: string;
  title: string;
  subtitle: string;
  description: string;
  category_handle: string;
  category_name: string;
  material: string;
  default_color: string;
  option_name: string;
  images: string[];
  variants: SeedVariant[];
  metadata: Record<string, unknown>;
};

type SeedCatalog = {
  categories: { handle: string; name: string; description: string }[];
  products: SeedProduct[];
};

const updateStoreCurrencies = createWorkflow(
  "update-aura-store-currencies",
  (input: {
    supported_currencies: { currency_code: string; is_default?: boolean }[];
    store_id: string;
  }) => {
    const normalizedInput = transform({ input }, (data) => ({
      selector: { id: data.input.store_id },
      update: {
        name: "Aura Jewelry - Joyería y Accesorios (Demo)",
        supported_currencies: data.input.supported_currencies.map((c) => ({
          currency_code: c.currency_code,
          is_default: c.is_default ?? false,
        })),
      },
    }));

    const stores = updateStoresStep(normalizedInput);
    return new WorkflowResponse(stores);
  }
);

export default async function seedAuraJewelry({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const link = container.resolve(ContainerRegistrationKeys.LINK);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const fulfillmentModuleService = container.resolve(Modules.FULFILLMENT);
  const salesChannelModuleService = container.resolve(Modules.SALES_CHANNEL);
  const storeModuleService = container.resolve(Modules.STORE);
  const productModuleService = container.resolve(Modules.PRODUCT);
  const regionModuleService = container.resolve(Modules.REGION);

  const seedFilePath = path.resolve(
    process.cwd(),
    "..",
    "data",
    "medusa_catalog_seed.json"
  );
  const hasSeedCatalog = fs.existsSync(seedFilePath);
  const catalog: SeedCatalog = hasSeedCatalog
    ? JSON.parse(fs.readFileSync(seedFilePath, "utf-8"))
    : { categories: [], products: [] };
  const backendUrl =
    process.env.MEDUSA_BACKEND_URL || "http://localhost:9000";

  logger.info("Iniciando configuración de tienda Aura Jewelry en Medusa v2...");
  const [store] = await storeModuleService.listStores();

  let defaultSalesChannel = await salesChannelModuleService.listSalesChannels({
    name: "Aura Jewelry Web & WhatsApp",
  });
  if (!defaultSalesChannel.length) {
    const existingDefault = await salesChannelModuleService.listSalesChannels({
      name: "Default Sales Channel",
    });
    if (existingDefault.length) {
      defaultSalesChannel = existingDefault;
    } else {
      const { result } = await createSalesChannelsWorkflow(container).run({
        input: {
          salesChannelsData: [{ name: "Aura Jewelry Web & WhatsApp" }],
        },
      });
      defaultSalesChannel = result;
    }
  }

  await updateStoreCurrencies(container).run({
    input: {
      store_id: store.id,
      supported_currencies: [
        { currency_code: "cop", is_default: true },
        { currency_code: "usd", is_default: false },
      ],
    },
  });

  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: {
        default_sales_channel_id: defaultSalesChannel[0].id,
      },
    },
  });

  // Región Colombia (COP)
  const existingRegions = await regionModuleService.listRegions({
    currency_code: "cop",
  });
  let region = existingRegions[0];
  if (!region) {
    const { result: regionResult } = await createRegionsWorkflow(container).run({
      input: {
        regions: [
          {
            name: "Colombia (Demo COP)",
            currency_code: "cop",
            countries: ["co"],
            payment_providers: ["pp_system_default"],
          },
        ],
      },
    });
    region = regionResult[0];

    try {
      await createTaxRegionsWorkflow(container).run({
        input: [{ country_code: "co", provider_id: "tp_system" }],
      });
    } catch {
      logger.info("Tax region CO ya existente, continuando.");
    }
  }

  // Bodega / Stock location
  const { data: existingLocations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name"],
  });
  let stockLocation = existingLocations.find((l: { name: string }) =>
    l.name.includes("Aura Jewelry")
  );
  if (!stockLocation) {
    const { result: locResult } = await createStockLocationsWorkflow(
      container
    ).run({
      input: {
        locations: [
          {
            name: "Bodega Aura Jewelry Bogotá (Demo)",
            address: {
              city: "Bogotá",
              country_code: "CO",
              address_1: "Zona Demo LocalRank",
            },
          },
        ],
      },
    });
    stockLocation = locResult[0];

    await updateStoresWorkflow(container).run({
      input: {
        selector: { id: store.id },
        update: { default_location_id: stockLocation.id },
      },
    });

    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: stockLocation.id },
      [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
    });

    const shippingProfiles = await fulfillmentModuleService.listShippingProfiles({
      type: "default",
    });
    let shippingProfile = shippingProfiles[0];
    if (!shippingProfile) {
      const { result } = await createShippingProfilesWorkflow(container).run({
        input: {
          data: [{ name: "Perfil Estándar Aura", type: "default" }],
        },
      });
      shippingProfile = result[0];
    }

    const fulfillmentSet = await fulfillmentModuleService.createFulfillmentSets({
      name: "Envíos Nacionales Colombia (Demo)",
      type: "shipping",
      service_zones: [
        {
          name: "Colombia",
          geo_zones: [{ country_code: "co", type: "country" }],
        },
      ],
    });

    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: stockLocation.id },
      [Modules.FULFILLMENT]: { fulfillment_set_id: fulfillmentSet.id },
    });

    await createShippingOptionsWorkflow(container).run({
      input: [
        {
          name: "Envío Estándar Nacional (Demo)",
          price_type: "flat",
          provider_id: "manual_manual",
          service_zone_id: fulfillmentSet.service_zones[0].id,
          shipping_profile_id: shippingProfile.id,
          type: {
            label: "Estándar",
            description: "Entrega estimada de 2 a 4 días hábiles (simulado).",
            code: "standard-co",
          },
          prices: [
            { currency_code: "cop", amount: 12000 },
            { region_id: region.id, amount: 12000 },
          ],
          rules: [
            { attribute: "enabled_in_store", value: "true", operator: "eq" },
            { attribute: "is_return", value: "false", operator: "eq" },
          ],
        },
        {
          name: "Envío Express 24h (Demo)",
          price_type: "flat",
          provider_id: "manual_manual",
          service_zone_id: fulfillmentSet.service_zones[0].id,
          shipping_profile_id: shippingProfile.id,
          type: {
            label: "Express",
            description: "Entrega prioritaria en ciudades principales (simulado).",
            code: "express-co",
          },
          prices: [
            { currency_code: "cop", amount: 22000 },
            { region_id: region.id, amount: 22000 },
          ],
          rules: [
            { attribute: "enabled_in_store", value: "true", operator: "eq" },
            { attribute: "is_return", value: "false", operator: "eq" },
          ],
        },
      ],
    });

    await linkSalesChannelsToStockLocationWorkflow(container).run({
      input: {
        id: stockLocation.id,
        add: [defaultSalesChannel[0].id],
      },
    });
  }

  // Publishable API Key
  const { data: apiKeys } = await query.graph({
    entity: "api_key",
    fields: ["id", "token", "type"],
    filters: { type: "publishable" },
  });
  let publishableKey = apiKeys?.[0];
  if (!publishableKey) {
    const { result } = await createApiKeysWorkflow(container).run({
      input: {
        api_keys: [
          {
            title: "Aura Jewelry Storefront & Lety Agent",
            type: "publishable",
            created_by: "",
          },
        ],
      },
    });
    publishableKey = result[0];
  }

  try {
    await linkSalesChannelsToApiKeyWorkflow(container).run({
      input: {
        id: publishableKey.id,
        add: [defaultSalesChannel[0].id],
      },
    });
  } catch {
    logger.info("Sales channel ya enlazado a Publishable API Key.");
  }

  const keyOutPath = path.resolve(process.cwd(), "..", "data", "publishable_key.txt");
  fs.writeFileSync(keyOutPath, publishableKey.token, "utf-8");

  // Categorías
  const existingCategories = await productModuleService.listProductCategories(
    {},
    { take: 50 }
  );
  const categoryMap = new Map<string, string>();
  for (const cat of existingCategories) {
    categoryMap.set(cat.handle, cat.id);
  }

  const categoriesToCreate = catalog.categories.filter(
    (c) => !categoryMap.has(c.handle)
  );
  if (categoriesToCreate.length) {
    const { result: createdCats } = await createProductCategoriesWorkflow(
      container
    ).run({
      input: {
        product_categories: categoriesToCreate.map((c) => ({
          name: c.name,
          handle: c.handle,
          description: c.description,
          is_active: true,
        })),
      },
    });
    for (const c of createdCats) {
      categoryMap.set(c.handle, c.id);
    }
  }

  // Productos
  const existingProducts = await productModuleService.listProducts(
    {},
    { take: 200 }
  );
  const existingHandles = new Set(existingProducts.map((p) => p.handle));

  const shippingProfiles = await fulfillmentModuleService.listShippingProfiles({
    type: "default",
  });
  const shippingProfileId = shippingProfiles[0].id;

  const productsToCreate = catalog.products.filter(
    (p) => !existingHandles.has(p.handle)
  );

  const skuToQty = new Map<string, number>();
  for (const p of catalog.products) {
    for (const v of p.variants) {
      skuToQty.set(v.sku, v.simulated_inventory_qty);
    }
  }

  if (productsToCreate.length) {
    await createProductsWorkflow(container).run({
      input: {
        products: productsToCreate.map((p) => {
          const optionValues = Array.from(
            new Set(p.variants.map((v) => v.option_value))
          );
          const categoryId = categoryMap.get(p.category_handle);
          const imageUrls = p.images.map((imgPath) => {
            const fname = path.basename(imgPath);
            return { url: `${backendUrl}/static-products/${fname}` };
          });

          return {
            title: p.title,
            subtitle: p.subtitle,
            description: p.description,
            handle: p.handle,
            weight: p.variants[0]?.weight_grams || 25,
            status: ProductStatus.PUBLISHED,
            shipping_profile_id: shippingProfileId,
            category_ids: categoryId ? [categoryId] : [],
            images: imageUrls,
            thumbnail: imageUrls[0]?.url,
            options: [{ title: p.option_name, values: optionValues }],
            variants: p.variants.map((v) => ({
              title: v.title,
              sku: v.sku,
              manage_inventory: true,
              allow_backorder: false,
              options: { [p.option_name]: v.option_value },
              prices: [
                { amount: v.price_cop, currency_code: "cop" },
                { amount: v.price_usd, currency_code: "usd" },
              ],
              metadata: {
                compare_at_price_cop: v.compare_at_price_cop,
                compare_at_price_usd: v.compare_at_price_usd,
                discount_pct: v.discount_pct,
                color: v.color,
                simulated_demo_data: true,
              },
            })),
            sales_channels: [{ id: defaultSalesChannel[0].id }],
            metadata: p.metadata,
          };
        }),
      },
    });
    logger.info(`Importados ${productsToCreate.length} productos de Aura Jewelry.`);
  } else {
    logger.info("Todos los productos del catálogo ya estaban importados.");
  }

  // Niveles de inventario simulados
  const { data: inventoryItems } = await query.graph({
    entity: "inventory_item",
    fields: ["id", "sku", "location_levels.id", "location_levels.location_id"],
  });

  const levelsToCreate: CreateInventoryLevelInput[] = [];
  for (const item of inventoryItems as {
    id: string;
    sku: string | null;
    location_levels?: { id: string; location_id: string }[];
  }[]) {
    const alreadyHasLevel = item.location_levels?.some(
      (lvl) => lvl.location_id === stockLocation.id
    );
    if (!alreadyHasLevel && item.sku && skuToQty.has(item.sku)) {
      levelsToCreate.push({
        location_id: stockLocation.id,
        inventory_item_id: item.id,
        stocked_quantity: skuToQty.get(item.sku)!,
      });
    }
  }

  if (levelsToCreate.length) {
    await createInventoryLevelsWorkflow(container).run({
      input: { inventory_levels: levelsToCreate },
    });
    logger.info(`Creados ${levelsToCreate.length} niveles de inventario simulados.`);
  }

  if (!hasSeedCatalog) {
    logger.info(
      "Tienda base inicializada sin productos (no se encontró data/medusa_catalog_seed.json). Importa tu catálogo desde /admin o scripts/transform_catalog.py."
    );
  }

  logger.info(
    `Aura Jewelry seed completado. Publishable API Key: ${publishableKey.token}`
  );
}
