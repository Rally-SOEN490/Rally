// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Database } from "../../db.ts";
import { badgeCatalog } from "./catalog.ts";

// Saves the badge list from catalog.ts into the database, in one transaction.
// buildApp() runs it once when the API starts, so reading a profile never has to.
// It only updates badge types: giving a new badge type to users who already
// exist needs a migration (see the backfill_sample_badges migration).
// test/badge-migrations.test.ts fails when a new key has no migration.
export const syncBadgeCatalog = (db: Database) =>
  db.$transaction(
    badgeCatalog.map((badge) => {
      const fields = {
        name: badge.name,
        tier: badge.tier,
        description: badge.description,
        imageUrl: badge.image,
        autoAward: badge.autoAward,
      };
      return db.badgeType.upsert({
        where: { key: badge.key },
        update: fields,
        create: { key: badge.key, ...fields },
      });
    }),
  );
