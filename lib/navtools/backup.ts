import { loadVesselProfile } from "./storage";

const INTERNAL_EXCLUDE_REGEX =
  /(svg_inline_cache|cloud_sync_auth|supabase_session|synchandle|keyval-store|portclearance)/i;
const PHOTO_REPORT_REGEX = /(photo_report|photoreport|photo-report)/i;

export const KNOWN_IDB_NAMES = [
  "NavTools_MaintenancePro_IDB",
  "NavTools_PhotoReportPro_IDB",
  "NavTools_CertTracker_DB",
  "NavTools_ReportGen_EdiDB",
  "NavTools_PocketKnowledge_DB_v6",
];

export interface StorageBreakdown {
  localStorageBytes: number;
  localStorageKeys: number;
  idbEntries: { name: string; bytes: number }[];
}

export function isExcludedFromBackup(nameOrKey: string): boolean {
  return INTERNAL_EXCLUDE_REGEX.test(nameOrKey || "");
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(
      null,
      Array.from(bytes.subarray(i, i + chunkSize))
    );
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function serializeIdbValue(
  val: unknown,
  allowBinaries = true
): Promise<unknown> {
  if (val === null || val === undefined) return val;
  if (typeof val === "string") {
    if (
      !allowBinaries &&
      val.length > 262144 &&
      /^data:(image\/|application\/pdf)/i.test(val)
    ) {
      return null;
    }
    return val;
  }
  if (typeof val !== "object") return val;
  if (val instanceof Date) return { __nt_date: true, iso: val.toISOString() };

  if (typeof Blob !== "undefined" && val instanceof Blob) {
    if (!allowBinaries) return null;
    const buf = await val.arrayBuffer();
    const fileName = "name" in val ? (val as File).name : null;
    return {
      __nt_blob: true,
      type: val.type || "application/octet-stream",
      name: fileName,
      data: arrayBufferToBase64(buf),
    };
  }
  if (val instanceof ArrayBuffer) {
    if (!allowBinaries) return null;
    return { __nt_ab: true, data: arrayBufferToBase64(val) };
  }
  if (ArrayBuffer.isView(val)) {
    if (!allowBinaries) return null;
    return {
      __nt_u8: true,
      data: arrayBufferToBase64(
        val.buffer.slice(val.byteOffset, val.byteOffset + val.byteLength) as ArrayBuffer
      ),
    };
  }
  if (Array.isArray(val)) {
    const out: unknown[] = [];
    for (let i = 0; i < val.length; i++) {
      out.push(await serializeIdbValue(val[i], allowBinaries));
    }
    return out;
  }
  const obj: Record<string, unknown> = {};
  for (const k of Object.keys(val as Record<string, unknown>)) {
    obj[k] = await serializeIdbValue(
      (val as Record<string, unknown>)[k],
      allowBinaries
    );
  }
  return obj;
}

function deserializeIdbValue(val: unknown): unknown {
  if (val === null || val === undefined || typeof val !== "object") return val;
  const rec = val as Record<string, unknown>;
  if (rec.__nt_date && typeof rec.iso === "string") return new Date(rec.iso);
  if (rec.__nt_blob && typeof rec.data === "string") {
    const u8 = base64ToUint8Array(rec.data);
    const mime = typeof rec.type === "string" ? rec.type : "application/octet-stream";
    if (typeof rec.name === "string" && typeof File !== "undefined") {
      return new File([u8.buffer as ArrayBuffer], rec.name, { type: mime });
    }
    return new Blob([u8.buffer as ArrayBuffer], { type: mime });
  }
  if (rec.__nt_ab && typeof rec.data === "string") {
    return base64ToUint8Array(rec.data).buffer;
  }
  if (rec.__nt_u8 && typeof rec.data === "string") {
    return base64ToUint8Array(rec.data);
  }
  if (Array.isArray(val)) return val.map(deserializeIdbValue);

  const obj: Record<string, unknown> = {};
  for (const k of Object.keys(rec)) {
    obj[k] = deserializeIdbValue(rec[k]);
  }
  return obj;
}

function stripMediaDataUrisFromJsonString(
  rawStr: string | null,
  stripAllSizes = false
): string {
  if (!rawStr || typeof rawStr !== "string") return rawStr || "";
  if (!stripAllSizes && rawStr.length <= 262144) return rawStr;
  if (!/data:(image\/|application\/pdf)/i.test(rawStr)) return rawStr;
  try {
    const parsed = JSON.parse(rawStr);
    const clean = (v: unknown): unknown => {
      if (
        typeof v === "string" &&
        (stripAllSizes || v.length > 262144) &&
        /^data:(image\/|application\/pdf)/i.test(v)
      ) {
        return "";
      }
      if (Array.isArray(v)) return v.map(clean);
      if (v && typeof v === "object") {
        const o: Record<string, unknown> = {};
        for (const k of Object.keys(v as Record<string, unknown>)) {
          o[k] = clean((v as Record<string, unknown>)[k]);
        }
        return o;
      }
      return v;
    };
    return JSON.stringify(clean(parsed));
  } catch {
    return rawStr.replace(/data:(image\/|application\/pdf)[^"'\s]*/gi, "");
  }
}

function getRecordTimestamp(item: unknown): number {
  if (!item || typeof item !== "object") return 0;
  const r = item as Record<string, unknown>;
  return (
    Number(r.last_updated || r.updatedAt || r.updated_at || r.timestamp || 0) ||
    0
  );
}

export function smartMergeStructuredValue(
  localVal: unknown,
  incVal: unknown
): unknown {
  if (localVal === null || localVal === undefined) return incVal;
  if (incVal === null || incVal === undefined) return localVal;

  if (Array.isArray(localVal) && Array.isArray(incVal)) {
    const hasIds =
      (localVal.length > 0 &&
        localVal[0] &&
        typeof localVal[0] === "object" &&
        "id" in localVal[0]) ||
      (incVal.length > 0 &&
        incVal[0] &&
        typeof incVal[0] === "object" &&
        "id" in incVal[0]);
    if (hasIds) {
      const mergedMap = new Map<string, unknown>();
      localVal.forEach((item) => {
        if (item && typeof item === "object" && "id" in item) {
          mergedMap.set(String((item as { id: unknown }).id), item);
        }
      });
      incVal.forEach((incItem) => {
        if (incItem && typeof incItem === "object" && "id" in incItem) {
          const k = String((incItem as { id: unknown }).id);
          if (!mergedMap.has(k)) {
            mergedMap.set(k, incItem);
          } else {
            const locTs = getRecordTimestamp(mergedMap.get(k));
            const incTs = getRecordTimestamp(incItem);
            if (incTs >= locTs) mergedMap.set(k, incItem);
          }
        }
      });
      return Array.from(mergedMap.values());
    }
    return incVal;
  }

  if (typeof localVal === "object" && typeof incVal === "object") {
    const isPlain = (v: unknown) =>
      Object.prototype.toString.call(v) === "[object Object]";
    if (!isPlain(localVal) || !isPlain(incVal)) return incVal;
    const locTs = getRecordTimestamp(localVal);
    const incTs = getRecordTimestamp(incVal);
    if (locTs > 0 && incTs > 0) return incTs >= locTs ? incVal : localVal;
    return {
      ...(localVal as Record<string, unknown>),
      ...(incVal as Record<string, unknown>),
    };
  }
  return incVal;
}

export function smartMergeJsonValue(
  localRawStr: string | null,
  incomingRawStr: string
): string {
  if (!localRawStr) return incomingRawStr;
  if (!incomingRawStr) return localRawStr;
  try {
    const localVal = JSON.parse(localRawStr);
    const incVal = JSON.parse(incomingRawStr);
    return JSON.stringify(smartMergeStructuredValue(localVal, incVal));
  } catch {
    return incomingRawStr;
  }
}

export async function discoverAllIndexedDBNames(): Promise<string[]> {
  const set = new Set(KNOWN_IDB_NAMES);
  if (
    typeof window !== "undefined" &&
    window.indexedDB &&
    typeof indexedDB.databases === "function"
  ) {
    try {
      const discovered = await indexedDB.databases();
      if (Array.isArray(discovered)) {
        discovered.forEach((d) => {
          if (d?.name) set.add(d.name);
        });
      }
    } catch {}
  }
  return Array.from(set);
}

function estimateObjectBytes(val: unknown, depth = 0): number {
  if (val === null || val === undefined || depth > 8) return 0;
  if (typeof val === "string") return val.length * 2;
  if (typeof val === "number" || typeof val === "boolean") return 8;
  if (typeof Blob !== "undefined" && val instanceof Blob) return val.size;
  if (val instanceof ArrayBuffer) return val.byteLength;
  if (ArrayBuffer.isView(val)) return val.byteLength;
  if (Array.isArray(val)) {
    let sum = 0;
    for (let i = 0; i < val.length; i++) {
      sum += estimateObjectBytes(val[i], depth + 1);
    }
    return sum;
  }
  if (typeof val === "object") {
    let sum = 0;
    for (const k in val as Record<string, unknown>) {
      if (Object.prototype.hasOwnProperty.call(val, k)) {
        sum +=
          k.length * 2 +
          estimateObjectBytes((val as Record<string, unknown>)[k], depth + 1);
      }
    }
    return sum;
  }
  return 0;
}

async function estimateIndexedDBSize(dbName: string): Promise<number> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !window.indexedDB) return resolve(0);
    let abortedMissing = false;
    const req = indexedDB.open(dbName);
    req.onupgradeneeded = (e) => {
      if (e.oldVersion === 0) {
        abortedMissing = true;
        try {
          (e.target as IDBOpenDBRequest).transaction?.abort();
        } catch {}
      }
    };
    req.onerror = () => resolve(0);
    req.onsuccess = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (abortedMissing) {
        db.close();
        return resolve(0);
      }
      const stores = Array.from(db.objectStoreNames);
      if (!stores.length) {
        db.close();
        return resolve(0);
      }
      try {
        const tx = db.transaction(stores, "readonly");
        let total = 0;
        let pending = stores.length;
        stores.forEach((s) => {
          const r = tx.objectStore(s).getAll();
          r.onsuccess = () => {
            total += estimateObjectBytes(r.result);
            if (--pending === 0) {
              db.close();
              resolve(total);
            }
          };
          r.onerror = () => {
            if (--pending === 0) {
              db.close();
              resolve(total);
            }
          };
        });
      } catch {
        db.close();
        resolve(0);
      }
    };
  });
}

export async function scanStorageBreakdown(): Promise<StorageBreakdown> {
  if (typeof window === "undefined") {
    return { localStorageBytes: 0, localStorageKeys: 0, idbEntries: [] };
  }
  let localStorageBytes = 0;
  let localStorageKeys = 0;

  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || isExcludedFromBackup(k)) continue;
    localStorageKeys++;
    localStorageBytes += (k.length + (localStorage.getItem(k) || "").length) * 2;
  }

  const idbEntries: { name: string; bytes: number }[] = [];
  const candidateNames = await discoverAllIndexedDBNames();
  for (const name of candidateNames) {
    if (!name || isExcludedFromBackup(name)) continue;
    const bytes = await estimateIndexedDBSize(name);
    if (bytes > 0) idbEntries.push({ name, bytes });
  }
  idbEntries.sort((a, b) => b.bytes - a.bytes);

  return { localStorageBytes, localStorageKeys, idbEntries };
}

interface StoreDump {
  keyPath: string | string[] | null;
  autoIncrement: boolean;
  records: unknown[];
  keys: IDBValidKey[] | null;
}

interface IdbDump {
  version: number;
  stores: Record<string, StoreDump>;
}

async function dumpEntireIndexedDB(
  dbName: string,
  allowBinaries: boolean
): Promise<IdbDump | null> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !window.indexedDB) return resolve(null);
    let abortedMissing = false;
    const req = indexedDB.open(dbName);
    req.onupgradeneeded = (e) => {
      if (e.oldVersion === 0) {
        abortedMissing = true;
        try {
          (e.target as IDBOpenDBRequest).transaction?.abort();
        } catch {}
      }
    };
    req.onerror = () => resolve(null);
    req.onsuccess = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (abortedMissing) {
        db.close();
        return resolve(null);
      }
      const storeNames = Array.from(db.objectStoreNames);
      if (!storeNames.length) {
        db.close();
        return resolve(null);
      }
      const rawStores: Record<string, StoreDump> = {};
      const dbVersion = db.version;
      try {
        const tx = db.transaction(storeNames, "readonly");
        let pending = storeNames.length;
        storeNames.forEach((sName) => {
          const store = tx.objectStore(sName);
          const keyPath = store.keyPath;
          const autoIncrement = store.autoIncrement;
          let vals: unknown[] = [];
          let keys: IDBValidKey[] = [];
          let partsDone = 0;
          const finishStore = async () => {
            if (++partsDone < 2) return;
            rawStores[sName] = {
              keyPath,
              autoIncrement,
              records: vals,
              keys: keyPath ? null : keys,
            };
            if (--pending === 0) {
              db.close();
              const serializedStores: Record<string, StoreDump> = {};
              for (const name of Object.keys(rawStores)) {
                const st = rawStores[name];
                serializedStores[name] = {
                  keyPath: st.keyPath,
                  autoIncrement: st.autoIncrement,
                  records: (await serializeIdbValue(
                    st.records,
                    allowBinaries
                  )) as unknown[],
                  keys: st.keys,
                };
              }
              resolve({ version: dbVersion, stores: serializedStores });
            }
          };
          const rVal = store.getAll();
          const rKey = store.getAllKeys();
          rVal.onsuccess = () => {
            vals = rVal.result || [];
            finishStore();
          };
          rVal.onerror = () => finishStore();
          rKey.onsuccess = () => {
            keys = rKey.result || [];
            finishStore();
          };
          rKey.onerror = () => finishStore();
        });
      } catch {
        db.close();
        resolve(null);
      }
    };
  });
}

function openIndexedDbWithStores(
  dbName: string,
  storesMetaObj: Record<string, StoreDump>
): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !window.indexedDB) return resolve(null);
    const storeNames = Object.keys(storesMetaObj || {});
    if (!storeNames.length) return resolve(null);

    let createdFresh = false;
    const probe = indexedDB.open(dbName);

    probe.onupgradeneeded = (e) => {
      createdFresh = true;
      const db = (e.target as IDBOpenDBRequest).result;
      storeNames.forEach((sName) => {
        if (!db.objectStoreNames.contains(sName)) {
          const meta = storesMetaObj[sName] || {};
          const opts: IDBObjectStoreParameters = {};
          if (meta.keyPath) opts.keyPath = meta.keyPath;
          if (meta.autoIncrement) opts.autoIncrement = meta.autoIncrement;
          db.createObjectStore(sName, opts);
        }
      });
    };

    probe.onerror = () => resolve(null);
    probe.onsuccess = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      const missing = storeNames.filter((s) => !db.objectStoreNames.contains(s));
      if (!missing.length || createdFresh) return resolve(db);

      const nextVersion = db.version + 1;
      db.close();
      const upg = indexedDB.open(dbName, nextVersion);
      upg.onupgradeneeded = (ev) => {
        const udb = (ev.target as IDBOpenDBRequest).result;
        missing.forEach((sName) => {
          if (!udb.objectStoreNames.contains(sName)) {
            const meta = storesMetaObj[sName] || {};
            const opts: IDBObjectStoreParameters = {};
            if (meta.keyPath) opts.keyPath = meta.keyPath;
            if (meta.autoIncrement) opts.autoIncrement = meta.autoIncrement;
            udb.createObjectStore(sName, opts);
          }
        });
      };
      upg.onsuccess = (ev) => resolve((ev.target as IDBOpenDBRequest).result);
      upg.onerror = () => resolve(null);
    };
  });
}

async function restoreEntireIndexedDB(
  dbName: string,
  dbDump: IdbDump,
  smartMerge = true
): Promise<void> {
  if (
    typeof window === "undefined" ||
    !window.indexedDB ||
    !dbDump ||
    !dbDump.stores
  ) {
    return;
  }
  const storeNames = Object.keys(dbDump.stores);
  if (!storeNames.length) return;

  const db = await openIndexedDbWithStores(dbName, dbDump.stores);
  if (!db) return;

  await new Promise<void>((resolve) => {
    const validStores = storeNames.filter((s) =>
      db.objectStoreNames.contains(s)
    );
    if (!validStores.length) {
      db.close();
      return resolve();
    }

    try {
      const tx = db.transaction(validStores, "readwrite");
      validStores.forEach((sName) => {
        const stDump = dbDump.stores[sName];
        if (!stDump || !Array.isArray(stDump.records)) return;
        const store = tx.objectStore(sName);
        const incomingRecords = stDump.records.map(deserializeIdbValue);
        const incomingKeys = Array.isArray(stDump.keys) ? stDump.keys : null;

        if (!smartMerge) {
          store.clear();
          incomingRecords.forEach((rec, idx) => {
            if (
              !store.keyPath &&
              incomingKeys &&
              incomingKeys[idx] !== undefined
            ) {
              store.put(rec, incomingKeys[idx]);
            } else {
              store.put(rec);
            }
          });
        } else {
          const rVals = store.getAll();
          const rKeys = store.getAllKeys();
          let localVals: unknown[] = [];
          let localKeys: IDBValidKey[] = [];
          let partsDone = 0;

          const applyStoreMerge = () => {
            if (++partsDone < 2) return;
            const localMap = new Map<unknown, unknown>();
            localVals.forEach((v, idx) => {
              const k = store.keyPath
                ? v &&
                  typeof v === "object" &&
                  (v as Record<string, unknown>)[String(store.keyPath)]
                : localKeys[idx];
              if (k !== undefined) localMap.set(k, v);
            });

            incomingRecords.forEach((incRec, idx) => {
              const k = store.keyPath
                ? incRec &&
                  typeof incRec === "object" &&
                  (incRec as Record<string, unknown>)[String(store.keyPath)]
                : incomingKeys
                  ? incomingKeys[idx]
                  : undefined;

              if (k !== undefined && localMap.has(k)) {
                const merged = smartMergeStructuredValue(
                  localMap.get(k),
                  incRec
                );
                if (!store.keyPath) store.put(merged, k as IDBValidKey);
                else store.put(merged);
              } else if (!store.keyPath && k !== undefined) {
                store.put(incRec, k as IDBValidKey);
              } else {
                store.put(incRec);
              }
            });
          };

          rVals.onsuccess = () => {
            localVals = rVals.result || [];
            applyStoreMerge();
          };
          rVals.onerror = () => applyStoreMerge();
          rKeys.onsuccess = () => {
            localKeys = rKeys.result || [];
            applyStoreMerge();
          };
          rKeys.onerror = () => applyStoreMerge();
        }
      });

      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function exportGlobalSuiteBackup(
  includeMedia: boolean
): Promise<number> {
  const lsData: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || isExcludedFromBackup(key)) continue;
    if (!includeMedia && PHOTO_REPORT_REGEX.test(key)) continue;
    let val = localStorage.getItem(key) || "";
    if (!includeMedia) {
      val = stripMediaDataUrisFromJsonString(val, PHOTO_REPORT_REGEX.test(key));
    }
    lsData[key] = val;
  }

  const idbBundle: Record<string, IdbDump> = {};
  const dbNames = await discoverAllIndexedDBNames();
  for (const dbName of dbNames) {
    if (!dbName || isExcludedFromBackup(dbName)) continue;
    if (!includeMedia && PHOTO_REPORT_REGEX.test(dbName)) continue;
    const dumped = await dumpEntireIndexedDB(dbName, includeMedia);
    if (dumped) idbBundle[dbName] = dumped;
  }

  const vProf = loadVesselProfile();
  const vesselSlug = (vProf.vesselName || "Vessel").replace(/[^a-z0-9]/gi, "_");

  const bundle = {
    __navtools_suite_version: "1.06",
    __exported_at: new Date().toISOString(),
    __includes_media: includeMedia,
    __excluded_modules: includeMedia ? [] : ["photo_report_binaries"],
    localStorage: lsData,
    indexedDB_v25: idbBundle,
  };

  const jsonStr = JSON.stringify(bundle);
  const blob = new Blob([jsonStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `NavTools_v1.06_${vesselSlug}_${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return jsonStr.length;
}

export async function importGlobalSuiteBackup(
  rawJsonText: string,
  smartMerge: boolean
): Promise<void> {
  const parsed = JSON.parse(rawJsonText);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid backup structure");
  }

  if (!smartMerge) {
    const preservedKeys: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && isExcludedFromBackup(k)) {
        preservedKeys[k] = localStorage.getItem(k) || "";
      }
    }
    localStorage.clear();
    for (const k in preservedKeys) {
      localStorage.setItem(k, preservedKeys[k]);
    }
  }

  const lsPayload =
    parsed.__navtools_suite_version && parsed.localStorage
      ? parsed.localStorage
      : parsed;
  const idbPayload =
    parsed.__navtools_suite_version && parsed.indexedDB_v25
      ? parsed.indexedDB_v25
      : null;

  if (lsPayload && typeof lsPayload === "object") {
    for (const key in lsPayload) {
      if (key.startsWith("__navtools_") || key === "indexedDB_v25") continue;
      if (!isExcludedFromBackup(key)) {
        const incVal = lsPayload[key];
        if (typeof incVal !== "string") continue;
        if (smartMerge && localStorage.getItem(key) !== null) {
          localStorage.setItem(
            key,
            smartMergeJsonValue(localStorage.getItem(key), incVal)
          );
        } else {
          localStorage.setItem(key, incVal);
        }
      }
    }
  }

  if (idbPayload && typeof idbPayload === "object") {
    for (const dbName in idbPayload) {
      if (!isExcludedFromBackup(dbName)) {
        await restoreEntireIndexedDB(dbName, idbPayload[dbName], smartMerge);
      }
    }
  }
}
