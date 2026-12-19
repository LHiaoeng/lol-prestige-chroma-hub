import {
  communityDragonChampionUrl,
  communityDragonDataUrl,
} from "../domain/communitydragon-url";
import {
  projectPbeChampionNames,
  projectPbeChromaDiff,
  projectPbeEmoteDiff,
  projectPbeIdDiff,
  projectPbeSkinDiff,
  projectPbeUniverseDiff,
  type RuntimePbeAdditionsStream,
  type RuntimePbeModuleItems,
} from "../domain/pbe-additions";
import {
  projectChampionSkinListItems,
  resolveRuntimeSkinTarget,
  projectUniverseReferenceGroups,
  projectSkinlineReferenceItems,
  type RuntimeSkinReferenceGroup,
  type RuntimeSkinReferenceItem,
} from "../domain/skin-reference-projection";
import {
  projectTftCompanions,
  type TftCompanion,
} from "../domain/tft-companions";
import { projectTftArenas, type TftArena } from "../domain/tft-arenas";
import {
  indexTftCosmeticFeatureTags,
  projectTftCosmetics,
  type TftCosmetic,
  type TftCosmeticCatalog,
  type TftCosmeticFeatureTag,
  type TftFeatureCatalog,
} from "../domain/tft-cosmetics";
import {
  CommunityDragonRuntimeError,
  normalizeRuntimeOptions,
  parseRuntimeEmoteCollection,
  parseRuntimeEntity,
  parseRuntimeList,
  parseRuntimeNexusFinisherCollection,
  parseRuntimeSkinBorderCollection,
  parseRuntimeSkinCollection,
  parseRuntimeSummonerIconCollection,
  parseRuntimeWardSkinCollection,
  parseRuntimeWardSkinSets,
  type CommunityDragonLocale,
  type RuntimeChannel,
  type RuntimeChampion,
  type RuntimeChampionSummary,
  type RuntimeEmote,
  type RuntimeEntity,
  type RuntimeEntityKind,
  type RuntimeList,
  type RuntimeListKind,
  type RuntimeNexusFinisher,
  type RuntimeSkin,
  type RuntimeSkinBorder,
  type RuntimeSkinline,
  type RuntimeSummonerIcon,
  type RuntimeUniverse,
  type RuntimeWardSkin,
} from "../domain/communitydragon-runtime";

export type RuntimeFetcher = (
  input: string,
  init?: RequestInit,
) => Promise<Response>;

export interface RuntimeRequestOptions {
  readonly locale: CommunityDragonLocale;
  readonly channel?: RuntimeChannel;
  readonly signal?: AbortSignal;
  readonly championId?: number;
}

export interface CommunityDragonRuntime {
  listTftArenas(options: RuntimeRequestOptions): Promise<readonly TftArena[]>;
  listTftCosmeticCatalog?(
    catalog: TftCosmeticCatalog,
    options: RuntimeRequestOptions,
  ): Promise<readonly TftCosmetic[]>;
  listTftCosmeticFeatureTags?(
    catalog: TftFeatureCatalog,
    options: RuntimeRequestOptions,
  ): Promise<ReadonlyMap<string, readonly TftCosmeticFeatureTag[]>>;
  listTftCompanions(
    options: RuntimeRequestOptions,
  ): Promise<readonly TftCompanion[]>;
  listSkinCatalog(options: RuntimeRequestOptions): Promise<{
    readonly skins: readonly RuntimeSkin[];
    readonly champions: readonly RuntimeChampionSummary[];
  }>;
  list(
    kind: RuntimeListKind,
    options: RuntimeRequestOptions,
  ): Promise<RuntimeList>;
  get(
    kind: RuntimeEntityKind,
    id: number,
    options: RuntimeRequestOptions,
  ): Promise<RuntimeEntity>;
  listSkinlineSkins(
    skinlineId: number,
    options: RuntimeRequestOptions,
  ): Promise<readonly RuntimeSkinReferenceItem[]>;
  listUniverseSkins?(
    universeId: number,
    skinlineIds: readonly number[],
    options: RuntimeRequestOptions,
  ): Promise<readonly RuntimeSkinReferenceGroup[]>;
  getPbeAdditionsStream?(
    options: RuntimeRequestOptions,
  ): RuntimePbeAdditionsStream;
}

interface CacheEntry {
  readonly controller: AbortController;
  readonly consumers: Set<symbol>;
  readonly promise: Promise<unknown>;
  settled: boolean;
}

const DEFAULT_CHANNEL: RuntimeChannel = "pbe";
const REQUEST_TIMEOUT_MS = 12_000;
const MAX_TRANSIENT_RETRIES = 1;
const RETRY_DELAY_MS = 400;

function delayWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.reject(abortError());
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

async function fetchWithTimeoutAndRetry(
  fetcher: RuntimeFetcher,
  url: string,
  parentSignal: AbortSignal,
  maxRetries: number,
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    if (parentSignal.aborted) throw abortError();
    const timeoutController = new AbortController();
    const signal = typeof AbortSignal.any === "function"
      ? AbortSignal.any([parentSignal, timeoutController.signal])
      : timeoutController.signal;
    const onParentAbort = () => timeoutController.abort();
    if (signal === timeoutController.signal) {
      parentSignal.addEventListener("abort", onParentAbort, { once: true });
    }
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      timeoutController.abort();
    }, REQUEST_TIMEOUT_MS);
    try {
      const response = await fetcher(url, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal,
      });
      if (response.status >= 500 && attempt < maxRetries) {
        void response.body?.cancel();
        await delayWithAbort(RETRY_DELAY_MS, parentSignal);
        continue;
      }
      return response;
    } catch (error) {
      if (parentSignal.aborted && !timedOut) throw abortError();
      lastError = error;
      if (attempt < maxRetries) {
        await delayWithAbort(RETRY_DELAY_MS, parentSignal);
        continue;
      }
      throw new CommunityDragonRuntimeError(
        "network",
        timedOut
          ? `CommunityDragon request timed out: ${url}`
          : `CommunityDragon request failed: ${url}`,
        { url, cause: lastError },
      );
    } finally {
      clearTimeout(timer);
      if (signal === timeoutController.signal) {
        parentSignal.removeEventListener("abort", onParentAbort);
      }
    }
  }
  throw new CommunityDragonRuntimeError(
    "network",
    `CommunityDragon request failed: ${url}`,
    { url, cause: lastError },
  );
}

function abortError(): CommunityDragonRuntimeError {
  return new CommunityDragonRuntimeError(
    "aborted",
    "CommunityDragon request was cancelled",
  );
}

export function createCommunityDragonRuntime(
  fetcher: RuntimeFetcher = fetch,
) {
  const completed = new Map<string, unknown>();
  const resilientFetcher: RuntimeFetcher = (input, init) =>
    fetchWithTimeoutAndRetry(fetcher, input, init?.signal ?? new AbortController().signal, fetcher === fetch ? MAX_TRANSIENT_RETRIES : 0);
  const inFlight = new Map<string, CacheEntry>();

  function validateOptions(
    options: RuntimeRequestOptions,
  ): Required<Pick<RuntimeRequestOptions, "locale" | "channel">> &
    Pick<RuntimeRequestOptions, "signal" | "championId"> {
    const normalized = normalizeRuntimeOptions({
      locale: options.locale,
      channel: options.channel ?? DEFAULT_CHANNEL,
      championId: options.championId,
    });
    return {
      locale: normalized.locale,
      channel: normalized.channel,
      signal: options.signal,
      championId: normalized.championId,
    };
  }

  async function request<T>(
    key: string,
    url: string,
    options: RuntimeRequestOptions,
    parse: (value: unknown) => T,
  ): Promise<T> {
    const signal = options.signal;
    if (signal?.aborted) throw abortError();
    const cached = completed.get(key);
    if (cached !== undefined) return cached as T;

    let entry = inFlight.get(key);
    if (!entry) {
      const controller = new AbortController();
      const promise = (async () => {
        let response: Response;
        try {
          response = await resilientFetcher(url, {
            credentials: "omit",
            referrerPolicy: "no-referrer",
            signal: controller.signal,
          });
        } catch (error) {
          if (error instanceof CommunityDragonRuntimeError) throw error;
          if (controller.signal.aborted) throw abortError();
          throw new CommunityDragonRuntimeError(
            "network",
            `CommunityDragon request failed: ${url}`,
            { url, cause: error },
          );
        }
        if (response.status === 404)
          throw new CommunityDragonRuntimeError(
            "not-found",
            `CommunityDragon resource was not found: ${url}`,
            { status: 404, url },
          );
        if (!response.ok)
          throw new CommunityDragonRuntimeError(
            "http",
            `CommunityDragon returned HTTP ${response.status}: ${url}`,
            { status: response.status, url },
          );
        let value: unknown;
        try {
          value = await response.json();
        } catch (error) {
          throw new CommunityDragonRuntimeError(
            "schema",
            `CommunityDragon returned invalid JSON: ${url}`,
            { url, cause: error },
          );
        }
        try {
          return parse(value);
        } catch (error) {
          if (error instanceof CommunityDragonRuntimeError) throw error;
          throw new CommunityDragonRuntimeError(
            "schema",
            `CommunityDragon payload failed validation: ${url}`,
            { url, cause: error },
          );
        }
      })();
      entry = { controller, consumers: new Set(), promise, settled: false };
      inFlight.set(key, entry);
      void promise
        .then(
          (value) => completed.set(key, value),
          () => undefined,
        )
        .finally(() => {
          entry!.settled = true;
          inFlight.delete(key);
        });
    }

    const current = entry;
    const token = Symbol(key);
    current.consumers.add(token);
    return new Promise<T>((resolve, reject) => {
      let finished = false;
      const cleanup = () => {
        if (signal) signal.removeEventListener("abort", onAbort);
        current.consumers.delete(token);
      };
      const onAbort = () => {
        if (finished) return;
        finished = true;
        cleanup();
        if (!current.settled && current.consumers.size === 0)
          current.controller.abort();
        reject(abortError());
      };
      if (signal) signal.addEventListener("abort", onAbort, { once: true });
      void current.promise.then(
        (value) => {
          if (finished) return;
          finished = true;
          cleanup();
          resolve(value as T);
        },
        (error: unknown) => {
          if (finished) return;
          finished = true;
          cleanup();
          reject(error);
        },
      );
    });
  }

  function list(
    kind: RuntimeListKind,
    input: RuntimeRequestOptions,
  ): Promise<RuntimeList> {
    const options = validateOptions(input);
    const path =
      kind === "champions" ? "champion-summary.json" : `${kind}.json`;
    const url = communityDragonDataUrl(path, options.locale, options.channel);
    const key = `${options.channel}:${options.locale}:list:${kind}`;
    return request(key, url, options, (value) =>
      parseRuntimeList(kind, value, options),
    );
  }

  function listTftCompanions(
    input: RuntimeRequestOptions,
  ): Promise<readonly TftCompanion[]> {
    const options = validateOptions(input);
    const url = communityDragonDataUrl(
      "companions.json",
      options.locale,
      options.channel,
    );
    const key = `${options.channel}:${options.locale}:tft-companions`;
    return request(key, url, options, (value) =>
      projectTftCompanions(value, options.locale, options.channel),
    );
  }

  function listTftArenas(input: RuntimeRequestOptions): Promise<readonly TftArena[]> {
    const options = validateOptions(input);
    const url = communityDragonDataUrl("tftmapskins.json", options.locale, options.channel);
    const key = `${options.channel}:${options.locale}:tft-arenas`;
    return request(key, url, options, (value) => projectTftArenas(value, options.channel));
  }

  function listTftCosmeticCatalog(
    catalog: TftCosmeticCatalog,
    input: RuntimeRequestOptions,
  ): Promise<readonly TftCosmetic[]> {
    const options = validateOptions(input);
    const file = catalog === "booms" ? "tftdamageskins.json" : "tftzoomskins.json";
    const url = communityDragonDataUrl(file, options.locale, options.channel);
    const key = options.channel + ":" + options.locale + ":tft-cosmetics:" + catalog;
    return request(key, url, options, (value) =>
      projectTftCosmetics(value, catalog, options.channel),
    );
  }

  async function listTftCosmeticFeatureTags(
    catalog: TftFeatureCatalog,
    input: RuntimeRequestOptions,
  ): Promise<ReadonlyMap<string, readonly TftCosmeticFeatureTag[]>> {
    const options = validateOptions(input);
    const contentsUrl = communityDragonDataUrl(
      "tftcontentdata.json",
      "default",
      options.channel,
    );
    const displayTagsUrl = communityDragonDataUrl(
      "tftdisplaytags.json",
      options.locale,
      options.channel,
    );
    const parseArray = (value: unknown) => {
      if (!Array.isArray(value))
        throw new Error("TFT metadata collection must be an array");
      return value;
    };
    const [contents, displayTags] = await Promise.all([
      request(
        options.channel + ":default:tft-content-data",
        contentsUrl,
        options,
        parseArray,
      ),
      request(
        options.channel + ":" + options.locale + ":tft-display-tags",
        displayTagsUrl,
        options,
        parseArray,
      ),
    ]);
    return indexTftCosmeticFeatureTags(contents, displayTags, catalog, options.channel);
  }

  function get(
    kind: RuntimeEntityKind,
    id: number,
    input: RuntimeRequestOptions,
  ): Promise<RuntimeEntity> {
    const options = validateOptions(input);
    if (!Number.isSafeInteger(id) || id <= 0)
      return Promise.reject(
        new CommunityDragonRuntimeError(
          "invalid-request",
          "Entity ID must be a positive safe integer",
        ),
      );
    if (
      kind === "skin" &&
      (!Number.isSafeInteger(options.championId) ||
        (options.championId ?? 0) <= 0)
    )
      return Promise.reject(
        new CommunityDragonRuntimeError(
          "invalid-request",
          "Skin details require a positive champion hint",
        ),
      );
    if (kind === "skinline" || kind === "universe") {
      const listKind = kind === "skinline" ? "skinlines" : "universes";
      const url = communityDragonDataUrl(
        `${listKind}.json`,
        options.locale,
        options.channel,
      );
      const key = `${options.channel}:${options.locale}:entity:${kind}:${id}`;
      return request(key, url, options, (value) =>
        parseRuntimeEntity(kind, id, value, options),
      );
    }

    const championId = kind === "skin" ? options.championId! : id;
    const url = communityDragonChampionUrl(
      String(championId),
      options.locale === "zh_cn" ? "zh" : "en",
      options.channel,
    );
    if (kind === "skin") {
      const key = `${options.channel}:${options.locale}:champion-resource:${championId}`;
      return request<RuntimeChampion>(key, url, options, (value) =>
        parseRuntimeEntity("champion", championId, value, {
          ...options,
        }) as RuntimeChampion,
      ).then((champion) => {
        const skin = resolveRuntimeSkinTarget(
          champion.skins as readonly RuntimeSkin[], id,
        );
        if (!skin)
          throw new CommunityDragonRuntimeError(
            "not-found",
            `Skin ${id} was not found for champion ${championId}`,
          );
        return {
          ...skin,
          championName: champion.name,
          championTitle: champion.title,
          championShortBio: champion.shortBio,
          championSkinReleaseOrder: projectChampionSkinListItems(
            championId,
            champion.skins,
          ).map(({ id: skinId, name }) => ({ id: skinId, name: name ?? `#${skinId}` })),
        };
      });
    }
    const key = `${options.channel}:${options.locale}:entity:${kind}:${id}:${options.championId ?? ""}`;
    return request(key, url, options, (value) =>
      parseRuntimeEntity(kind, id, value, options),
    );
  }

  function listSkinCollection(
    input: RuntimeRequestOptions,
  ): Promise<readonly RuntimeSkin[]> {
    const options = validateOptions(input);
    const url = communityDragonDataUrl(
      "skins.json",
      options.locale,
      options.channel,
    );
    const key = `${options.channel}:${options.locale}:skin-collection`;
    return request(key, url, options, (value) =>
      parseRuntimeSkinCollection(value, options),
    );
  }

  async function listSkinCatalog(input: RuntimeRequestOptions) {
    const [skins, champions] = await Promise.all([
      listSkinCollection(input),
      list("champions", input),
    ]);
    return {
      skins,
      champions: champions.filter(
        (item): item is RuntimeChampionSummary => item.kind === "champion",
      ),
    };
  }

  function listSummonerIconCollection(
    input: RuntimeRequestOptions,
  ): Promise<readonly RuntimeSummonerIcon[]> {
    const options = validateOptions(input);
    const url = communityDragonDataUrl(
      "summoner-icons.json",
      options.locale,
      options.channel,
    );
    const key = `${options.channel}:${options.locale}:summoner-icon-collection`;
    return request(key, url, options, (value) =>
      parseRuntimeSummonerIconCollection(value, options),
    );
  }

  function listEmoteCollection(
    input: RuntimeRequestOptions,
  ): Promise<readonly RuntimeEmote[]> {
    const options = validateOptions(input);
    const url = communityDragonDataUrl(
      "summoner-emotes.json",
      options.locale,
      options.channel,
    );
    const key = `${options.channel}:${options.locale}:emote-collection`;
    return request(key, url, options, (value) =>
      parseRuntimeEmoteCollection(value, options),
    );
  }

  function listSkinBorderCollection(
    input: RuntimeRequestOptions,
  ): Promise<readonly RuntimeSkinBorder[]> {
    const options = validateOptions(input);
    const url = communityDragonDataUrl(
      "skinborders.json",
      options.locale,
      options.channel,
    );
    const key = `${options.channel}:${options.locale}:skin-border-collection`;
    return request(key, url, options, (value) =>
      parseRuntimeSkinBorderCollection(value, options),
    );
  }

  function listWardSkinCollection(
    input: RuntimeRequestOptions,
  ): Promise<readonly RuntimeWardSkin[]> {
    const options = validateOptions(input);
    const url = communityDragonDataUrl(
      "ward-skins.json",
      options.locale,
      options.channel,
    );
    const key = `${options.channel}:${options.locale}:ward-skin-collection`;
    return request(key, url, options, (value) =>
      parseRuntimeWardSkinCollection(value, options),
    );
  }

  function listWardSkinSets(input: RuntimeRequestOptions) {
    const options = validateOptions(input);
    const url = communityDragonDataUrl("ward-skin-sets.json", options.locale, options.channel);
    const key = `${options.channel}:${options.locale}:ward-skin-sets`;
    return request(key, url, options, parseRuntimeWardSkinSets);
  }

  function listNexusFinisherCollection(
    input: RuntimeRequestOptions,
  ): Promise<readonly RuntimeNexusFinisher[]> {
    const options = validateOptions(input);
    const url = communityDragonDataUrl(
      "nexusfinishers.json",
      options.locale,
      options.channel,
    );
    const key = `${options.channel}:${options.locale}:nexus-finisher-collection`;
    return request(key, url, options, (value) =>
      parseRuntimeNexusFinisherCollection(value, options),
    );
  }

  function getPbeAdditionsStream(
    input: RuntimeRequestOptions,
  ): RuntimePbeAdditionsStream {
    const baseOptions = validateOptions(input);
    const channelOptions = (channel: RuntimeChannel): RuntimeRequestOptions => ({
      ...baseOptions,
      channel,
    });
    const championList = (channel: RuntimeChannel) =>
      list("champions", channelOptions(channel)).then((items) =>
        items.filter(
          (item): item is RuntimeChampionSummary => item.kind === "champion",
        ),
      );
    const skinlineList = (channel: RuntimeChannel) =>
      list("skinlines", channelOptions(channel)).then((items) =>
        items.filter((item): item is RuntimeSkinline => item.kind === "skinline"),
      );
    const universeList = (channel: RuntimeChannel) =>
      list("universes", channelOptions(channel)).then((items) =>
        items.filter((item): item is RuntimeUniverse => item.kind === "universe"),
      );

    // Each module loads its own channel pair so sections fill as soon as
    // their data is ready; the request cache keeps shared resources
    // (champions, skins.json) at a single fetch per channel.
    const loadChampionNames = () =>
      championList("pbe").then(projectPbeChampionNames);

    // New PBE skin records usually omit universeIds, so the universe grouping
    // is resolved from each universe's skinline list instead.
    const loadSkinlineUniverses = () =>
      universeList("pbe").then((universes) => {
        const index = new Map<number, number[]>();
        universes.forEach((universe) => {
          universe.skinlineIds.forEach((skinlineId) => {
            const existing = index.get(skinlineId);
            if (existing) existing.push(universe.id);
            else index.set(skinlineId, [universe.id]);
          });
        });
        return index;
      });

    const loadChampions = (): Promise<RuntimePbeModuleItems> =>
      Promise.all([championList("pbe"), championList("latest")]).then(
        ([pbe, latest]) => ({
          kind: "champions" as const,
          items: projectPbeIdDiff(pbe, latest),
        }),
      );

    const loadSkins = (): Promise<RuntimePbeModuleItems> =>
      Promise.all([
        listSkinCollection(channelOptions("pbe")),
        listSkinCollection(channelOptions("latest")),
        loadChampionNames(),
        loadSkinlineUniverses(),
      ]).then(([pbe, latest, championNames, skinlineUniverses]) => ({
        kind: "skins" as const,
        items: projectPbeSkinDiff(pbe, latest, championNames, skinlineUniverses)
          .items,
      }));

    const loadSkinlines = (): Promise<RuntimePbeModuleItems> =>
      Promise.all([skinlineList("pbe"), skinlineList("latest")]).then(
        ([pbe, latest]) => ({
          kind: "skinlines" as const,
          items: projectPbeIdDiff(pbe, latest),
        }),
      );

    const loadUniverses = (): Promise<RuntimePbeModuleItems> =>
      Promise.all([
        universeList("pbe"),
        universeList("latest"),
        skinlineList("pbe"),
      ]).then(([pbe, latest, pbeSkinlines]) => ({
        kind: "universes" as const,
        items: projectPbeUniverseDiff(pbe, latest, pbeSkinlines),
      }));

    const loadIcons = (): Promise<RuntimePbeModuleItems> =>
      Promise.all([
        listSummonerIconCollection(channelOptions("pbe")),
        listSummonerIconCollection(channelOptions("latest")),
      ]).then(([pbe, latest]) => ({
        kind: "icons" as const,
        items: projectPbeIdDiff(pbe, latest),
      }));

    const loadEmotes = (): Promise<RuntimePbeModuleItems> =>
      Promise.all([
        listEmoteCollection(channelOptions("pbe")),
        listEmoteCollection(channelOptions("latest")),
        loadChampionNames(),
      ]).then(([pbe, latest, championNames]) => ({
        kind: "emotes" as const,
        items: projectPbeEmoteDiff(pbe, latest, championNames),
      }));

    const loadChromas = (): Promise<RuntimePbeModuleItems> =>
      Promise.all([
        listSkinCollection(channelOptions("pbe")),
        listSkinCollection(channelOptions("latest")),
        loadChampionNames(),
        loadSkinlineUniverses(),
      ]).then(([pbe, latest, championNames, skinlineUniverses]) => ({
        kind: "chromas" as const,
        items: projectPbeChromaDiff(
          pbe,
          latest,
          championNames,
          skinlineUniverses,
        ),
      }));

    const loadBorders = (): Promise<RuntimePbeModuleItems> =>
      Promise.all([
        listSkinBorderCollection(channelOptions("pbe")),
        listSkinBorderCollection(channelOptions("latest")),
      ]).then(([pbe, latest]) => ({
        kind: "borders" as const,
        items: projectPbeIdDiff(pbe, latest),
      }));

    const loadWards = (): Promise<RuntimePbeModuleItems> =>
      Promise.all([
        listWardSkinCollection(channelOptions("pbe")),
        listWardSkinCollection(channelOptions("latest")),
      ]).then(([pbe, latest]) => ({
        kind: "wards" as const,
        items: projectPbeIdDiff(pbe, latest),
      }));

    const loadFinishers = (): Promise<RuntimePbeModuleItems> =>
      Promise.all([
        listNexusFinisherCollection(channelOptions("pbe")),
        listNexusFinisherCollection(channelOptions("latest")),
      ]).then(([pbe, latest]) => ({
        kind: "finishers" as const,
        items: projectPbeIdDiff(pbe, latest),
      }));

    return {
      signal: baseOptions.signal ?? new AbortController().signal,
      modules: [
        { kind: "champions", load: loadChampions },
        { kind: "skins", load: loadSkins },
        { kind: "skinlines", load: loadSkinlines },
        { kind: "universes", load: loadUniverses },
        { kind: "icons", load: loadIcons },
        { kind: "emotes", load: loadEmotes },
        { kind: "chromas", load: loadChromas },
        { kind: "borders", load: loadBorders },
        { kind: "wards", load: loadWards },
        { kind: "finishers", load: loadFinishers },
      ],
    };
  }

  function listSkinlineSkins(
    skinlineId: number,
    input: RuntimeRequestOptions,
  ): Promise<readonly RuntimeSkinReferenceItem[]> {
    if (!Number.isSafeInteger(skinlineId) || skinlineId <= 0)
      return Promise.reject(
        new CommunityDragonRuntimeError(
          "invalid-request",
          "Skinline ID must be a positive safe integer",
        ),
      );
    return listSkinCollection(input).then((skins) =>
      projectSkinlineReferenceItems(skins, skinlineId),
    );
  }

  function listUniverseSkins(
    universeId: number,
    skinlineIds: readonly number[],
    input: RuntimeRequestOptions,
  ): Promise<readonly RuntimeSkinReferenceGroup[]> {
    if (!Number.isSafeInteger(universeId) || universeId <= 0)
      return Promise.reject(
        new CommunityDragonRuntimeError(
          "invalid-request",
          "Universe ID must be a positive safe integer",
        ),
      );
    if (
      !skinlineIds.every(
        (id) => Number.isSafeInteger(id) && id > 0,
      )
    )
      return Promise.reject(
        new CommunityDragonRuntimeError(
          "invalid-request",
          "Universe skinline IDs must be positive safe integers",
        ),
      );
    return listSkinCollection(input).then((skins) =>
      projectUniverseReferenceGroups(skins, universeId, skinlineIds),
    );
  }

  return {
    listTftCosmeticCatalog,
    listTftCosmeticFeatureTags,
    listTftArenas,
    listTftCompanions,
    listSkinCatalog,
    listSummonerIconCollection,
    listEmoteCollection,
    listWardSkinCollection,
    listWardSkinSets,
    listNexusFinisherCollection,
    list,
    get,
    listSkinlineSkins,
    listUniverseSkins,
    getPbeAdditionsStream,
  } satisfies CommunityDragonRuntime & {
    listSummonerIconCollection: typeof listSummonerIconCollection;
    listEmoteCollection: typeof listEmoteCollection;
    listWardSkinCollection: typeof listWardSkinCollection;
    listWardSkinSets: typeof listWardSkinSets;
    listNexusFinisherCollection: typeof listNexusFinisherCollection;
  };
}
