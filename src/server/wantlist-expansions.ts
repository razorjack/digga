import {
  eligibleAlternative,
  matchingPressing,
  type AddAlternativesInput,
  type AlternativeAdditions,
  type AlternativePressing,
  type AlternativesProgress,
} from "../shared/alternative-pressings.ts";
import { messageOf, pressingFromApi, type AlternativesDeps } from "./alternative-pressings.ts";
import { type Db, writeTransaction } from "./db/db.ts";
import { accountDataVersion, assertAccountDataVersion } from "./db/memberships.ts";
import { getRelease, insertStubRelease } from "./db/releases.ts";
import { expansionReceipt, readExpansion, saveExpansion } from "./db/wantlist-expansions.ts";
import type { DiscogsWantItem } from "./discogs/types.ts";
import {
  applySeedItem,
  basicInformationToWrite,
  forgetWantlistItem,
  masterIdOf,
  recordWantlistPush,
} from "./importers/seeds.ts";

export interface ExpansionDeps extends AlternativesDeps {
  username: string;
}

/**
 * Adds each record's selected pressings. The live wantlist is read once for the whole batch, so a
 * pressing someone adds on Discogs while the batch runs counts as added, and undo removes it.
 */
export async function addAlternativeWants(
  deps: ExpansionDeps,
  inputs: AddAlternativesInput[],
  onProgress?: (progress: AlternativesProgress) => void,
): Promise<AlternativeAdditions[]> {
  const version = accountDataVersion(deps.db);
  const records = inputs.map((input) => openRecord(deps.db, input));
  const advance = progressCounter(records, onProgress);
  const unfinished = records.filter((record) => record.pending.length > 0);
  if (unfinished.length > 0) await addUnfinishedRecords(deps, unfinished, { version, advance });

  assertAccountDataVersion(deps.db, version);
  for (const { receipt } of records) saveExpansion(deps.db, receipt);
  return records.map((record) => record.receipt);
}

interface RecordAddition {
  input: AddAlternativesInput;
  receipt: AlternativeAdditions;
  /** The selected pressings that an earlier try of the operation has not added or found. */
  pending: number[];
}

function openRecord(db: Db, input: AddAlternativesInput): RecordAddition {
  const receipt = expansionReceipt(db, input);
  if (receipt.undone) throw new Error("This addition was undone; preview the alternatives again");
  receipt.errors = [];
  const pending = [...new Set(input.releaseIds)].filter(
    (releaseId) => !receipt.added.includes(releaseId) && !receipt.existing.includes(releaseId),
  );
  return { input, receipt, pending };
}

/**
 * Reports the batch's progress now and returns the function that counts finished pressings. A
 * pressing an earlier try added or found counts as done from the start.
 */
function progressCounter(
  records: RecordAddition[],
  onProgress?: (progress: AlternativesProgress) => void,
): (count: number) => void {
  let total = 0;
  let done = 0;
  for (const { input, pending } of records) {
    const selected = new Set(input.releaseIds).size;
    total += selected;
    done += selected - pending.length;
  }
  onProgress?.({ done, total });
  return (count) => {
    done += count;
    onProgress?.({ done, total });
  };
}

interface BatchState {
  version: number;
  /** Counts pressings as finished, whether added, found or failed. */
  advance: (count: number) => void;
}

async function addUnfinishedRecords(
  deps: ExpansionDeps,
  records: RecordAddition[],
  batch: BatchState,
): Promise<void> {
  let wanted: Map<number, DiscogsWantItem>;
  try {
    wanted = await readCurrentWants(deps);
  } catch (error) {
    for (const { input, receipt, pending } of records) {
      receipt.errors.push({ releaseId: input.releaseId, error: messageOf(error) });
      batch.advance(pending.length);
    }
    return;
  }
  for (const record of records) await addRecordAlternatives(deps, record, { ...batch, wanted });
}

async function addRecordAlternatives(
  deps: ExpansionDeps,
  record: RecordAddition,
  batch: BatchState & { wanted: Map<number, DiscogsWantItem> },
): Promise<void> {
  const { input, receipt, pending } = record;
  const { wanted, version } = batch;
  let finished = 0;
  try {
    const source = pressingFromApi(await deps.discogs.getRelease(input.releaseId, deps.currency));
    for (const releaseId of pending) {
      assertAccountDataVersion(deps.db, version);
      await addOneAlternative(deps, { input, source, releaseId, wanted, version }, receipt);
      finished += 1;
      batch.advance(1);
    }
  } catch (error) {
    receipt.errors.push({ releaseId: input.releaseId, error: messageOf(error) });
    batch.advance(pending.length - finished);
  }
}

interface Addition {
  input: AddAlternativesInput;
  source: AlternativePressing;
  releaseId: number;
  wanted: Map<number, DiscogsWantItem>;
  version: number;
}

async function addOneAlternative(
  deps: ExpansionDeps,
  addition: Addition,
  receipt: AlternativeAdditions,
): Promise<void> {
  const { releaseId, input, source, wanted, version } = addition;
  try {
    const existing = wanted.get(releaseId);
    if (existing) {
      rememberExistingWant(deps, existing);
      receipt.existing.push(releaseId);
    } else {
      const release = await deps.discogs.getRelease(releaseId, deps.currency);
      const candidate = pressingFromApi(release);
      assertEligible(source, candidate, input);
      assertAccountDataVersion(deps.db, version);
      await deps.discogs.addToWantlist(deps.username, releaseId);
      assertAccountDataVersion(deps.db, version);
      writeTransaction(deps.db, () => {
        insertStubRelease(deps.db, basicInformationToWrite(release));
        recordWantlistPush(deps.db, getRelease(deps.db, releaseId)!, null);
        receipt.added.push(releaseId);
        saveExpansion(deps.db, receipt);
      });
    }
  } catch (error) {
    receipt.errors.push({ releaseId, error: messageOf(error) });
  }
}

function assertEligible(
  source: AlternativePressing,
  candidate: AlternativePressing,
  input: AddAlternativesInput,
): void {
  if (
    candidate.id === source.id ||
    source.masterId === null ||
    source.masterId !== candidate.masterId
  )
    throw new Error("This release is not another pressing of the same master");
  if (!eligibleAlternative(candidate.formats, input.options))
    throw new Error("This pressing no longer matches the selected formats");
  if (input.automatic && !matchingPressing(source, candidate))
    throw new Error("The tracklist needs manual review in Twelves");
}

async function readCurrentWants(deps: ExpansionDeps): Promise<Map<number, DiscogsWantItem>> {
  const wanted = new Map<number, DiscogsWantItem>();
  let pages = 1;
  for (let page = 1; page <= pages; page += 1) {
    const result = await deps.discogs.getWantlistPage(deps.username, page, 100);
    pages = result.pagination.pages;
    if (result.wants.length === 0 && page < pages)
      throw new Error("Discogs returned an incomplete wantlist");
    for (const item of result.wants) wanted.set(item.id, item);
  }
  return wanted;
}

function rememberExistingWant(deps: ExpansionDeps, item: DiscogsWantItem): void {
  applySeedItem(deps.db, {
    kind: "wantlist",
    releaseId: item.id,
    masterId: masterIdOf(item.basic_information),
    dateAdded: item.date_added,
    rating: item.rating ?? null,
    notes: item.notes ?? null,
    basicInformation: item.basic_information,
  });
}

export async function undoAlternativeWants(
  deps: ExpansionDeps,
  operationId: string,
): Promise<AlternativeAdditions> {
  const saved = readExpansion(deps.db, operationId);
  if (!saved) throw new Error("The addition could not be found");
  const receipt = saved.result;
  const version = accountDataVersion(deps.db);
  receipt.errors = [];
  for (const releaseId of receipt.added) {
    try {
      assertAccountDataVersion(deps.db, version);
      await deps.discogs.removeFromWantlist(deps.username, releaseId);
      assertAccountDataVersion(deps.db, version);
      writeTransaction(deps.db, () => {
        forgetWantlistItem(deps.db, releaseId);
        receipt.added = receipt.added.filter((id) => id !== releaseId);
        saveExpansion(deps.db, receipt);
      });
    } catch (error) {
      receipt.errors.push({ releaseId, error: messageOf(error) });
    }
  }
  assertAccountDataVersion(deps.db, version);
  receipt.undone = receipt.added.length === 0;
  saveExpansion(deps.db, receipt);
  return receipt;
}
