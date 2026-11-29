import { AppDataSource } from '../data-source';
import { seedCatalogAndInventory } from './catalog.seed';

async function main(): Promise<void> {
  await AppDataSource.initialize();
  try {
    const summary = await seedCatalogAndInventory({
      dataSource: AppDataSource,
    });
    console.log(
      `Seed de catálogo completado: ${summary.totalProcessed} productos (${summary.multiImageProducts} multi-imagen, ${summary.noImageProducts} sin imágenes).`,
    );
  } finally {
    await AppDataSource.destroy();
  }
}

void main();
