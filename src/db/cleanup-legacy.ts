import { disconnectPrisma, getPrisma, isDbConfigured } from "./prisma.js";

async function main() {
    if (!isDbConfigured()) {
        console.error("DATABASE_URL is not set — nothing to clean up.");
        process.exitCode = 1;
        return;
    }

    const prisma = getPrisma();
    const state = await prisma.$queryRaw<{ lots: string | null; lot_images: string | null }[]>`
        SELECT to_regclass('public.lots')::text AS lots,
               to_regclass('public.lot_images')::text AS lot_images`;

    if (!state[0]?.lots && !state[0]?.lot_images) {
        console.log("Legacy lots / lot_images tables are already absent.");
        return;
    }

    const counts = await prisma.$transaction(async (tx) => {
        const result: { lots: bigint; lot_images: bigint } = { lots: 0n, lot_images: 0n };

        if (state[0]?.lots) {
            const rows = await tx.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*) AS count FROM lots`;
            result.lots = rows[0]?.count ?? 0n;
        }
        if (state[0]?.lot_images) {
            const rows = await tx.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*) AS count FROM lot_images`;
            result.lot_images = rows[0]?.count ?? 0n;
        }

        if (result.lots > 0n || result.lot_images > 0n) {
            throw new Error(
                `Refusing to drop non-empty legacy tables: lots=${result.lots}, lot_images=${result.lot_images}`
            );
        }

        await tx.$executeRawUnsafe(
            'ALTER TABLE IF EXISTS "lot_images" DROP CONSTRAINT IF EXISTS "lot_images_lot_id_fkey"'
        );
        await tx.$executeRawUnsafe('DROP TABLE IF EXISTS "lot_images"');
        await tx.$executeRawUnsafe('DROP TABLE IF EXISTS "lots"');

        return result;
    });

    console.log(`Dropped empty legacy tables: lots=${counts.lots}, lot_images=${counts.lot_images}`);
}

main()
    .catch((error) => {
        console.error(error instanceof Error ? error.message : String(error));
        process.exitCode = 1;
    })
    .finally(disconnectPrisma);
