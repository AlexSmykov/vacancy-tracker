import { ObjectValues } from '@vacancy-tracker/core';
import { CACHE_VALUES_KEYS } from './cache.const';

export type CacheCode = ObjectValues<typeof CACHE_VALUES_KEYS>;
