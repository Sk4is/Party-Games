import assert from 'node:assert/strict';
import { RARISIMO_CATEGORIES, RARISIMO_TIERS, type RarisimoCategoryId } from '../src/types/rarisimo';
import {
  generateValidatedPool,
  getRarisimoCatalogStats,
  pickNextRarisimoQuestion,
} from '../src/data/rarisimo/generator';

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function main() {
  const allCats = RARISIMO_CATEGORIES.map((c) => c.id);
  const stats = getRarisimoCatalogStats();
  const pool = generateValidatedPool(allCats, false);
  const familyPool = generateValidatedPool(allCats, true);

  console.log('=== CATALOG OVERVIEW ===');
  console.log('Total templates:', stats.totalTemplates);
  console.log('Total validated configurations:', pool.length);
  console.log('Family-friendly configurations:', familyPool.length);
  console.log('Complete universe configs:', stats.completeUniverseConfigurations);
  console.log('Categories:', stats.categoryCounts);

  assert.ok(pool.length >= 600, `Expected >= 600 validated questions, got ${pool.length}`);

  // Check zero contradictory popularity prompts
  const contraRe = /\b(muy\s+com[uú]n|m[aá]s\s+com[uú]n|muy\s+popular|m[aá]s\s+popular|muy\s+conocid|m[aá]s\s+conocid|muy\s+t[ií]pic|m[aá]s\s+t[ií]pic|muy\s+famos|m[aá]s\s+famos|mundialmente\s+famos|ic[oó]nic[oa]s?|m[aá]s\s+obvi)\b/i;
  const badPrompts = pool.filter((q) => contraRe.test(q.prompt));
  console.log('Contradictory prompts found:', badPrompts.length);
  if (badPrompts.length > 0) {
    console.log(badPrompts.map((q) => `  ${q.configKey}: ${q.prompt}`).join('\n'));
  }
  assert.equal(badPrompts.length, 0, 'Found contradictory popularity prompts!');

  // Check scoring bands & tier distribution across entire bank
  const tierCounts: Record<string, number> = {};
  let totalAnswers = 0;
  let multiRareQuestions = 0;
  let sumRarePerQ = 0;
  const topicCounts: Record<string, number> = {};

  for (const q of pool) {
    totalAnswers += q.answers.length;
    const topic = q.topicFamily ?? `cat:${q.category}`;
    topicCounts[topic] = (topicCounts[topic] ?? 0) + 1;

    const rares = q.answers.filter((a) => a.tier === 'RARISIMO');
    assert.ok(rares.length >= 1 && rares.length <= 3, `Bad rare count on ${q.configKey}: ${rares.length}`);
    sumRarePerQ += rares.length;
    if (rares.length > 1) multiRareQuestions++;

    for (const a of q.answers) {
      assert.equal(a.points, RARISIMO_TIERS[a.tier].points);
      tierCounts[a.tier] = (tierCounts[a.tier] ?? 0) + 1;
    }
  }

  console.log('\n=== RARITY & ANSWER UNIVERSE ===');
  console.log('Total curated answers:', totalAnswers);
  console.log('Avg answers per question:', (totalAnswers / pool.length).toFixed(1));
  console.log('Questions with multiple 100 m answers:', multiRareQuestions, `(${((multiRareQuestions / pool.length) * 100).toFixed(1)}%)`);
  console.log('Avg 100 m answers per question:', (sumRarePerQ / pool.length).toFixed(2));
  console.log('Tier distribution (answers):', tierCounts);
  console.log('Distinct topic families:', Object.keys(topicCounts).length);

  // Verify 1,200 simulated matches across varied round counts & seeds
  const roundCounts = [5, 7, 10, 15, 20];
  const TOTAL_MATCHES = 1200;
  let totalRoundsPlayed = 0;
  let exactRepeatsInMatch = 0;
  let semanticRepeatsInMatch = 0;
  let consecutiveCategoryRepeats = 0;
  let consecutiveTopicRepeats = 0;
  let periodicAppearances = 0;
  let islandAppearances = 0;
  let inventionAppearances = 0;
  let letterAppearances = 0;
  let templateDiversitySum = 0;

  const simCatCounts: Record<string, number> = {};
  const simTopicCounts: Record<string, number> = {};
  const simSeenConfigs = new Set<string>();
  const simTierFreq = { EVIDENTE: 0, CONOCIDA: 0, CURIOSA: 0, INUSUAL: 0, EXTRAORDINARIA: 0, RARISIMO: 0 };

  for (let m = 0; m < TOTAL_MATCHES; m++) {
    const rng = createSeededRng(10000 + m * 7919);
    const rounds = roundCounts[m % roundCounts.length];
    const usedConfigKeys = new Set<string>();
    const usedSemanticGroups = new Set<string>();
    const usedTemplates = new Set<string>();
    let recentTemplateIds: string[] = [];
    let recentCategories: RarisimoCategoryId[] = [];
    let recentTopicFamilies: string[] = [];
    let lastTemplateId: string | null = null;
    let lastCategory: RarisimoCategoryId | null = null;
    let lastTopicFamily: string | null = null;
    const categoryMatchCounts: Record<string, number> = {};

    for (let r = 0; r < rounds; r++) {
      const q = pickNextRarisimoQuestion({
        categories: allCats,
        familyFriendlyOnly: true,
        usedConfigKeys,
        usedSemanticGroups,
        lastTemplateId,
        lastCategory,
        lastTopicFamily,
        recentTemplateIds,
        recentCategories,
        recentTopicFamilies,
        categoryMatchCounts,
        rng,
      });
      assert.ok(q, `Selector returned null at match ${m} round ${r}`);

      if (usedConfigKeys.has(q.configKey)) exactRepeatsInMatch++;
      if (q.semanticGroup && usedSemanticGroups.has(q.semanticGroup)) semanticRepeatsInMatch++;
      if (lastCategory && lastCategory === q.category) consecutiveCategoryRepeats++;
      const topic = q.topicFamily ?? `cat:${q.category}`;
      if (lastTopicFamily && lastTopicFamily === topic) consecutiveTopicRepeats++;

      usedConfigKeys.add(q.configKey);
      simSeenConfigs.add(q.configKey);
      if (q.semanticGroup) usedSemanticGroups.add(q.semanticGroup);
      usedTemplates.add(q.templateId);

      simCatCounts[q.category] = (simCatCounts[q.category] ?? 0) + 1;
      simTopicCounts[topic] = (simTopicCounts[topic] ?? 0) + 1;
      if (topic === 'periodic-table') periodicAppearances++;
      if (topic === 'islands') islandAppearances++;
      if (topic === 'inventions') inventionAppearances++;
      if (topic.startsWith('by-letter:')) letterAppearances++;

      for (const a of q.answers) {
        simTierFreq[a.tier]++;
      }

      lastTemplateId = q.templateId;
      lastCategory = q.category;
      lastTopicFamily = topic;
      recentTemplateIds = [...recentTemplateIds.slice(-5), q.templateId];
      recentCategories = [...recentCategories.slice(-5), q.category];
      recentTopicFamilies = [...recentTopicFamilies.slice(-5), topic];
      categoryMatchCounts[q.category] = (categoryMatchCounts[q.category] ?? 0) + 1;
      totalRoundsPlayed++;
    }
    templateDiversitySum += usedTemplates.size / rounds;
  }

  // Test sequential cross-match room repetition (5 consecutive 10-round matches in one room)
  let roomCrossKeys: string[] = [];
  let roomCrossSem: string[] = [];
  let crossRepeatsAcross5Matches = 0;
  const seenAcross5 = new Set<string>();
  const crossRng = createSeededRng(424242);
  for (let m = 0; m < 5; m++) {
    const usedConfigKeys = new Set<string>();
    const usedSemanticGroups = new Set<string>();
    let recentTemplateIds: string[] = [];
    let recentCategories: RarisimoCategoryId[] = [];
    let recentTopicFamilies: string[] = [];
    let lastTemplateId: string | null = null;
    let lastCategory: RarisimoCategoryId | null = null;
    let lastTopicFamily: string | null = null;
    const categoryMatchCounts: Record<string, number> = {};
    for (let r = 0; r < 10; r++) {
      const q = pickNextRarisimoQuestion({
        categories: allCats,
        familyFriendlyOnly: true,
        usedConfigKeys,
        usedSemanticGroups,
        lastTemplateId,
        lastCategory,
        lastTopicFamily,
        recentTemplateIds,
        recentCategories,
        recentTopicFamilies,
        categoryMatchCounts,
        crossMatchRecentConfigKeys: new Set(roomCrossKeys),
        crossMatchRecentSemanticGroups: new Set(roomCrossSem),
        rng: crossRng,
      })!;
      if (seenAcross5.has(q.configKey)) crossRepeatsAcross5Matches++;
      seenAcross5.add(q.configKey);
      usedConfigKeys.add(q.configKey);
      if (q.semanticGroup) usedSemanticGroups.add(q.semanticGroup);
      roomCrossKeys = [...roomCrossKeys.filter((k) => k !== q.configKey), q.configKey].slice(-90);
      if (q.semanticGroup) {
        roomCrossSem = [...roomCrossSem.filter((g) => g !== q.semanticGroup), q.semanticGroup].slice(-60);
      }
      const topic = q.topicFamily ?? `cat:${q.category}`;
      lastTemplateId = q.templateId;
      lastCategory = q.category;
      lastTopicFamily = topic;
      recentTemplateIds = [...recentTemplateIds.slice(-5), q.templateId];
      recentCategories = [...recentCategories.slice(-5), q.category];
      recentTopicFamilies = [...recentTopicFamilies.slice(-5), topic];
      categoryMatchCounts[q.category] = (categoryMatchCounts[q.category] ?? 0) + 1;
    }
  }

  const catPct = Object.entries(simCatCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => [k, `${((v / totalRoundsPlayed) * 100).toFixed(2)}%`]);
  const maxCatShare = Math.max(...Object.values(simCatCounts)) / totalRoundsPlayed;
  const minCatShare = Math.min(...Object.values(simCatCounts)) / totalRoundsPlayed;

  console.log('\n=== 1,200-MATCH SIMULATION RESULTS ===');
  console.log('Total matches:', TOTAL_MATCHES, '| Total rounds:', totalRoundsPlayed);
  console.log('Exact repeats within match:', exactRepeatsInMatch);
  console.log('Semantic repeats within match:', semanticRepeatsInMatch);
  console.log('Consecutive category repeats:', consecutiveCategoryRepeats);
  console.log('Consecutive topic-family repeats:', consecutiveTopicRepeats);
  console.log('Cross-match repeats across 5 consecutive 10-round matches (50 Qs):', crossRepeatsAcross5Matches);
  console.log('Avg template diversity per match:', `${((templateDiversitySum / TOTAL_MATCHES) * 100).toFixed(2)}%`);
  console.log('Unique questions sampled across simulation:', `${simSeenConfigs.size}/${familyPool.length} (${((simSeenConfigs.size / familyPool.length) * 100).toFixed(1)}%)`);
  console.log('Category share distribution:', Object.fromEntries(catPct));
  console.log(`Category share spread: min ${(minCatShare * 100).toFixed(2)}% | max ${(maxCatShare * 100).toFixed(2)}%`);
  console.log('Narrow topic rates:');
  console.log(`  periodic-table: ${periodicAppearances} (${((periodicAppearances / totalRoundsPlayed) * 100).toFixed(2)}%)`);
  console.log(`  islands:        ${islandAppearances} (${((islandAppearances / totalRoundsPlayed) * 100).toFixed(2)}%)`);
  console.log(`  inventions:     ${inventionAppearances} (${((inventionAppearances / totalRoundsPlayed) * 100).toFixed(2)}%)`);
  console.log(`  by-letter:      ${letterAppearances} (${((letterAppearances / totalRoundsPlayed) * 100).toFixed(2)}%)`);

  // Sample 10 random 100 m answers to verify achievability
  console.log('\n=== SAMPLE 100 m ANSWERS (NEW EXPANSION) ===');
  const sample9 = pool.filter((q) => q.configKey.startsWith('c9_')).slice(0, 10);
  for (const q of sample9) {
    const rares = q.answers.filter((a) => a.tier === 'RARISIMO').map((a) => a.label);
    console.log(`  [${q.category}] ${q.prompt} => 100m: ${rares.join(', ')}`);
  }

  // Assertions
  assert.equal(exactRepeatsInMatch, 0, 'Must have ZERO exact repeats within a match');
  assert.equal(semanticRepeatsInMatch, 0, 'Must have ZERO semantic repeats within a match');
  assert.equal(consecutiveCategoryRepeats, 0, 'Must have ZERO consecutive category repeats');
  assert.equal(consecutiveTopicRepeats, 0, 'Must have ZERO consecutive topic-family repeats');
  assert.equal(crossRepeatsAcross5Matches, 0, 'Must have ZERO cross-match repeats across 5 consecutive 10-round matches');
  assert.ok(maxCatShare < 0.1, `Max category share must be <10%, got ${(maxCatShare * 100).toFixed(2)}%`);
  assert.ok(periodicAppearances / totalRoundsPlayed < 0.015, 'Periodic table share too high!');
  assert.ok(islandAppearances / totalRoundsPlayed < 0.01, 'Islands share too high!');

  console.log('\n✅ ALL 1,200-MATCH SIMULATION ASSERTIONS PASSED!');
}

main();
