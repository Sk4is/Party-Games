import { HOM_METADATA_CATALOG } from '../src/data/hitOMiss/catalog';
import {
  hitOMissItunesMatcher,
  selectSample20Songs,
  validatePreviewUrl,
} from '../server/hitOMissItunesMatcher';

async function main() {
  const args = process.argv.slice(2);
  const runAll = args.includes('--all');
  const runReview = args.includes('--review');
  const runValidate = args.includes('--validate-previews');
  const validateInline = args.includes('--validate');
  const force = args.includes('--force');
  const limitArg = args.find((a) => a.startsWith('--limit='));
  const maxItems = limitArg ? Math.max(1, Math.floor(Number(limitArg.slice('--limit='.length)))) : Infinity;

  if (runReview) {
    const targets = hitOMissItunesMatcher
      .getAllRecords('ALL')
      .filter((r) => r.reviewStatus !== 'MANUAL_OVERRIDE')
      .filter((r) => r.status === 'NO_MATCH' || r.reviewStatus === 'AMBIGUOUS' || Boolean(r.lastError));

    console.log(`Running multi-strategy iTunes recovery on ${targets.length} unmatched/ambiguous entries...\n`);
    let recovered = 0;
    for (let i = 0; i < targets.length; i += 1) {
      const target = targets[i];
      try {
        const rec = await hitOMissItunesMatcher.resolveSongWithStrategies(target.songId, force);
        if (!rec) continue;
        if (rec.status !== 'NO_MATCH' && target.status === 'NO_MATCH') {
          recovered += 1;
        }
        console.log(
          `[${i + 1}/${targets.length}] ${rec.catalogArtist} — ${rec.catalogTitle} => ${rec.status} | ${rec.reviewStatus} | conf=${rec.confidence} | sf=${rec.storefront ?? '-'} | strategy=${rec.searchStrategy ?? '-'} | id=${rec.trackId} | matched="${rec.matchedArtistName ?? '-'} — ${rec.matchedTrackName ?? '-'}" (${rec.itunesReleaseYear ?? '-'}) | album="${rec.matchedCollectionName ?? '-'}"${rec.unresolvedReason ? ` | reason="${rec.unresolvedReason}"` : ''}`
        );
      } catch (err: any) {
        console.error(`[${i + 1}/${targets.length}] ERROR ${target.catalogArtist} — ${target.catalogTitle}:`, err?.message || err);
      }
    }
    console.log(`\nRecovered ${recovered} additional match(es) from ${targets.length} reviewed.`);
    console.log('=== SUMMARY ===');
    console.log(JSON.stringify(hitOMissItunesMatcher.getDiagnosticsSummary(), null, 2));
    return;
  }

  if (runValidate) {
    const validateAll = args.includes('--all');
    const onlyUntested = args.includes('--only-untested');
    console.log(`Validating iTunes preview URLs (${validateAll ? 'all matched' : 'up to 25 sample'}${onlyUntested ? ', untested only' : ''}) via HEAD / Range GET (no audio download/cache)...\n`);
    const result = await hitOMissItunesMatcher.validatePreviewBatch({
      sampleSize: 25,
      validateAll,
      onlyUntested,
      onProgress: (done, total, rec) => {
        const v = rec.previewValidation;
        console.log(
          `[${done}/${total}] ${rec.catalogArtist} — ${rec.catalogTitle} => ${v?.status} | HTTP=${v?.httpStatus ?? '-'} | MIME=${v?.contentType ?? '-'} | bytes=${v?.contentLength ?? '-'} | acceptRanges=${v?.acceptRanges ?? '-'} | 10s=${v?.supportsTenSecExcerpt} | CORS=${v?.corsAllowOrigin ?? 'MISSING'} | note="${v?.note ?? ''}"`
        );
      },
    });
    console.log('\n=== PREVIEW VALIDATION RESULT ===');
    console.log(JSON.stringify(result, null, 2));
    console.log('=== SUMMARY ===');
    console.log(JSON.stringify(hitOMissItunesMatcher.getDiagnosticsSummary(), null, 2));
    return;
  }

  if (runAll) {
    const existingMap = new Map(hitOMissItunesMatcher.getAllRecords('ALL').map((r) => [r.songId, r]));
    const queued = HOM_METADATA_CATALOG.filter((song) => {
      const existing = existingMap.get(song.id);
      if (force) return !existing || existing.reviewStatus !== 'MANUAL_OVERRIDE';
      return !existing || Boolean(existing.lastError);
    });
    const batch = Number.isFinite(maxItems) ? queued.slice(0, maxItems) : queued;

    console.log(
      `Starting resumable multi-strategy iTunes match: ${batch.length} queued this run (${queued.length} total unprocessed of ${HOM_METADATA_CATALOG.length}, preserving ${existingMap.size} existing records, validateInline=${validateInline})...`
    );
    let processed = 0;
    let rateLimited = 0;

    for (const song of batch) {
      try {
        const rec = await hitOMissItunesMatcher.resolveSongWithStrategies(song.id, force);
        if (rec && validateInline && rec.status === 'MATCHED_WITH_PREVIEW' && rec.previewUrl) {
          const v = await validatePreviewUrl(rec.previewUrl);
          // Re-persist with inline HTTP validation result
          const storeData = (hitOMissItunesMatcher as any).matches as Map<string, any>;
          storeData.set(song.id, { ...rec, previewValidation: v, authorizedForTriviaPlayback: false });
          (hitOMissItunesMatcher as any).saveStore();
          rec.previewValidation = v;
        }
        processed += 1;
        if (rec) {
          console.log(
            `[${processed}/${batch.length}] ${song.decade} | ${song.artist} — ${song.title} => ${rec.status} (${rec.reviewStatus}, conf=${rec.confidence}, sf=${rec.storefront ?? '-'}, strat=${rec.searchStrategy ?? '-'}, id=${rec.trackId}, yr=${rec.itunesReleaseYear ?? '-'}${validateInline && rec.previewValidation ? `, http=${rec.previewValidation.httpStatus}/${rec.previewValidation.contentType}` : ''})`
          );
        }
        rateLimited = 0;
      } catch (err: any) {
        if (err?.httpStatus === 429) {
          rateLimited += 1;
          const waitSec = Math.min(60, 15 * 2 ** (rateLimited - 1));
          console.warn(`HTTP 429 on ${song.artist} — ${song.title}. Backing off ${waitSec}s...`);
          if (rateLimited >= 3) {
            console.error('Too many HTTP 429 responses; stopping cleanly so progress can resume.');
            break;
          }
          await new Promise((r) => setTimeout(r, waitSec * 1000));
        } else {
          console.error(`Error on ${song.artist} — ${song.title}:`, err?.message || err);
        }
      }
    }

    console.log('\n=== SUMMARY ===');
    console.log(JSON.stringify(hitOMissItunesMatcher.getDiagnosticsSummary(), null, 2));
    return;
  }

  // Default: test 20 representative songs across all 5 decades
  const sample = selectSample20Songs(HOM_METADATA_CATALOG);
  console.log(`Testing ${sample.length} representative songs across 5 decades against iTunes Search ES (country=ES, media=music, entity=song, limit=10)...\n`);

  const rows: Array<Record<string, unknown>> = [];
  for (let i = 0; i < sample.length; i += 1) {
    const song = sample[i];
    try {
      const rec = await hitOMissItunesMatcher.matchSingleSong(song.id, true);
      if (!rec) continue;
      rows.push({
        '#': i + 1,
        decade: song.decade,
        catalog: `${song.artist} — ${song.title} (${song.year})`,
        status: rec.status,
        review: rec.reviewStatus,
        trackId: rec.trackId,
        matched: rec.matchedTrackName ? `${rec.matchedArtistName} — ${rec.matchedTrackName}` : null,
        collection: rec.matchedCollectionName,
        itunesYear: rec.itunesReleaseYear,
        reissue: rec.reissueDetected,
        previewUrlPresent: rec.previewUrlPresent,
        confidence: rec.confidence,
      });
      console.log(
        `[${i + 1}/${sample.length}] ${song.decade} | ${song.artist} — ${song.title} (${song.year}) => ${rec.status} | ${rec.reviewStatus} | conf=${rec.confidence} | id=${rec.trackId} | matched="${rec.matchedArtistName ?? '-'} — ${rec.matchedTrackName ?? '-'}" (${rec.itunesReleaseYear ?? '-'}) | album="${rec.matchedCollectionName ?? '-'}"`
      );
    } catch (err: any) {
      console.error(`[${i + 1}/${sample.length}] FAIL ${song.artist} — ${song.title}:`, err?.message || err);
    }
  }

  console.log('\n=== 20-SONG DIAGNOSTICS SUMMARY ===');
  console.log(JSON.stringify(hitOMissItunesMatcher.getDiagnosticsSummary(), null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
