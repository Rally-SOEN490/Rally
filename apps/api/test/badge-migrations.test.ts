// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { type BadgeDefinition, badgeCatalog } from "../src/modules/badges/catalog.ts";

// The API saves badgeCatalog into badge_types when it starts, but it never
// gives a new badge to users who already exist (#257). So each new badge key
// needs a migration, like these two:
//   20261018230000_add_sample_badges      adds the badge types
//   20261018230500_backfill_sample_badges gives them to existing users
// This test fails when a key is added to badgeCatalog without one.

type Migration = { name: string; sql: string };

const migrationsFolder = new URL("../prisma/migrations/", import.meta.url);
const migrations: Migration[] = readdirSync(migrationsFolder, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()
  .map((name) => ({
    name,
    sql: readFileSync(new URL(`${name}/migration.sql`, migrationsFolder), "utf8"),
  }));

const mentions = (sql: string, key: string) => sql.includes(`'${key}'`);
const addsBadgeTypes = (sql: string) => /insert\s+into\s+"badge_types"/i.test(sql);
const givesBadges = (sql: string) => /insert\s+into\s+"user_badges"/i.test(sql);
// A backfill that doesn't pick keys gives every auto-award badge that exists.
const picksKeys = (sql: string) => sql.includes(`"badge_types"."key"`);

// Returns a message for each badge that is missing a migration.
const findMissingMigrations = (catalog: readonly BadgeDefinition[], all: Migration[]) =>
  catalog.flatMap(({ key, autoAward }) => {
    const added = all.findIndex(({ sql }) => addsBadgeTypes(sql) && mentions(sql, key));
    if (added === -1) return [`'${key}': no migration adds it to badge_types`];
    if (!autoAward) return [];
    const givenToExistingUsers = all
      .slice(added)
      .some(({ sql }) => givesBadges(sql) && (!picksKeys(sql) || mentions(sql, key)));
    return givenToExistingUsers
      ? []
      : [`'${key}': no migration gives it to existing users (user_badges)`];
  });

const badge = (key: string, autoAward = true) => ({ ...badgeCatalog[0], key, autoAward });

describe("badge migrations", () => {
  test("every badge in badgeCatalog has a migration", () => {
    expect(findMissingMigrations(badgeCatalog, migrations)).toEqual([]);
  });

  test("catches a new badge that has no migration", () => {
    expect(findMissingMigrations([badge("ace")], migrations)).toEqual([
      "'ace': no migration adds it to badge_types",
    ]);
  });

  test("catches a new auto-award badge that isn't given to existing users", () => {
    const addsAce = {
      name: "20990101000000_add_ace_badge",
      sql: `INSERT INTO "badge_types" ("key") VALUES ('ace');`,
    };

    expect(findMissingMigrations([badge("ace")], [...migrations, addsAce])).toEqual([
      "'ace': no migration gives it to existing users (user_badges)",
    ]);
    expect(findMissingMigrations([badge("ace", false)], [...migrations, addsAce])).toEqual([]);
  });

  test("accepts a new badge with both migrations", () => {
    const addsAce = {
      name: "20990101000000_add_ace_badge",
      sql: `INSERT INTO "badge_types" ("key") VALUES ('ace');`,
    };
    const givesAce = {
      name: "20990101000100_backfill_ace_badge",
      sql: `INSERT INTO "user_badges" ("user_id", "badge_type_id")
            SELECT "users"."id", "badge_types"."id" FROM "users"
            JOIN "badge_types" ON "badge_types"."auto_award" = true
            WHERE "badge_types"."key" IN ('ace');`,
    };

    expect(findMissingMigrations([badge("ace")], [...migrations, addsAce, givesAce])).toEqual([]);
  });
});
