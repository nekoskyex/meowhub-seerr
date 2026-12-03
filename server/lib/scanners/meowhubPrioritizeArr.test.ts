// meowhub: "Use Radarr/Sonarr for Availability" (prioritizeRadarrSonarr).
// A media server scan (it alone passes a ratingKey or jellyfinMediaId) must not
// change status or create entries while the setting is on; Radarr/Sonarr scans must.
import { MediaStatus, MediaType } from '@server/constants/media';
import { getRepository } from '@server/datasource';
import Media from '@server/entity/Media';
import MediaRequest from '@server/entity/MediaRequest';
import Season from '@server/entity/Season';
import type { ProcessableSeason } from '@server/lib/scanners/baseScanner';
import BaseScanner from '@server/lib/scanners/baseScanner';
import { getSettings } from '@server/lib/settings';
import { setupTestDb } from '@server/test/db';
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';

mock.method(MediaRequest, 'sendNotification', async () => undefined);

setupTestDb();

class Harness extends BaseScanner<unknown> {
  public constructor() {
    super('meowhub Harness Scan');
  }

  public movieFromPlex(tmdbId: number, ratingKey: string): Promise<void> {
    return this.processMovie(tmdbId, { title: 'Movie', ratingKey });
  }

  public movieFromRadarr(tmdbId: number): Promise<void> {
    return this.processMovie(tmdbId, {
      title: 'Movie',
      serviceId: 0,
      externalServiceId: 900,
      hasFile: true,
    });
  }

  public showFromPlex(
    tmdbId: number,
    ratingKey: string,
    seasons: ProcessableSeason[]
  ): Promise<void> {
    return this.processShow(tmdbId, undefined, seasons, {
      title: 'Show',
      ratingKey,
    });
  }

  public showFromSonarr(
    tmdbId: number,
    seasons: ProcessableSeason[]
  ): Promise<void> {
    return this.processShow(tmdbId, undefined, seasons, {
      title: 'Show',
      serviceId: 0,
      externalServiceId: 901,
    });
  }
}

const FULL_SEASON_1: ProcessableSeason[] = [
  { seasonNumber: 1, episodes: 10, episodes4k: 0, totalEpisodes: 10 },
];

describe('meowhub: media server scans with Radarr/Sonarr deciding availability', () => {
  beforeEach(() => {
    const settings = getSettings();
    settings.radarr = [];
    settings.sonarr = [];
    settings.main.prioritizeRadarrSonarr = true;
  });

  afterEach(() => {
    getSettings().main.prioritizeRadarrSonarr = false;
  });

  it('does not create a movie Plex has but Radarr has not reported', async () => {
    await new Harness().movieFromPlex(8001, 'rk-8001');
    const found = await getRepository(Media).findOne({
      where: { tmdbId: 8001 },
    });
    assert.equal(found, null);
  });

  it('leaves a requested movie PROCESSING when Plex sees it, but records its ratingKey', async () => {
    await getRepository(Media).save(
      new Media({
        tmdbId: 8002,
        mediaType: MediaType.MOVIE,
        status: MediaStatus.PROCESSING,
      })
    );
    await new Harness().movieFromPlex(8002, 'rk-8002');
    const media = await getRepository(Media).findOneOrFail({
      where: { tmdbId: 8002 },
    });
    assert.equal(media.status, MediaStatus.PROCESSING);
    assert.equal(media.ratingKey, 'rk-8002');
  });

  it('marks a movie AVAILABLE when Radarr reports its file', async () => {
    await getRepository(Media).save(
      new Media({
        tmdbId: 8003,
        mediaType: MediaType.MOVIE,
        status: MediaStatus.PROCESSING,
      })
    );
    await new Harness().movieFromRadarr(8003);
    const media = await getRepository(Media).findOneOrFail({
      where: { tmdbId: 8003 },
    });
    assert.equal(media.status, MediaStatus.AVAILABLE);
  });

  it('does not create a show Plex has but Sonarr has not reported', async () => {
    await new Harness().showFromPlex(8004, 'rk-8004', FULL_SEASON_1);
    const found = await getRepository(Media).findOne({
      where: { tmdbId: 8004 },
    });
    assert.equal(found, null);
  });

  it('leaves a show and its season PROCESSING when Plex sees them, but records its ratingKey', async () => {
    await getRepository(Media).save(
      new Media({
        tmdbId: 8005,
        mediaType: MediaType.TV,
        status: MediaStatus.PROCESSING,
        seasons: [
          new Season({
            seasonNumber: 1,
            status: MediaStatus.PROCESSING,
            status4k: MediaStatus.UNKNOWN,
          }),
        ],
      })
    );
    await new Harness().showFromPlex(8005, 'rk-8005', FULL_SEASON_1);
    const media = await getRepository(Media).findOneOrFail({
      where: { tmdbId: 8005 },
      relations: ['seasons'],
    });
    assert.equal(media.status, MediaStatus.PROCESSING);
    assert.equal(media.seasons[0].status, MediaStatus.PROCESSING);
    assert.equal(media.ratingKey, 'rk-8005');
  });

  it('marks a show AVAILABLE when Sonarr reports the full season', async () => {
    await getRepository(Media).save(
      new Media({
        tmdbId: 8006,
        mediaType: MediaType.TV,
        status: MediaStatus.PROCESSING,
        seasons: [
          new Season({
            seasonNumber: 1,
            status: MediaStatus.PROCESSING,
            status4k: MediaStatus.UNKNOWN,
          }),
        ],
      })
    );
    await new Harness().showFromSonarr(8006, FULL_SEASON_1);
    const media = await getRepository(Media).findOneOrFail({
      where: { tmdbId: 8006 },
      relations: ['seasons'],
    });
    assert.equal(media.seasons[0].status, MediaStatus.AVAILABLE);
    assert.equal(media.status, MediaStatus.AVAILABLE);
  });

  it('with the setting off, Plex creates the movie as upstream does', async () => {
    getSettings().main.prioritizeRadarrSonarr = false;
    await new Harness().movieFromPlex(8007, 'rk-8007');
    const media = await getRepository(Media).findOneOrFail({
      where: { tmdbId: 8007 },
    });
    assert.equal(media.status, MediaStatus.AVAILABLE);
  });
});
